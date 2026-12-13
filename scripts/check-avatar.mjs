import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const baseURL = 'http://127.0.0.1:5187';
const viewports = [{ width: 844, height: 390 }, { width: 740, height: 360 }, { width: 915, height: 412 }];
const outputDir = path.resolve('artifacts/avatar');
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
  await mkdir(outputDir, { recursive: true });
  server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5187', '--strictPort'], { stdio: 'ignore' });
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
    page.on('pageerror', error => failures.push(`${viewport.width}x${viewport.height}: runtime ${error.message}`));
    await page.route('**/*', route => route.request().url().startsWith(baseURL) ? route.continue() : route.abort('internetdisconnected'));
    await page.goto(`${baseURL}/?page=avatar_select`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Choose Headgear' }).waitFor({ state: 'visible' });
    await page.locator('.avatar-gear-card').first().waitFor({ state: 'visible' });
    await page.waitForTimeout(100);

    const before = await page.evaluate(() => {
      const box = selector => {
        const node = document.querySelector(selector);
        if (!node) return null;
        const rect = node.getBoundingClientRect();
        return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height, scrollWidth: node.scrollWidth, clientWidth: node.clientWidth, scrollHeight: node.scrollHeight, clientHeight: node.clientHeight };
      };
      const scroll = document.querySelector('.avatar-inventory-scroll');
      const scrollRect = scroll.getBoundingClientRect();
      const footer = box('.avatar-action-bar');
      const cards = [...document.querySelectorAll('.avatar-gear-card')].map(card => {
        const rect = card.getBoundingClientRect();
        const textParts = [...card.querySelectorAll('.avatar-item-name,.avatar-item-bonus')].map(part => { const box = part.getBoundingClientRect(); return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, scrollWidth: part.scrollWidth, clientWidth: part.clientWidth, scrollHeight: part.scrollHeight, clientHeight: part.clientHeight }; });
        return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height, text: card.innerText, textParts };
      });
      const firstCard = document.querySelector('.avatar-gear-card');
      const cardParts = [...firstCard.children].map(node => { const rect = node.getBoundingClientRect(); const style = getComputedStyle(node); const image = node.querySelector('img'); const imageRect = image?.getBoundingClientRect(); return { className: node.className, top: rect.top, bottom: rect.bottom, height: rect.height, width: rect.width, display: style.display, minHeight: style.minHeight, maxHeight: style.maxHeight, image: imageRect ? { top: imageRect.top, bottom: imageRect.bottom, width: imageRect.width, height: imageRect.height } : null }; });
      const state = JSON.parse(localStorage.getItem('ewaste-game-state'));
      return {
        width: { scroll: document.documentElement.scrollWidth, inner: innerWidth }, cardParts,
        height: { scroll: document.documentElement.scrollHeight, inner: innerHeight },
        header: box('.avatar-studio-header'), footer, scroll: { ...box('.avatar-inventory-scroll'), left: scrollRect.left, right: scrollRect.right, top: scrollRect.top, bottom: scrollRect.bottom }, cards,
        buttons: [...document.querySelectorAll('.avatar-action-bar button')].map(button => { const rect = button.getBoundingClientRect(); return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, height: rect.height }; }),
        mascotDisplay: getComputedStyle(document.querySelector('.chibi-guide-container') || document.body).display,
        state,
      };
    });

    if (before.width.scroll !== before.width.inner) failures.push(`${viewport.width}x${viewport.height}: horizontal page overflow ${before.width.scroll}/${before.width.inner}`);
    if (before.height.scroll > before.height.inner + 1) failures.push(`${viewport.width}x${viewport.height}: page-level vertical scroll ${before.height.scroll}/${before.height.inner}`);
    if (!before.header || before.header.top < 39 || before.header.bottom > viewport.height) failures.push(`${viewport.width}x${viewport.height}: wardrobe header clipped/outside viewport ${JSON.stringify(before.header)}`);
    if (!before.footer || before.footer.top < 39 || before.footer.bottom > viewport.height + 1) failures.push(`${viewport.width}x${viewport.height}: footer buttons not visible ${JSON.stringify(before.footer)}`);
    if (before.cards.some(card => card.left < before.scroll.left - 1 || card.right > before.scroll.right + 1)) failures.push(`${viewport.width}x${viewport.height}: a gear card exceeds the inventory viewport width`);
    const expectedColumns = viewport.width < 800 ? 2 : 3;
    const actualColumns = (await page.locator('.avatar-inventory-grid').evaluate(element => getComputedStyle(element).gridTemplateColumns)).split(' ').length;
    if (actualColumns !== expectedColumns) failures.push(`${viewport.width}x${viewport.height}: expected ${expectedColumns} gear columns but found ${actualColumns}`);
    for (const card of before.cards) {
      if (card.textParts.some(part => part.left < card.left - 1 || part.right > card.right + 1 || part.top < card.top - 1 || part.bottom > card.bottom + 1 || part.scrollWidth > part.clientWidth + 1 || part.scrollHeight > part.clientHeight + 1)) failures.push(`${viewport.width}x${viewport.height}: clipped gear name/perk in ${card.text.replaceAll('\n', ' ')}`);
    }
    const icon = before.cardParts.find(part => part.className === 'avatar-item-icon');
    const name = before.cardParts.find(part => part.className === 'avatar-item-name');
    if (icon?.image && (icon.image.top < icon.top - 1 || icon.image.bottom > icon.bottom + 1 || icon.image.width > icon.width + 1 || icon.image.height > icon.height + 1)) failures.push(`${viewport.width}x${viewport.height}: gear icon exceeds its image frame ${JSON.stringify(icon)}`);
    if (icon && name && icon.bottom > name.top + 1) failures.push(`${viewport.width}x${viewport.height}: gear name overlaps icon`);
    for (let i = 0; i < before.cards.length; i += 1) {
      const card = before.cards[i];
      const visibleCardTop = Math.max(card.top, before.scroll.top);
      const visibleCardBottom = Math.min(card.bottom, before.scroll.bottom);
      const intersectsFooter = card.left < before.footer.right && card.right > before.footer.left && visibleCardTop < before.footer.bottom && visibleCardBottom > before.footer.top;
      if (intersectsFooter) failures.push(`${viewport.width}x${viewport.height}: gear card overlaps footer (${card.text.replaceAll('\n', ' ')})`);
    }
    if (before.buttons.length !== 2 || before.buttons.some(button => button.height < 44 || button.top < before.footer.top || button.bottom > before.footer.bottom + 1)) failures.push(`${viewport.width}x${viewport.height}: footer buttons are clipped or too short`);
    if (before.buttons.length === 2 && before.buttons[0].right > before.buttons[1].left + 1) failures.push(`${viewport.width}x${viewport.height}: footer buttons overlap`);
    if (before.mascotDisplay !== 'none') failures.push(`${viewport.width}x${viewport.height}: floating mascot button can cover wardrobe controls`);
    if (viewport.width === 844 && (!before.state || before.state.score !== 0 || before.state.completedLocations.length !== 0)) failures.push('fresh game state was not clean on the wardrobe screen');

    const scrollResult = await page.locator('.avatar-inventory-scroll').evaluate(async element => {
      element.scrollTop = element.scrollHeight;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const lastCard = element.querySelector('.avatar-gear-card:last-child').getBoundingClientRect();
      const viewport = element.getBoundingClientRect();
      const footer = document.querySelector('.avatar-action-bar').getBoundingClientRect();
      return { scrollTop: element.scrollTop, maxScroll: element.scrollHeight - element.clientHeight, lastBottom: lastCard.bottom, viewportBottom: viewport.bottom, footerTop: footer.top };
    });
    if (scrollResult.maxScroll <= 0 || scrollResult.scrollTop <= 0) failures.push(`${viewport.width}x${viewport.height}: gear grid does not scroll`);
    if (scrollResult.lastBottom > scrollResult.viewportBottom + 1 || scrollResult.lastBottom > scrollResult.footerTop - 1) failures.push(`${viewport.width}x${viewport.height}: last gear card cannot scroll fully above footer ${JSON.stringify(scrollResult)}`);
    await page.locator('.avatar-inventory-scroll').evaluate(element => { element.scrollTop = 0; });
    await page.screenshot({ path: path.join(outputDir, `avatar-${viewport.width}x${viewport.height}.png`) });
    console.log(`AVATAR ${viewport.width}x${viewport.height}: ${JSON.stringify({ width: before.width, height: before.height, header: before.header, footer: before.footer, cards: before.cards.length, cardParts: before.cardParts, gridColumns: await page.locator('.avatar-inventory-grid').evaluate(element => getComputedStyle(element).gridTemplateColumns), scrollResult })}`);
    await context.close();
  }
} catch (error) {
  failures.push(`Runner: ${error.stack || error.message}`);
} finally {
  await browser?.close();
  server?.kill('SIGTERM');
}

if (failures.length) {
  console.error(`AVATAR LAYOUT FAILURES (${failures.length})\n${failures.join('\n')}`);
  process.exitCode = 1;
} else console.log('PASS wardrobe layout, footer reachability, and scroll at all three landscape sizes.');
