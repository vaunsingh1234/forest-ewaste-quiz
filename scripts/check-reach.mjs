import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const baseURL = 'http://127.0.0.1:5181';
const routes = [
  'home', 'avatar_select', 'briefing', 'map', 'tech_district',
  'residential_block', 'repair_lab', 'scrap_yard', 'recycling_center',
  'final-mystery', 'results', 'learn', 'achievements', 'impact', 'leaderboard',
];
const viewports = [{ width: 844, height: 390 }, { width: 915, height: 412 }, { width: 740, height: 360 }];
const outputDir = path.resolve('artifacts/reachability');
const failures = [];
let server;
let browserInstance;

const seedState = (overrides = {}) => ({
  playerName: 'Reach Check', studentGrade: '3rd', guideEnabled: true,
  score: 0, ecoImpact: 0, resourceRecovery: 0, cityRisk: 50,
  timeRemaining: 900, completedLocations: [], inspectedDevices: [], decisions: [],
  achievements: [], clues: [], unlockedLocations: ['tech-district', 'residential-block', 'repair-lab', 'scrap-yard', 'recycling-center'],
  gameCompleted: false, gameStarted: true, emergencyMode: false, completedPuzzles: [],
  recyclingScore: 0, recyclingSortedItems: {}, hazardsFound: 0, foundHazardIds: [],
  scrapRouteSolved: false, revealedMysteryCauses: [], easterEggs: [], devicesRepaired: 0,
  devicesRecycled: 0, devicesDonated: 0, badDecisions: 0, presentationMode: false,
  ...overrides,
});

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(baseURL)).ok) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error(`Vite did not start at ${baseURL}`);
}

async function openContext(browser, viewport, state = seedState()) {
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await context.addInitScript(({ state }) => {
    localStorage.setItem('ewaste-game-state', JSON.stringify(state));
    localStorage.setItem('ewaste-reduce-effects', 'true');
  }, { state });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', error => failures.push({ viewport: `${viewport.width}x${viewport.height}`, page: page.url(), check: 'runtime', detail: error.message }));
  return { context, page };
}

async function touchSwipe(page, x, y, distance = 115) {
  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  await page.waitForTimeout(35);
  await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - distance, id: 1 }] });
  await page.waitForTimeout(75);
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await session.detach();
}

async function checkSwipe(page, route, viewport, kind) {
  const main = page.locator('main.app-shell-main');
  const metrics = await main.evaluate(el => ({ client: el.clientHeight, scroll: el.scrollHeight, top: el.scrollTop, rect: el.getBoundingClientRect().toJSON() }));
  if (metrics.scroll <= metrics.client + 2) return;
  await main.evaluate(el => { el.scrollTop = 0; });
  let x = 10;
  let y = Math.min(viewport.height - 10, Math.floor(metrics.rect.bottom - 12));
  if (kind === 'card') {
    const card = page.locator('.card:not([draggable="true"]), .tech-device-panel, .recycling-current-item').first();
    if (!(await card.count())) return;
    const box = await card.boundingBox();
    if (!box || box.y + box.height / 2 < metrics.rect.top || box.y + box.height / 2 > metrics.rect.bottom) return;
    x = Math.max(2, Math.min(viewport.width - 2, Math.floor(box.x + box.width / 2)));
    y = Math.max(Math.floor(metrics.rect.top + 5), Math.min(Math.floor(metrics.rect.bottom - 5), Math.floor(box.y + box.height / 2)));
  }
  const before = await main.evaluate(el => el.scrollTop);
  await touchSwipe(page, x, y);
  const after = await main.evaluate(el => el.scrollTop);
  if (after <= before) failures.push({ viewport: `${viewport.width}x${viewport.height}`, page: route, check: `${kind} touch scroll`, detail: `main scrollTop stayed ${before}; scrollHeight=${metrics.scroll}` });
}

