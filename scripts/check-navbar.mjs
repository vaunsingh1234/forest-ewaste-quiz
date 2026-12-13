import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const baseURL = 'http://127.0.0.1:5183';
const viewports = [{ width: 844, height: 390 }, { width: 740, height: 360 }, { width: 915, height: 412 }];
const state = {
  playerName: 'Forest Cadet With A Long Name', studentGrade: '3rd', guideEnabled: true, score: 815,
  ecoImpact: 5, resourceRecovery: 4, cityRisk: 50, timeRemaining: 900,
  completedLocations: [], inspectedDevices: [], decisions: [], achievements: [], clues: [],
  unlockedLocations: ['tech-district'], gameCompleted: false, gameStarted: true, emergencyMode: false,
  completedPuzzles: [], recyclingScore: 0, recyclingSortedItems: {}, hazardsFound: 0, foundHazardIds: [],
  scrapRouteSolved: false, revealedMysteryCauses: [], easterEggs: [], devicesRepaired: 0,
  devicesRecycled: 0, devicesDonated: 0, badDecisions: 0, presentationMode: false,
  quizProgress: {}, quizResults: {}, finaleQuiz: { phase: 'reveal', index: 0, draft: {}, pledges: [] },
};
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5183', '--strictPort'], { stdio: 'ignore' });
let browser;
const failures = [];

try {
  for (let i=0; i<60; i++) { try { if ((await fetch(baseURL)).ok) break; } catch {} await new Promise(resolve => setTimeout(resolve,250)); }
  browser = await chromium.launch({ headless: true });
  for (const viewport of viewports) {
    const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true });
    await context.addInitScript(saved => { localStorage.setItem('ewaste-game-state', JSON.stringify(saved)); localStorage.setItem('ewaste-reduce-effects', 'true'); }, state);
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    await page.route('**/*', route => route.request().url().startsWith(baseURL) ? route.continue() : route.abort('internetdisconnected'));
    await page.goto(`${baseURL}/?page=map`, { waitUntil: 'domcontentloaded' });
    await page.locator('.app-shell-header .app-navbar').waitFor({ state: 'visible' });
    await page.waitForTimeout(150);
    const intersections = await page.evaluate(() => {
      const selectors = ['[data-topbar-item="menu"]','[data-topbar-item="title"]','[data-topbar-item="player"]','[data-topbar-item="points"]','[data-topbar-item="presentation"]','[data-topbar-item="reset"]'];
      const boxes = selectors.flatMap(selector => { const el=document.querySelector(selector),r=el?.getBoundingClientRect(); if(!el||getComputedStyle(el).display==='none'||!r?.width||!r.height)return[];return[{selector,box:{left:r.left,right:r.right,top:r.top,bottom:r.bottom}}]; });
      const overlaps=[];
      for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i].box,b=boxes[j].box;if(a.left < b.right-.5 && a.right > b.left+.5 && a.top < b.bottom-.5 && a.bottom > b.top+.5)overlaps.push([boxes[i].selector,boxes[j].selector]);}
      return {boxes,overlaps,documentWidth:document.documentElement.scrollWidth,innerWidth};
    });
    if (intersections.documentWidth !== intersections.innerWidth) failures.push(`${viewport.width}x${viewport.height}: horizontal overflow ${intersections.documentWidth}/${intersections.innerWidth}`);
    if (intersections.overlaps.length) failures.push(`${viewport.width}x${viewport.height}: top bar overlap ${JSON.stringify(intersections.overlaps)}`);
    await page.locator('.navbar-menu-button').click();
    const drawer = page.locator('.navbar-drawer');
    const menuIssue = await drawer.evaluate(el => {
      const rows=[...el.querySelectorAll('.navbar-drawer-row')];
      return { rows:rows.map(row=>({text:row.innerText,height:Math.round(row.getBoundingClientRect().height),display:getComputedStyle(row).display,cssHeight:getComputedStyle(row).height})), drawerText:el.innerText.slice(-140), hasParagraph:Boolean(el.querySelector('p,.cloud-privacy-note')), hasPrivacy:/Privacy & data/.test(el.innerText), leaksPrivacy:/What we store|anonymous user ID/i.test(el.innerText) };
    });
    if (menuIssue.rows.some(row=>row.height>60) || menuIssue.hasParagraph || !menuIssue.hasPrivacy || menuIssue.leaksPrivacy) failures.push(`${viewport.width}x${viewport.height}: drawer is not compact: ${JSON.stringify(menuIssue)}`);
    await drawer.getByRole('button',{name:/Privacy & data/}).click();
    const modal=page.locator('.privacy-modal');
    await modal.waitFor({state:'visible'});
    const modalCheck=await modal.evaluate(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,maxHeight:innerHeight*.8,text:el.innerText}));
    if(modalCheck.width>420.5||modalCheck.height>modalCheck.maxHeight+1||!modalCheck.text.includes('What we store')||!modalCheck.text.includes('Google account email')) failures.push(`${viewport.width}x${viewport.height}: privacy modal bounds/content failed: ${JSON.stringify(modalCheck)}`);
    await modal.getByRole('button',{name:'Close'}).click();
    console.log(`PASS ${viewport.width}x${viewport.height}: toolbar items separated; drawer compact; privacy modal opens.`);
    await context.close();
  }
} catch(error) {
  failures.push(`Runner: ${error.stack||error.message}`);
} finally {
  await browser?.close(); server.kill('SIGTERM');
}
if (failures.length) { console.error('FAILURES\n'+failures.join('\n')); process.exitCode=1; }
