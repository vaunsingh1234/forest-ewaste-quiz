import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { QUIZ_BANK, ZONE_ORDER } from '../src/data/quizBank.js';

const baseURL = 'http://127.0.0.1:5181';
const routes = ['home','avatar_select','briefing','map','tech_district','residential_block','repair_lab','scrap_yard','recycling_center','final-mystery','results','learn','achievements','impact','leaderboard'];
const viewports = [{width:844,height:390},{width:915,height:412},{width:740,height:360}];
const outputDir = path.resolve('artifacts/reachability');
const failures = [];
const typeScreenshots = new Set();
let server, browser;

const seedState = (overrides = {}) => ({
  playerName:'Reach Check', studentGrade:'3rd', guideEnabled:true, score:0, ecoImpact:5, resourceRecovery:4, cityRisk:50,
  timeRemaining:900, completedLocations:[], inspectedDevices:[], decisions:[], achievements:[], clues:[],
  unlockedLocations:['tech-district','residential-block','repair-lab','scrap-yard','recycling-center'],
  gameCompleted:false, gameStarted:true, emergencyMode:false, completedPuzzles:[], recyclingScore:0,
  recyclingSortedItems:{}, hazardsFound:0, foundHazardIds:[], scrapRouteSolved:false, revealedMysteryCauses:[],
  easterEggs:[], devicesRepaired:0, devicesRecycled:0, devicesDonated:0, badDecisions:0, presentationMode:false,
  quizProgress:{}, quizResults:{}, finaleQuiz:{phase:'reveal',index:0,draft:{},pledges:[]}, ...overrides,
});

