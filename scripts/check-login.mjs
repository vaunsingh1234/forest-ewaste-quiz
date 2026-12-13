import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const baseURL = 'http://127.0.0.1:5185';
const viewports = [{ width: 844, height: 390 }, { width: 740, height: 360 }, { width: 915, height: 412 }];
const failures = [];
let server;
let browser;

async function waitForServer() {
  for (let i = 0; i < 60; i += 1) {
    try { if ((await fetch(baseURL)).ok) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error('Vite did not start');
}

try {
  server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5185', '--strictPort'], { stdio: 'ignore' });
  await waitForServer();
  browser = await chromium.launch({ headless: true });
  for (const viewport of viewports) {
    const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    await context.addInitScript(() => {
      localStorage.clear();
      localStorage.setItem('ewaste-reduce-effects', 'true');
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    let anonymousSignupBeforeChoice = 0;
    page.on('request', request => { if (request.url().includes('/auth/v1/signup')) anonymousSignupBeforeChoice += 1; });
    await page.route('**/*', route => route.request().url().startsWith(baseURL) ? route.continue() : route.abort('internetdisconnected'));
    page.on('pageerror', error => failures.push(`${viewport.width}x${viewport.height}: runtime ${error.message}`));
    await page.goto(baseURL, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'E-WASTE: THE LAST DEVICE' }).waitFor({ state: 'visible' });
    const choiceBeforeTap = await page.evaluate(() => localStorage.getItem('authChoice'));
    if (choiceBeforeTap !== null) failures.push(`${viewport.width}x${viewport.height}: authChoice was set before a login button was tapped`);
    if (anonymousSignupBeforeChoice) failures.push(`${viewport.width}x${viewport.height}: attempted anonymous sign-in before a login button was tapped`);
    const layout = await page.evaluate(() => {
      const selectors = ['.login-screen', '.login-card', '.login-brand-mark', '.login-logo', '.login-card h1', '.login-actions', '.login-google-button', '.login-google-button svg', '.login-guest-button', '.login-privacy'];
      const boxes = selectors.map(selector => {
        const element = document.querySelector(selector);
        if (!element) return { selector, missing: true };
        const box = element.getBoundingClientRect();
        return { selector, left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height, scrollWidth: element.scrollWidth, clientWidth: element.clientWidth };
      });
      return { width: { document: document.documentElement.scrollWidth, inner: innerWidth }, height: { document: document.documentElement.scrollHeight, inner: innerHeight }, boxes };
    });
    if (layout.width.document !== layout.width.inner) failures.push(`${viewport.width}x${viewport.height}: horizontal overflow ${layout.width.document}/${layout.width.inner}`);
    if (layout.height.document > layout.height.inner + 1) failures.push(`${viewport.width}x${viewport.height}: vertical page overflow ${layout.height.document}/${layout.height.inner}`);
    const outside = layout.boxes.filter(box => box.missing || box.left < -1 || box.right > viewport.width + 1 || box.top < -1 || box.bottom > viewport.height + 1 || box.scrollWidth > box.clientWidth + 2);
    if (outside.length) failures.push(`${viewport.width}x${viewport.height}: missing, clipped or off-screen login elements ${JSON.stringify(outside)}`);
    const googleStyle = await page.locator('.login-google-button').evaluate(element => {
      const style = getComputedStyle(element);
      const logo = element.querySelector('svg');
      return {
        background: style.backgroundColor,
        color: style.color,
        borderColor: style.borderTopColor,
        fontWeight: style.fontWeight,
        fontFamily: style.fontFamily,
        height: element.getBoundingClientRect().height,
        logoSize: logo ? [logo.getAttribute('width'), logo.getAttribute('height'), logo.getAttribute('viewBox')] : null,
        logoFills: logo ? [...logo.querySelectorAll('path')].map(path => path.getAttribute('fill')) : [],
      };
    });
    if (googleStyle.background !== 'rgb(255, 255, 255)' || googleStyle.color !== 'rgb(31, 31, 31)' || googleStyle.fontWeight !== '400' || googleStyle.height < 44 || googleStyle.logoSize?.join(',') !== '20,20,0 0 48 48' || googleStyle.logoFills.join(',') !== '#EA4335,#4285F4,#FBBC05,#34A853') failures.push(`${viewport.width}x${viewport.height}: Google button branding mismatch ${JSON.stringify(googleStyle)}`);
    await page.screenshot({ path: `artifacts/login-${viewport.width}x${viewport.height}.png` });
    await page.goto(`${baseURL}/?page=admin`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'E-WASTE: THE LAST DEVICE' }).waitFor({ state: 'visible' });
    if (await page.locator('.admin-login-screen, #admin-login-submit-btn').count()) failures.push(`${viewport.width}x${viewport.height}: removed admin shortcut still opens an admin page`);
    console.log(`PASS login ${viewport.width}x${viewport.height}: ${JSON.stringify({ width: layout.width, height: layout.height, boxes: layout.boxes })}`);
    await context.close();
  }

  const testGuestMode = async (networkMode) => {
    const context = await browser.newContext({ viewport: viewports[0], isMobile: true, hasTouch: true });
    await context.addInitScript(() => localStorage.clear());
    const page = await context.newPage();
    if (networkMode === 'blocked') {
      await page.route('**/*', route => route.request().url().startsWith(baseURL) ? route.continue() : route.abort('internetdisconnected'));
    } else {
      // Keep the browser online while delaying/rejecting only the auth request,
      // proving the home screen does not wait for Supabase and avoiding test accounts.
      await page.route('**/auth/v1/signup*', async route => {
        await new Promise(resolve => setTimeout(resolve, 1200));
        await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'Playwright simulated auth outage' }) });
      });
    }
    await page.goto(baseURL, { waitUntil: 'domcontentloaded' });
    const startedAt = Date.now();
    await page.getByRole('button', { name: 'Play as guest' }).click();
    await page.locator('.forest-home-page').waitFor({ state: 'visible', timeout: 3000 });
    const elapsed = Date.now() - startedAt;
    const { state, choice, points } = await page.evaluate(() => ({
      state: JSON.parse(localStorage.getItem('ewaste-game-state')),
      choice: localStorage.getItem('authChoice'),
      points: document.querySelector('.navbar-points')?.textContent?.trim(),
    }));
    if (choice !== 'guest') failures.push(`${networkMode} guest: tap did not immediately persist authChoice=guest`);
    if (!state || state.score !== 0 || state.completedLocations.length !== 0) failures.push(`${networkMode} guest: did not reach a clean local save`);
    if (!/^0\s*PTS$/.test(points || '')) failures.push(`${networkMode} guest: top bar did not show 0 PTS (${points})`);
    if (elapsed >= 1000) failures.push(`${networkMode} guest: waited ${elapsed}ms for home; auth must not block navigation`);
    console.log(`PASS guest ${networkMode}: home + 0 PTS in ${elapsed}ms`);
    await context.close();
  };
  await testGuestMode('blocked');
  await testGuestMode('online');
} catch (error) {
  failures.push(`Runner: ${error.stack || error.message}`);
} finally {
  await browser?.close();
  server?.kill('SIGTERM');
}

if (failures.length) {
  console.error(`LOGIN FAILURES (${failures.length})\n${failures.join('\n')}`);
  process.exitCode = 1;
} else console.log('PASS login layout and Google button branding at all three sizes; guest works online/offline without waiting; admin shortcut remains removed.');
