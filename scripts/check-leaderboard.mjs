import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const baseURL = 'http://127.0.0.1:5182';
const viewports = [{ width: 844, height: 390 }, { width: 740, height: 360 }, { width: 915, height: 412 }];
const outputDir = path.resolve('artifacts/leaderboard');
const savedRecords = Array.from({ length: 70 }, (_,index) => ({ name: `Offline Cadet ${index+1}`, score: 700-index, rank: 'ECO INVESTIGATOR' }));
const state = {
  playerName: 'Varun', studentGrade: '3rd', guideEnabled: true, score: 815, ecoImpact: 5, resourceRecovery: 4, cityRisk: 50,
  timeRemaining: 900, completedLocations: [], inspectedDevices: [], decisions: [], achievements: [], clues: [],
  unlockedLocations: ['tech-district'], gameCompleted: false, gameStarted: true, emergencyMode: false,
  completedPuzzles: [], recyclingScore: 0, recyclingSortedItems: {}, hazardsFound: 0, foundHazardIds: [],
  scrapRouteSolved: false, revealedMysteryCauses: [], easterEggs: [], devicesRepaired: 0,
  devicesRecycled: 0, devicesDonated: 0, badDecisions: 0, presentationMode: false,
  quizProgress: {}, quizResults: {}, finaleQuiz: { phase: 'reveal', index: 0, draft: {}, pledges: [] },
};
const failures = [];
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5182', '--strictPort'], { stdio: 'ignore' });
let browser;

async function ready(page) {
  await page.goto(`${baseURL}/?page=leaderboard`, { waitUntil: 'domcontentloaded' });
  await page.locator('.leaderboard-v2').waitFor({ state: 'visible', timeout: 15000 });
  await page.getByText('OFFLINE', { exact: true }).waitFor({ state: 'visible', timeout: 12000 });
  await page.locator('.leaderboard-results-list').waitFor({ state: 'visible' });
}

async function checkOfflineViewport(viewport) {
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true });
  await context.addInitScript(({gameState,records}) => {
    localStorage.setItem('ewaste-game-state',JSON.stringify(gameState));
    localStorage.setItem('ewaste-leaderboard',JSON.stringify(records));
  }, { gameState: state, records: savedRecords });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.route('**/*', route => route.request().url().startsWith(baseURL) ? route.continue() : route.abort('internetdisconnected'));
  try {
    await ready(page);
    const dimensions = await page.evaluate(() => ({ width:document.documentElement.scrollWidth, inner:innerWidth }));
    if (dimensions.width !== dimensions.inner) failures.push(`${viewport.width}x${viewport.height}: horizontal overflow ${dimensions.width}/${dimensions.inner}`);
    const layout=await page.evaluate(()=>{const rect=s=>{const r=document.querySelector(s)?.getBoundingClientRect();return r?{top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height}:null;};return{podium:rect('.leaderboard-podium'),list:rect('.leaderboard-results-list'),sticky:rect('.leaderboard-own-sticky'),mainScroll:document.querySelector('main.app-shell-main')?.scrollTop};});
    if(layout.podium&&layout.list&&layout.list.top<layout.podium.bottom-1) failures.push(`${viewport.width}x${viewport.height}: list overlaps podium ${JSON.stringify(layout)}`);
    if(layout.list&&layout.sticky&&layout.sticky.top<layout.list.bottom-1) failures.push(`${viewport.width}x${viewport.height}: sticky bar overlays list ${JSON.stringify(layout)}`);
    if(layout.sticky&&layout.sticky.bottom>viewport.height+1) failures.push(`${viewport.width}x${viewport.height}: sticky bar is clipped below the viewport ${JSON.stringify(layout.sticky)}`);
    if(layout.podium&&layout.podium.height>viewport.height*.38) failures.push(`${viewport.width}x${viewport.height}: podium exceeds 38% height (${layout.podium.height}px)`);

    const podiumIssues = await page.locator('.leaderboard-podium-card').evaluateAll(cards => cards.flatMap(card => {
      const cardRect=card.getBoundingClientRect();
      return [...card.querySelectorAll('.leaderboard-podium-rank,.podium-name,.podium-score,.podium-title')].flatMap(text => {
        const rect=text.getBoundingClientRect();
        const clipped=text.scrollWidth>text.clientWidth+1;
        const outside=rect.left<cardRect.left-1||rect.right>cardRect.right+1||rect.top<cardRect.top-1||rect.bottom>cardRect.bottom+1;
        return clipped||outside?[{text:text.innerText,clipped,outside,scrollWidth:text.scrollWidth,clientWidth:text.clientWidth}]:[];
      });
    }));
    if (podiumIssues.length) failures.push(`${viewport.width}x${viewport.height}: podium text clipped ${JSON.stringify(podiumIssues)}`);
    const samples = await page.locator('.leaderboard-podium-card .podium-title').allTextContents();
    if (!samples.slice(0,3).every(text=>text.includes('SAMPLE'))) failures.push(`${viewport.width}x${viewport.height}: local podium samples are not labelled: ${JSON.stringify(samples)}`);

    const list=page.locator('.leaderboard-results-list');
    const box=await list.boundingBox();
    const cdp=await context.newCDPSession(page);
    const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height-22);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
    await page.waitForTimeout(35);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-120,id:1}]});
    await page.waitForTimeout(80);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await cdp.detach();
    const touchScroll=await list.evaluate(el=>el.scrollTop);
    if(touchScroll<=0) failures.push(`${viewport.width}x${viewport.height}: leaderboard list did not touch-scroll`);
    const mainAfterTouch=await page.locator('main.app-shell-main').evaluate(el=>el.scrollTop);
    if(mainAfterTouch>(layout.mainScroll||0)+1) failures.push(`${viewport.width}x${viewport.height}: touch gesture scrolled the page instead of the leaderboard list (${mainAfterTouch})`);

    await list.evaluate(el=>el.scrollTop=el.scrollHeight);
    await page.waitForTimeout(80);
    const lastRow=page.locator('.leaderboard-score-row').last();
    const clearance=await page.evaluate(()=>{
      const score=document.querySelector('.leaderboard-score-row:last-child > strong');
      const sticky=document.querySelector('.leaderboard-own-sticky');
      return { scoreBottom:score?.getBoundingClientRect().bottom, stickyTop:sticky?.getBoundingClientRect().top, listTop:document.querySelector('.leaderboard-results-list')?.scrollTop, lastScore:score?.innerText };
    });
    if(!(await lastRow.count())||!Number.isFinite(clearance.scoreBottom)||!Number.isFinite(clearance.stickyTop)||clearance.scoreBottom>clearance.stickyTop-1) failures.push(`${viewport.width}x${viewport.height}: last score not above sticky rank bar ${JSON.stringify(clearance)}`);
    const overlaps=await page.evaluate(()=>{const mascot=document.querySelector('.chibi-avatar-trigger')?.getBoundingClientRect();const sticky=document.querySelector('.leaderboard-own-sticky')?.getBoundingClientRect();const intersects=(a,b)=>a&&b&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;const scores=[...document.querySelectorAll('.leaderboard-score-row > strong')].map(el=>el.getBoundingClientRect());return{mascotSticky:intersects(mascot,sticky),mascotScores:scores.filter(r=>intersects(mascot,r)).length};});
    if(overlaps.mascotSticky||overlaps.mascotScores) failures.push(`${viewport.width}x${viewport.height}: mascot covers leaderboard content ${JSON.stringify(overlaps)}`);
    await list.evaluate(el=>el.scrollTop=0);
    await page.screenshot({path:path.join(outputDir,`leaderboard-${viewport.width}x${viewport.height}.png`)});
    console.log(`PASS ${viewport.width}x${viewport.height}: podium fit, list scroll/clearance, offline sample labels.`);
  } catch(error) {
    failures.push(`${viewport.width}x${viewport.height}: ${error.stack||error.message}`);
  } finally { await context.close(); }
}