async function waitServer() {
  for (let i=0;i<60;i++) { try { if ((await fetch(baseURL)).ok) return; } catch {} await new Promise(r=>setTimeout(r,250)); }
  throw new Error(`Vite did not start at ${baseURL}`);
}
async function openContext(viewport,state=seedState()) {
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  await context.addInitScript(({state})=>{localStorage.setItem('ewaste-game-state',JSON.stringify(state));localStorage.setItem('ewaste-reduce-effects','true');},{state});
  const page=await context.newPage(); page.setDefaultTimeout(7000);
  page.on('pageerror',e=>failures.push({viewport:`${viewport.width}x${viewport.height}`,page:page.url(),check:'runtime',detail:e.message}));
  return {context,page};
}
async function touchSwipe(page,x,y,distance=110) {
  const session=await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]}); await page.waitForTimeout(35);
  await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-distance,id:1}]}); await page.waitForTimeout(80);
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); await session.detach();
}
async function checkScrollSwipe(page,route,viewport,selector='main.app-shell-main') {
  const target=page.locator(selector).first(); if(!await target.count()) return;
  const metrics=await target.evaluate(el=>({client:el.clientHeight,scroll:el.scrollHeight,top:el.scrollTop,rect:el.getBoundingClientRect().toJSON()}));
  if(metrics.scroll<=metrics.client+2) return;
  await target.evaluate(el=>el.scrollTop=0);
  const x=Math.min(viewport.width-8,Math.max(8,Math.floor(metrics.rect.left+Math.min(32,metrics.rect.width/2))));
  const y=Math.min(viewport.height-8,Math.floor(selector==='main.app-shell-main'?metrics.rect.bottom-18:metrics.rect.top+metrics.rect.height/2));
  const before=await target.evaluate(el=>el.scrollTop); await touchSwipe(page,x,y);
  const after=await target.evaluate(el=>el.scrollTop);
  if(after<=before) failures.push({viewport:`${viewport.width}x${viewport.height}`,page:route,check:`${selector} touch scroll`,detail:`scrollTop remained ${before}; scrollHeight=${metrics.scroll}`});
}
async function checkReachableControls(page,scope='body') {
  return page.locator(scope).evaluateAll(containers=>containers.flatMap(container=>[...container.querySelectorAll('button,a[href],input,select,textarea,[role="button"]')].flatMap(el=>{
    const style=getComputedStyle(el),r=el.getBoundingClientRect();
    if(style.display==='none'||style.visibility==='hidden'||Number(style.opacity)<=0||!r.width||!r.height||el.closest('[aria-hidden="true"]')) return [];
    el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    const box=el.getBoundingClientRect(),x=Math.floor(box.left+box.width/2),y=Math.floor(box.top+box.height/2),hit=document.elementFromPoint(x,y);
    return x>=0&&y>=0&&x<innerWidth&&y<innerHeight&&hit&&(hit===el||el.contains(hit))?[]:[{text:(el.innerText||el.getAttribute('aria-label')||'').trim().slice(0,45),center:[x,y],hit:hit?.tagName||null}];
  })));
}
async function inspectWhySheet(page,viewport,route) {
  const width=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,inner:innerWidth}));
  if(width.scroll!==width.inner) failures.push({viewport:`${viewport.width}x${viewport.height}`,page:route,check:'question sheet overflow',detail:`${width.scroll}/${width.inner}`});
  const items=await checkReachableControls(page,'.quiz-why-sheet');
  for(const item of items) failures.push({viewport:`${viewport.width}x${viewport.height}`,page:route,check:'why continue reachable',detail:JSON.stringify(item)});
}
async function inspectPage(viewport,route,screenshot) {
  const {context,page}=await openContext(viewport);
  await page.goto(`${baseURL}/?page=${encodeURIComponent(route)}`,{waitUntil:'domcontentloaded'});
  await page.locator('main.app-shell-main').waitFor({state:'attached'}); await page.waitForTimeout(200);
  const width=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,inner:innerWidth}));
  if(width.scroll!==width.inner) failures.push({viewport:`${viewport.width}x${viewport.height}`,page:route,check:'horizontal overflow',detail:`scrollWidth=${width.scroll}, innerWidth=${width.inner}`});
  if(screenshot) await page.screenshot({path:path.join(outputDir,`${route}.png`),fullPage:false});
  await checkScrollSwipe(page,route,viewport,route==='leaderboard'?'.leaderboard-results-list':'main.app-shell-main');
  await page.locator('main.app-shell-main').evaluate(el=>el.scrollTop=el.scrollHeight);
  const controls=await checkReachableControls(page);
  for(const control of controls) failures.push({viewport:`${viewport.width}x${viewport.height}`,page:route,check:'control reachable',detail:JSON.stringify(control)});
  await context.close();
}
async function answerField(page,question,correct=true) {
  if(question.type==='mcq') {
    const option=question.options.find(item=>(item.id===question.answer)===correct) || question.options[0];
    await page.locator('.quiz-answer-grid button').filter({hasText:option.text}).first().click();
  } else if(question.type==='scenario') {
    const choice=question.choices.find(item=>item.best===correct) || question.choices[0];
    await page.locator('.quiz-answer-grid button').filter({hasText:choice.text}).first().click();
  } else if(question.type==='myth') {
    const answer=correct?question.answer:(question.answer==='myth'?'fact':'myth');
    await page.locator(answer==='myth'?'.quiz-answer-myth':'.quiz-answer-fact').click();
  }
  await page.locator('.quiz-why-sheet').waitFor({state:'visible'});
  await inspectWhySheet(page,{width:await page.evaluate(()=>innerWidth),height:await page.evaluate(()=>innerHeight)},`answer-${question.type}`);
  await page.getByRole('button',{name:/continue/i}).last().click();
  await page.locator('.quiz-why-backdrop').waitFor({state:'detached'});
  const closeToast=page.locator('.achievement-toast-close');
  if(await closeToast.count()&&await closeToast.isVisible()) await closeToast.evaluate(el=>el.click());
}
async function saveTypeScreenshot(page,type) {
  if(typeScreenshots.has(type)) return;
  typeScreenshots.add(type);
  await page.screenshot({path:path.join(outputDir,`question-${type}.png`),fullPage:false});
}
async function continueSheetIfVisible(page) {
  const sheet=page.locator('.quiz-why-sheet');
  if(await sheet.count()&&await sheet.isVisible()) { const viewport={width:await page.evaluate(()=>innerWidth),height:await page.evaluate(()=>innerHeight)}; await inspectWhySheet(page,viewport,'puzzle-answer'); const button=sheet.locator('footer button'); await button.waitFor({state:'visible'}); await button.evaluate(el=>el.click()); await page.locator('.quiz-why-backdrop').waitFor({state:'detached'}); }
  const closeToast=page.locator('.achievement-toast-close');
  if(await closeToast.count()&&await closeToast.isVisible()) await closeToast.evaluate(el=>el.click());
}
async function solvePuzzle(page,question) {
  await page.locator('.quiz-question-workspace').waitFor({state:'visible'});
  await saveTypeScreenshot(page,question.type);
  let sheetHandled=false;
  if(question.type==='sort') {
    for(const item of question.items) {
      await page.locator('.quiz-sort-items button').filter({hasText:item.label}).first().click();
      const bin=question.bins.find(entry=>entry.id===item.bin);
      await page.locator('.quiz-bin-grid button').filter({hasText:bin.label}).first().click();
      await continueSheetIfVisible(page);
    }
    sheetHandled=true;
  } else if(question.type==='order') {
    for(let target=0;target<question.steps.length;target++) {
      let order=await page.locator('.quiz-order-row > span').allTextContents();
      let current=order.indexOf(question.steps[target]);
      while(current>target) {
        await page.locator('.quiz-order-row').nth(current).getByRole('button',{name:'Move step up'}).click();
        current--;
      }
    }
    await page.getByRole('button',{name:/check order/i}).click();
  } else if(question.type==='match') {
    for(const pair of question.pairs) {
      await page.locator('.quiz-match-grid > div:first-child button').filter({hasText:pair.left}).click();
      await page.locator('.quiz-match-grid > div:last-child button').filter({hasText:pair.right}).click();
      await continueSheetIfVisible(page);
    }
    sheetHandled=true;
  } else if(question.type==='hotspot') {
    for(const hazard of question.hazards) { await page.locator('.quiz-hotspot-tags button').filter({hasText:hazard.title}).click(); await continueSheetIfVisible(page); }
    sheetHandled=true;
  }
  if(!sheetHandled) await continueSheetIfVisible(page);
}
async function playZone(viewport,zoneId,forceWrong=false) {
  const {context,page}=await openContext(viewport);
  await page.goto(`${baseURL}/?page=${zoneId.replaceAll('-','_')}`,{waitUntil:'domcontentloaded'});
  await page.locator('.quiz-zone-screen').waitFor({state:'visible'});
  const initial=await page.evaluate(()=>JSON.parse(localStorage.getItem('ewaste-game-state')));
  const {field,puzzles}=split(zoneId);
  if(await page.locator('.quiz-case-tile').count()!==5) failures.push({viewport:`${viewport.width}x${viewport.height}`,page:zoneId,check:'field split',detail:`expected 5, found ${await page.locator('.quiz-case-tile').count()}`});
  if(await page.locator('.quiz-puzzle-card').count()!==2) failures.push({viewport:`${viewport.width}x${viewport.height}`,page:zoneId,check:'puzzle split',detail:`expected 2, found ${await page.locator('.quiz-puzzle-card').count()}`});
  for(let i=0;i<field.length;i++) {
    const question=field[i]; await page.locator('.quiz-case-tile').nth(i).click();
    await saveTypeScreenshot(page,question.type);
    await answerField(page,question,!(forceWrong&&i===0));
    await page.locator('.quiz-case-tile').nth(i).waitFor({state:'visible'});
  }
  let current=await page.evaluate(()=>JSON.parse(localStorage.getItem('ewaste-game-state')));
  if(current.completedLocations.includes(zoneId)) failures.push({viewport:`${viewport.width}x${viewport.height}`,page:zoneId,check:'both-part clear gate',detail:'zone cleared after field decisions only'});
  for(let i=0;i<puzzles.length;i++) {
    await page.locator('.quiz-puzzle-card').nth(i).getByRole('button').click();
    await solvePuzzle(page,puzzles[i]);
  }
  if(forceWrong) {
    await page.getByRole('button',{name:/start retry/i}).click();
    await answerField(page,field[0],true);
  }
  await page.locator('.quiz-zone-result').waitFor({state:'visible',timeout:10000});
  await page.screenshot({path:path.join(outputDir,`result-${zoneId}.png`)});
  current=await page.evaluate(()=>JSON.parse(localStorage.getItem('ewaste-game-state')));
  if(current.score<=initial.score) failures.push({viewport:`${viewport.width}x${viewport.height}`,page:zoneId,check:'score update',detail:`score stayed ${current.score}`});
  if(current.ecoImpact===initial.ecoImpact&&current.resourceRecovery===initial.resourceRecovery&&current.cityRisk===initial.cityRisk) failures.push({viewport:`${viewport.width}x${viewport.height}`,page:zoneId,check:'scenario meters',detail:'scenario effects did not change any city meter'});
  const pending=await page.evaluate(zone=>JSON.parse(localStorage.getItem('ewaste-game-state')).completedLocations.includes(zone),zoneId);
  if(pending) failures.push({viewport:`${viewport.width}x${viewport.height}`,page:zoneId,check:'result confirmation gate',detail:'zone completed before player confirmed the result'});
  await page.getByRole('button',{name:/continue to city map/i}).click();
  await page.locator('.city-map-page').waitFor({state:'visible'});
  current=await page.evaluate(()=>JSON.parse(localStorage.getItem('ewaste-game-state')));
  if(!current.completedLocations.includes(zoneId)) failures.push({viewport:`${viewport.width}x${viewport.height}`,page:zoneId,check:'zone clear after both parts',detail:'zone not recorded as complete after confirmation'});
  const order=ZONE_ORDER.indexOf(zoneId), next=ZONE_ORDER[order+1];
  if(next&&!current.unlockedLocations.includes(next)) failures.push({viewport:`${viewport.width}x${viewport.height}`,page:zoneId,check:'next zone unlock',detail:`${next} remains locked`});
  if(await page.locator('.reachable-modal-card').count()) {
    await checkModal(page,viewport,`unlock-after-${zoneId}`);
  }
  await context.close();
}
function split(zoneId) {
  const field=QUIZ_BANK[zoneId].questions.filter(q=>['scenario','mcq','myth'].includes(q.type));
  const puzzles=QUIZ_BANK[zoneId].questions.filter(q=>!['scenario','mcq','myth'].includes(q.type));
  return {field,puzzles};
}
async function checkModal(page,viewport,label) {
  const errors=await checkReachableControls(page,'.reachable-modal-card');
  for(const item of errors) failures.push({viewport:`${viewport.width}x${viewport.height}`,page:label,check:'modal control reachable',detail:JSON.stringify(item)});
  await page.screenshot({path:path.join(outputDir,`${label}.png`)});
}
async function playFinale(viewport) {
  const clues=ZONE_ORDER.map(zone=>QUIZ_BANK[zone].clue);
  const quizProgress=Object.fromEntries(ZONE_ORDER.map(zone=>{
    const parts=split(zone);
    return [zone,{cleared:true,result:{stars:3,accuracy:100,xp:0,clue:QUIZ_BANK[zone].clue},answers:Object.fromEntries(parts.field.map(question=>[question.id,{correct:true,finalCorrect:true,score:0}])),solvedPuzzles:parts.puzzles.map(question=>question.id),retryDone:[],puzzlePoints:{}}];
  }));
  const state=seedState({completedLocations:[...ZONE_ORDER],unlockedLocations:[...ZONE_ORDER],clues,quizProgress});
  const {context,page}=await openContext(viewport,state);
  await page.goto(`${baseURL}/?page=final-mystery`,{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:/follow the evidence/i}).click();
  const finale=QUIZ_BANK.finale;
  for(let index=0;index<finale.questions.length;index++) {
    const q=finale.questions[index];
    await page.locator('.quiz-finale-question').waitFor({state:'visible'});
    await saveTypeScreenshot(page,q.type);
    if(q.type==='order') {
      for(let target=0;target<q.steps.length;target++) {
        const rows=page.locator('.quiz-order-row'); const texts=await page.locator('.quiz-order-row > span').allTextContents(); let current=texts.indexOf(q.steps[target]);
        while(current>target){await rows.nth(current).getByRole('button',{name:'Move step up'}).click();current--;}
      }
      await page.getByRole('button',{name:/check chain/i}).click();
    } else if(q.type==='mcq') await page.locator('.quiz-answer-grid button').filter({hasText:q.options.find(o=>o.id===q.answer).text}).click();
    else if(q.type==='multi') {
      for(const option of q.options.filter(o=>o.good)) await page.locator('.quiz-multi-grid button').filter({hasText:option.text}).click();
      await page.getByRole('button',{name:/submit/i}).last().click();
    } else if(q.type==='rapid') {
      for(const statement of q.statements) {
        await page.locator('.quiz-rapid-card p').waitFor({state:'visible'});
        await page.locator(statement.answer==='myth'?'.quiz-answer-myth':'.quiz-answer-fact').click();
      }
    }
    await page.locator('.quiz-why-sheet').waitFor({state:'visible'});
    await continueSheetIfVisible(page);
  }
  await page.locator('.quiz-finale-pledges').waitFor({state:'visible'});
  await page.screenshot({path:path.join(outputDir,'finale-pledges.png')});
  for(const pledge of finale.pledges) await page.locator('.quiz-finale-pledges > div button').filter({hasText:pledge}).click();
  await page.getByRole('button',{name:/finish and view results/i}).click();
  await page.locator('.results-page, .page-results, main').waitFor({state:'visible'});
  const finalState=await page.evaluate(()=>JSON.parse(localStorage.getItem('ewaste-game-state')));
  if(!finalState.gameCompleted) failures.push({viewport:`${viewport.width}x${viewport.height}`,page:'final-mystery',check:'complete finale',detail:'pledge completion did not enter Results'});
  if(finalState.score<=0) failures.push({viewport:`${viewport.width}x${viewport.height}`,page:'final-mystery',check:'finale score',detail:'finale did not award points'});
  await context.close();
}
async function checkSpecialStates(viewport) {
  {
    const legacy=seedState({completedLocations:['tech-district'],unlockedLocations:[...ZONE_ORDER]});
    const {context,page}=await openContext(viewport,legacy);
    await page.goto(`${baseURL}/?page=map`,{waitUntil:'domcontentloaded'}); await page.waitForTimeout(250);
    const migrated=await page.evaluate(()=>JSON.parse(localStorage.getItem('ewaste-game-state')));
    if(migrated.completedLocations.includes('tech-district')||migrated.unlockedLocations.join(',')!=='tech-district') failures.push({viewport:`${viewport.width}x${viewport.height}`,page:'legacy-save-migration',check:'new clear condition',detail:JSON.stringify({completed:migrated.completedLocations,unlocked:migrated.unlockedLocations})});
    await context.close();
  }
  const {context,page}=await openContext(viewport);
  await page.goto(`${baseURL}/?page=map`,{waitUntil:'domcontentloaded'});
  const waypoint=page.locator('.city-map-waypoint').first();
  if(await waypoint.count()) { await waypoint.click(); if(await page.locator('.city-map-bottom-sheet').count()) await checkModal(page,viewport,'map-waypoint-sheet'); }
  const trigger=page.locator('.chibi-avatar-trigger');
  if(await trigger.count()) { await trigger.click(); if(await page.locator('.chibi-dialog-bubble').count()) await checkModal(page,viewport,'guide-sheet'); }
  await context.close();
}

await mkdir(outputDir,{recursive:true});
try {
  server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5181','--strictPort'],{stdio:'ignore'});
  await waitServer(); browser=await chromium.launch({headless:true});
  for(const viewport of viewports) {
    for(const route of routes) await inspectPage(viewport,route,viewport.width===844);
    for(const zoneId of ZONE_ORDER) await playZone(viewport,zoneId,zoneId==='tech-district');
    await playFinale(viewport);
    await checkSpecialStates(viewport);
  }
} catch(error) {
  failures.push({viewport:'-',page:'-',check:'runner',detail:error.stack||error.message});
} finally {
  if(browser) await browser.close().catch(()=>{});
  if(server) server.kill('SIGTERM');
}
console.log('\nReachability and quiz failures');
console.table(failures.map(item=>({...item,detail:String(item.detail).slice(0,140)})));
if(failures.length) console.log(JSON.stringify(failures,null,2));
console.log(`Checked ${routes.length} routes and every zone/finale at ${viewports.length} landscape viewports; question type screenshots: ${[...typeScreenshots].join(', ')}; files: ${outputDir}`);
if(failures.length) process.exitCode=1;