async function inspectPage(page, route, viewport, screenshot = false) {
  await page.goto(`${baseURL}/?page=${encodeURIComponent(route)}`, { waitUntil: 'domcontentloaded' });
  await page.locator('main.app-shell-main').waitFor({ state: 'attached' });
  await page.waitForTimeout(180);
  const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth }));
  if (width.scroll !== width.inner) failures.push({ viewport: `${viewport.width}x${viewport.height}`, page: route, check: 'horizontal overflow', detail: `scrollWidth=${width.scroll}, innerWidth=${width.inner}` });
  if (screenshot) await page.screenshot({ path: path.join(outputDir, `${route}.png`), fullPage: false });
  await checkSwipe(page, route, viewport, 'empty');
  await checkSwipe(page, route, viewport, 'card');
  const main = page.locator('main.app-shell-main');
  await main.evaluate(el => { el.scrollTop = el.scrollHeight; });
  const obstructed = await page.evaluate(() => {
    const visible = [...document.querySelectorAll('button, a[href], input, select, textarea, [role="button"]')]
      .filter(el => {
        const style = getComputedStyle(el), r = el.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 && r.width > 0 && r.height > 0 && !el.closest('[aria-hidden="true"]');
      });
    return visible.flatMap(el => {
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      const r = el.getBoundingClientRect(), x = Math.floor(r.left + r.width / 2), y = Math.floor(r.top + r.height / 2);
      const hit = document.elementFromPoint(x, y);
      return x >= 0 && y >= 0 && x < innerWidth && y < innerHeight && hit && (hit === el || el.contains(hit)) ? [] : [{ tag: el.tagName, text: (el.innerText || el.getAttribute('aria-label') || el.getAttribute('placeholder') || '').trim().slice(0, 50), center: [x, y], hit: hit?.tagName || null }];
    });
  });
  for (const control of obstructed) failures.push({ viewport: `${viewport.width}x${viewport.height}`, page: route, check: 'control reachable at bottom', detail: JSON.stringify(control) });
}

async function checkStateControls(page, selector, label, viewport) {
  const obstructed = await page.locator(selector).evaluateAll(containers => containers.flatMap(container => {
    const controls = [...container.querySelectorAll('button, a[href], input, select, textarea, [role="button"]')];
    return controls.flatMap(el => {
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      const style = getComputedStyle(el), r = el.getBoundingClientRect();
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) <= 0 || !r.width || !r.height) return [];
      const x = Math.floor(r.left + r.width / 2), y = Math.floor(r.top + r.height / 2), hit = document.elementFromPoint(x, y);
      return x >= 0 && y >= 0 && x < innerWidth && y < innerHeight && hit && (hit === el || el.contains(hit)) ? [] : [{ text: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 50), center: [x, y], hit: hit?.tagName || null }];
    });
  }));
  for (const control of obstructed) failures.push({ viewport: `${viewport.width}x${viewport.height}`, page: label, check: 'state control reachable', detail: JSON.stringify(control) });
}

