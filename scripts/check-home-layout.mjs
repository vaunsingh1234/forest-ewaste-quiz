import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const baseURL = 'http://127.0.0.1:5184';
const viewports = [{ width: 844, height: 390 }, { width: 740, height: 360 }, { width: 915, height: 412 }];
const outputDir = path.resolve('artifacts/home-layout');
const failures = [];
let server;
let browser;

async function startServer() {
  server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5184', '--strictPort'], { stdio: 'ignore' });
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try { if ((await fetch(baseURL)).ok) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error('Vite did not start');
}

async function makePage(viewport, state) {
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await context.addInitScript(saved => {
    if (saved) localStorage.setItem('ewaste-game-state', JSON.stringify(saved));
    localStorage.setItem('ewaste-reduce-effects', 'true');
  }, state || null);
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror', error => failures.push(`${viewport.width}x${viewport.height}: runtime error: ${error.message}`));
  await page.route('**/*', route => route.request().url().startsWith(baseURL) ? route.continue() : route.abort('internetdisconnected'));
  await page.goto(`${baseURL}/?page=home`, { waitUntil: 'domcontentloaded' });
  await page.locator('.forest-home-page').waitFor({ state: 'visible' });
  await page.waitForTimeout(180);
  return { context, page };
}

try {
  await mkdir(outputDir, { recursive: true });
  await startServer();
  browser = await chromium.launch({ headless: true });

  for (const viewport of viewports) {
    const { context, page } = await makePage(viewport, null);
    const report = await page.evaluate(() => {
      const rect = selector => {
        const node = document.querySelector(selector);
        if (!node) return null;
        const box = node.getBoundingClientRect();
        return { selector, left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height, display: getComputedStyle(node).display };
      };
      const keys = ['.home-left-column', '.home-cadet-panel', '.home-pip-card', '#hero-start-btn', '.home-actions button:nth-child(2)', '#cadet-name-input', '.home-cadet-panel > div > div:last-child', '.home-right-column > div[style*="width: 260px"]'];
      const boxes = keys.map(rect).filter(item => item && item.width && item.height && item.display !== 'none');
      const intersect = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
      const pairs = [];
      for (let i = 0; i < boxes.length; i += 1) for (let j = i + 1; j < boxes.length; j += 1) {
        if (['.home-left-column', '.home-cadet-panel', '.home-pip-card'].includes(boxes[i].selector) && ['.home-left-column', '.home-cadet-panel', '.home-pip-card'].includes(boxes[j].selector) && intersect(boxes[i], boxes[j])) pairs.push([boxes[i].selector, boxes[j].selector]);
      }
      const clipped = [...document.querySelectorAll('.home-left-column h1,.home-left-column h1 + div,.home-left-column p,.home-cadet-panel,.home-pip-card,#cadet-name-input,.home-cadet-panel button,.home-actions button')]
        .filter(node => getComputedStyle(node).display !== 'none')
        .flatMap(node => {
          const box = node.getBoundingClientRect();
          const style = getComputedStyle(node);
          const over = box.left < -1 || box.right > innerWidth + 1 || node.scrollWidth > node.clientWidth + 2;
          return over ? [{ text: (node.innerText || node.placeholder || node.tagName).trim().slice(0, 48), box: { left: box.left, right: box.right, top: box.top, bottom: box.bottom }, scrollWidth: node.scrollWidth, clientWidth: node.clientWidth, overflowX: style.overflowX }] : [];
        });
      const main = document.querySelector('main.app-shell-main');
      return {
        width: { scroll: document.documentElement.scrollWidth, inner: innerWidth },
        height: { mainScroll: main.scrollHeight, mainClient: main.clientHeight, pageScroll: document.documentElement.scrollHeight, inner: innerHeight },
        boxes, pairs, clipped,
      };
    });
    if (report.width.scroll !== report.width.inner) failures.push(`${viewport.width}x${viewport.height}: horizontal overflow ${report.width.scroll}/${report.width.inner}`);
    if (report.pairs.length) failures.push(`${viewport.width}x${viewport.height}: overlapping home panels ${JSON.stringify(report.pairs)}`);
    if (report.clipped.length) failures.push(`${viewport.width}x${viewport.height}: clipped home content ${JSON.stringify(report.clipped)}`);
    if (viewport.width !== 740 && report.boxes.filter(box => ['.home-left-column', '.home-cadet-panel', '.home-pip-card'].includes(box.selector)).some(box => box.top < 44 || box.bottom > viewport.height + 1)) {
      failures.push(`${viewport.width}x${viewport.height}: home panels do not fit between toolbar and screen bottom`);
    }
    if (report.height.mainScroll > report.height.mainClient + 2) {
      const before = await page.locator('main.app-shell-main').evaluate(el => el.scrollTop);
      await page.locator('main.app-shell-main').evaluate(el => { el.scrollTop = el.scrollHeight; });
      const after = await page.locator('main.app-shell-main').evaluate(el => el.scrollTop);
      if (after <= before) failures.push(`${viewport.width}x${viewport.height}: tall home content has no usable main scroll`);
    }
    await page.screenshot({ path: path.join(outputDir, `home-${viewport.width}x${viewport.height}.png`) });
    console.log(`HOME ${viewport.width}x${viewport.height}: ${JSON.stringify({ width: report.width, height: report.height, boxes: report.boxes, overlaps: report.pairs, clipped: report.clipped })}`);
    await context.close();
  }

  const { context, page } = await makePage(viewports[0], null);
  const initial = await page.evaluate(() => ({
    state: JSON.parse(localStorage.getItem('ewaste-game-state')),
    points: document.querySelector('[data-topbar-item="points"]')?.innerText.trim(),
  }));
  if (initial.state.score !== 0 || initial.state.ecoImpact !== 0 || initial.state.resourceRecovery !== 0 || initial.state.cityRisk !== 0 || initial.state.completedLocations.length || initial.points !== '0 PTS') {
    failures.push(`fresh state is not clean/zero: ${JSON.stringify({ score: initial.state.score, ecoImpact: initial.state.ecoImpact, resourceRecovery: initial.state.resourceRecovery, cityRisk: initial.state.cityRisk, completed: initial.state.completedLocations.length, points: initial.points })}`);
  }
  await context.close();

  const dirtyState = { playerName: 'Test Cadet', score: 987, ecoImpact: 40, resourceRecovery: 30, cityRisk: 90, timeRemaining: 12, completedLocations: ['tech-district'], inspectedDevices: [], decisions: [], achievements: [], clues: [], unlockedLocations: ['tech-district', 'residential-block'], gameCompleted: false, gameStarted: true, emergencyMode: true, completedPuzzles: [], recyclingScore: 9, recyclingSortedItems: {}, hazardsFound: 2, foundHazardIds: ['battery'], scrapRouteSolved: true, revealedMysteryCauses: [], easterEggs: [], devicesRepaired: 2, devicesRecycled: 3, devicesDonated: 1, badDecisions: 1, quizProgress: {}, quizResults: {}, finaleQuiz: { phase: 'reveal', index: 0, draft: {}, pledges: [] } };
  const resetContextPage = await makePage(viewports[0], dirtyState);
  resetContextPage.page.once('dialog', dialog => dialog.accept());
  await resetContextPage.page.locator('.navbar-menu-button').click();
  await resetContextPage.page.locator('.navbar-drawer').getByRole('button', { name: 'New game' }).click();
  await resetContextPage.page.waitForFunction(() => {
    const state = JSON.parse(localStorage.getItem('ewaste-game-state'));
    return state.score === 0 && state.ecoImpact === 0 && state.resourceRecovery === 0 && state.completedLocations.length === 0 && state.gameStarted === false;
  });
  const reset = await resetContextPage.page.evaluate(() => ({ state: JSON.parse(localStorage.getItem('ewaste-game-state')), points: document.querySelector('[data-topbar-item="points"]')?.innerText.trim() }));
  if (reset.state.score !== 0 || reset.state.completedLocations.length || reset.points !== '0 PTS') failures.push(`New game failed to reset local run: ${JSON.stringify({ score: reset.state.score, completed: reset.state.completedLocations.length, points: reset.points })}`);
  await resetContextPage.context.close();
} catch (error) {
  failures.push(`Runner: ${error.stack || error.message}`);
} finally {
  await browser?.close();
  server?.kill('SIGTERM');
}

if (failures.length) {
  console.error(`FAILURES (${failures.length})\n${failures.join('\n')}`);
  process.exitCode = 1;
} else {
  console.log('PASS home layout at 844x390, 740x360, 915x412; fresh state is 0 PTS; New game resets local progress.');
}