async function checkNoSampleRowsOnLiveData() {
  const viewport={width:844,height:390};
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true});
  await context.addInitScript(({gameState,records})=>{localStorage.setItem('ewaste-game-state',JSON.stringify(gameState));localStorage.setItem('ewaste-leaderboard',JSON.stringify(records));},{gameState:state,records:savedRecords});
  const page=await context.newPage();
  await page.route('**/*',route=>route.request().url().startsWith(baseURL)?route.continue():route.abort('internetdisconnected'));
  await page.route('**/rest/v1/leaderboard*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify([{user_id:'live-cadet',nickname:'Live Supabase Cadet',score:999,rank_title:'ECO INVESTIGATOR',rank:1}])}));
  try {
    await page.goto(`${baseURL}/?page=leaderboard`,{waitUntil:'domcontentloaded'});
    await page.getByText('Live Supabase Cadet',{exact:true}).waitFor({state:'visible',timeout:12000});
    const visibleText=await page.locator('.leaderboard-v2').innerText();
    if(/Kaelen Storm|Dusty Vance|Captain Ruby|SAMPLE/i.test(visibleText)) failures.push('Live Supabase leaderboard is mixed with local sample entries.');
  } catch(error) { failures.push(`Live data sample-isolation check: ${error.message}`); }
  finally { await context.close(); }
}

try {
  await mkdir(outputDir,{recursive:true});
  for(let attempt=0;attempt<60;attempt++){try{if((await fetch(baseURL)).ok)break;}catch{}await new Promise(resolve=>setTimeout(resolve,250));}
  browser=await chromium.launch({headless:true});
  for(const viewport of viewports) await checkOfflineViewport(viewport);
  await checkNoSampleRowsOnLiveData();
} catch(error) { failures.push(`Runner: ${error.stack||error.message}`); }
finally { await browser?.close(); server.kill('SIGTERM'); }

if(failures.length){console.error('LEADERBOARD FAILURES\n'+failures.join('\n'));process.exitCode=1;}
else console.log(`PASS: leaderboard layout and data isolation at ${viewports.map(v=>`${v.width}x${v.height}`).join(', ')}; screenshots saved to ${outputDir}`);