async function checkSpecialStates(browser) {
  const viewport = viewports[0];
  // Tech District decision result card with its persistent Continue action.
  {
    const { context, page } = await openContext(browser, viewport);
    await page.goto(`${baseURL}/?page=tech_district`, { waitUntil: 'domcontentloaded' });
    await page.locator('.tech-device-card').first().click();
    await page.getByRole('button', { name: /make disposal decision/i }).click();
    await page.getByRole('button', { name: /repair/i }).first().click();
    await page.locator('.tech-result-card').waitFor({ state: 'visible' });
    await page.screenshot({ path: path.join(outputDir, 'state-tech-result.png') });
    await checkStateControls(page, '.tech-result-card', 'tech result card', viewport);
    const footer = await page.locator('.tech-result-footer button').boundingBox();
    if (!footer || footer.y < 0 || footer.y + footer.height > viewport.height) failures.push({ viewport: '844x390', page: 'tech result', check: 'sticky continue visible', detail: JSON.stringify(footer) });
    await context.close();
  }
  // Completed Tech District unlock state.
  {
    const ids = ['smartphone', 'laptop', 'battery', 'charger', 'headphones', 'printer'];
    const decisions = ids.map(deviceId => ({ deviceId, choice: 'repair', correct: true, score: 50 }));
    const state = seedState({ decisions, completedPuzzles: ['circuit-puzzle'] });
    const { context, page } = await openContext(browser, viewport, state);
    await page.goto(`${baseURL}/?page=tech_district`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /advance to next zone/i }).click();
    await page.locator('.reachable-modal-card').waitFor({ state: 'visible' });
    await page.screenshot({ path: path.join(outputDir, 'state-unlock-modal.png') });
    await checkStateControls(page, '.reachable-modal-card', 'unlock modal', viewport);
    const footer = await page.getByRole('button', { name: /enter area/i }).boundingBox();
    if (!footer || footer.y < 0 || footer.y + footer.height > viewport.height) failures.push({ viewport: '844x390', page: 'unlock modal', check: 'enter button visible', detail: JSON.stringify(footer) });
    await context.close();
  }
  // Waypoint bottom sheet and the guide sheet.
  {
    const { context, page } = await openContext(browser, viewport);
    await page.goto(`${baseURL}/?page=map`, { waitUntil: 'domcontentloaded' });
    const waypoint = page.locator('.city-map-waypoint').first();
    if (await waypoint.count()) {
      await waypoint.click();
      await page.locator('.city-map-bottom-sheet').waitFor({ state: 'visible' });
      await page.screenshot({ path: path.join(outputDir, 'state-map-sheet.png') });
      await checkStateControls(page, '.city-map-bottom-sheet', 'map bottom sheet', viewport);
    }
    const trigger = page.locator('.chibi-avatar-trigger');
    if (await trigger.count()) {
      await trigger.click();
      await page.locator('.chibi-dialog-bubble').waitFor({ state: 'visible' });
      await page.screenshot({ path: path.join(outputDir, 'state-guide-sheet.png') });
      await checkStateControls(page, '.chibi-dialog-bubble', 'guide sheet', viewport);
    }
    await context.close();
  }
  // Achievement toast after the first inspection.
  {
    const { context, page } = await openContext(browser, viewport);
    await page.goto(`${baseURL}/?page=tech_district`, { waitUntil: 'domcontentloaded' });
    await page.locator('.tech-device-card').first().click();
    await page.locator('.achievement-toast').waitFor({ state: 'visible' });
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(outputDir, 'state-achievement-toast.png') });
    await checkStateControls(page, '.achievement-toast', 'achievement toast', viewport);
    await page.getByRole('button', { name: /dismiss first response notification/i }).evaluate(el => el.click());
    await context.close();
  }
  // Touch-first circuit puzzle selection and placement fallback.
  {
    const { context, page } = await openContext(browser, viewport);
    await page.goto(`${baseURL}/?page=tech_district`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /start puzzle/i }).click();
    const component = page.locator('.circuit-component').filter({ hasText: 'Battery' }).first();
    await component.click();
    if (!(await component.evaluate(el => el.classList.contains('is-selected')))) failures.push({ viewport: '844x390', page: 'circuit puzzle', check: 'tap select', detail: 'Battery did not become selected' });
    await page.locator('.circuit-drop-zone[data-circuit-zone="hazardous"]').click();
    if (!(await page.locator('.circuit-drop-zone[data-circuit-zone="hazardous"]').innerText()).includes('Battery')) failures.push({ viewport: '844x390', page: 'circuit puzzle', check: 'tap place', detail: 'Battery did not appear in the hazardous bin' });
    await page.screenshot({ path: path.join(outputDir, 'state-circuit-puzzle.png') });
    await context.close();
  }
  // Hold then drag must move a component into a bin without scrolling the page.
  {
    const { context, page } = await openContext(browser, viewport);
    await page.goto(`${baseURL}/?page=tech_district`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /start puzzle/i }).click();
    const component = page.locator('.circuit-component').filter({ hasText: 'Battery' }).first();
    const zone = page.locator('.circuit-drop-zone[data-circuit-zone="hazardous"]');
    const source = await component.boundingBox(), target = await zone.boundingBox();
    if (!source || !target) {
      failures.push({ viewport: '844x390', page: 'circuit puzzle', check: 'touch drag setup', detail: 'Could not locate component or hazardous bin' });
    } else {
      const session = await context.newCDPSession(page);
      const sx = Math.floor(source.x + source.width / 2), sy = Math.floor(source.y + source.height / 2);
      const tx = Math.floor(target.x + target.width / 2), ty = Math.floor(target.y + 40);
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sx, y: sy, id: 2 }] });
      await page.waitForTimeout(210);
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: tx, y: ty, id: 2 }] });
      await page.waitForTimeout(50);
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await session.detach();
      if (!(await zone.innerText()).includes('Battery')) failures.push({ viewport: '844x390', page: 'circuit puzzle', check: 'hold then drag', detail: 'Battery did not land in the hazardous bin' });
    }
    await context.close();
  }
}

try {
  await mkdir(outputDir, { recursive: true });
  server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5181', '--strictPort'], { stdio: 'ignore' });
  await waitForServer();
  const browser = browserInstance = await chromium.launch({ headless: true });
  for (const viewport of viewports) {
    for (const route of routes) {
      const { context, page } = await openContext(browser, viewport);
      await inspectPage(page, route, viewport, viewport.width === 844);
      await context.close();
    }
  }
  await checkSpecialStates(browser);
  await browser.close();
} catch (error) {
  failures.push({ viewport: '-', page: '-', check: 'runner', detail: error.stack || error.message });
} finally {
  if (browserInstance) await browserInstance.close().catch(() => {});
  if (server) server.kill('SIGTERM');
}

console.log('\nReachability failures');
console.table(failures.map(item => ({ ...item, detail: String(item.detail).slice(0, 120) })));
if (failures.length) console.log(JSON.stringify(failures, null, 2));
console.log(`Checked ${routes.length} routes at ${viewports.length} landscape viewports; screenshots: ${outputDir}`);
if (failures.length) process.exitCode = 1;
