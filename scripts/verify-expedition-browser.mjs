/** Run against a local production preview with PLAYWRIGHT_MODULE set if needed. */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/google-chrome-stable',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
const origin = process.env.RELEASE_PREVIEW || 'http://127.0.0.1:4361';
const evidence = process.env.EXPEDITION_EVIDENCE;
const axeSource = process.env.AXE_PATH && readFileSync(process.env.AXE_PATH, 'utf8');
const viewports = [[1920, 1080], [1440, 900], [1024, 768], [768, 1024], [390, 844], [320, 700]];
if (evidence) mkdirSync(evidence, { recursive: true });

const position = (page, p) => page.evaluate(value => {
  const stage = document.querySelector('.expedition-stage');
  const { offsetHeight, offsetTop } = document.querySelector('.expedition');
  scrollTo({ top: offsetTop + (offsetHeight - stage.offsetHeight) * value, behavior: 'instant' });
}, p);
const progress = page => page.locator('.expedition-stage').evaluate(stage => Number(stage.style.getPropertyValue('--progress')));
const waitAt = (page, p) => page.waitForFunction(value => {
  const stage = document.querySelector('.expedition-stage');
  return Math.abs(Number(stage.style.getPropertyValue('--progress')) - value) < .005;
}, p);
const screenshot = (page, filename) => evidence && page.screenshot({ path: join(evidence, filename), animations: 'disabled' });

async function checkLayout(page, width, phase) {
  const state = await page.evaluate(current => {
    const currentCopy = document.querySelector(current === 'end' ? '.expedition-relief' : '.expedition-opening');
    const heading = currentCopy.querySelector('h1, h2');
    const nav = document.querySelector('.expedition-nav');
    const rect = heading.getBoundingClientRect();
    const brand = document.querySelector('.expedition-brand').getBoundingClientRect();
    const navRect = nav.getBoundingClientRect();
    const rails = document.querySelector('.expedition-rail').getBoundingClientRect();
    const dek = currentCopy.querySelector('.expedition-dek').getBoundingClientRect();
    return {
      width: document.documentElement.scrollWidth,
      inside: rect.x >= 0 && rect.right <= innerWidth,
      rowsFit: rect.top >= navRect.bottom && dek.bottom < rails.top,
      headerFit: document.dir === 'rtl' ? navRect.right <= brand.left : brand.right <= navRect.left,
      linkHeight: nav.querySelector('.expedition-atlas').getBoundingClientRect().height,
    };
  }, phase);
  assert.equal(state.width, width, 'No horizontal overflow');
  assert.ok(state.inside && state.rowsFit && state.headerFit, JSON.stringify(state));
  assert.ok(state.linkHeight >= 44);
}

async function scan(page) {
  if (!axeSource) return;
  const findings = await page.evaluate(async source => {
    window.eval(source);
    const { violations } = await window.axe.run({
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    });
    return violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })) }));
  }, axeSource);
  assert.deepEqual(findings, []);
}

try {
  for (const [width, height] of viewports) for (const lang of ['en', 'ar']) {
    const context = await browser.newContext({
      viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700,
      deviceScaleFactor: width < 700 ? 2 : 1,
    });
    await context.addInitScript(() => {
      const draw = WebGL2RenderingContext.prototype.drawElements;
      const samples = new Uint8Array(4);
      WebGL2RenderingContext.prototype.drawElements = function (...args) {
        draw.apply(this, args);
        if (!this.canvas.classList.contains('expedition-canvas')) return;
        const colors = [];
        for (const x of [.19, .34, .49, .64, .79]) {
          for (const y of [.21, .40, .58, .76]) {
            this.readPixels(Math.floor(this.drawingBufferWidth * x), Math.floor(this.drawingBufferHeight * y),
              1, 1, this.RGBA, this.UNSIGNED_BYTE, samples);
            colors.push([...samples]);
          }
        }
        window.expeditionFrame = { colors, count: 1 + (window.expeditionFrame?.count ?? 0) };
      };
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + (lang === 'en' ? '/en/' : '/'));
    await page.evaluate(() => document.fonts.ready);
    await page.locator('.expedition[data-render=live]').waitFor();
    await waitAt(page, 0);
    await checkLayout(page, width, 'start');
    if (width === 1440 || width === 390) {
      await scan(page);
      await screenshot(page, `${lang}-${width}-01-chart.png`);
    }
    if (width === 390) {
      const touch = await context.newCDPSession(page);
      const touchPoint = y => [{ x: 180, y, id: 0 }];
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touchPoint(675) });
      for (const y of [625, 565, 500, 440, 360, 285]) {
        await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touchPoint(y) });
        await page.waitForTimeout(24);
      }
      // Release after a short hold so momentum does not fight the next anchor test.
      await page.waitForTimeout(260);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForFunction(() => scrollY > 200);
      await page.waitForFunction(() => Number(document.querySelector('.expedition-stage').style.getPropertyValue('--progress')) > .1);
    } else if (width === 1440) {
      await page.mouse.move(730, 550);
      await page.mouse.wheel(0, 432);
      await page.waitForFunction(() => scrollY > 350);
      await page.waitForFunction(() => Number(document.querySelector('.expedition-stage').style.getPropertyValue('--progress')) > .2);
    }
    await position(page, .5);
    await waitAt(page, .5);
    const midpoint = await page.evaluate(() => window.expeditionFrame);
    const settled = await progress(page);
    await page.waitForTimeout(140);
    assert.equal(await progress(page), settled, 'The progression stops without input');
    assert.equal(await page.evaluate(() => window.expeditionFrame.count), midpoint.count, 'The renderer idles with the scroll');
    if (width === 1440 || width === 390) await screenshot(page, `${lang}-${width}-02-descent.png`);
    await position(page, 1);
    await waitAt(page, 1);
    await checkLayout(page, width, 'end');
    assert.notDeepEqual(await page.evaluate(() => window.expeditionFrame.colors), midpoint.colors,
      'Forward scroll changes actual canvas pixels');
    if (width === 1440 || width === 390) {
      await scan(page);
      await screenshot(page, `${lang}-${width}-03-relief.png`);
    }
    await position(page, .5);
    await waitAt(page, .5);
    assert.deepEqual(await page.evaluate(() => window.expeditionFrame.colors), midpoint.colors,
      'Reverse scroll reproduces the same terrain pixels');
    if (width === 1440) {
      await position(page, 0);
      await waitAt(page, 0);
      await page.locator('.expedition-scroll').focus();
      await page.keyboard.press('Enter');
      await waitAt(page, 1);
      await page.locator('.expedition-return').focus();
      await page.keyboard.press('Enter');
      await waitAt(page, 0);
      await context.route('https://tiles.openfreemap.org/styles/liberty', route => route.fulfill({
        json: { version: 8, sources: {}, layers: [] },
      }));
      await position(page, .25);
      await waitAt(page, .25);
      const atlas = page.locator('.expedition-nav .expedition-atlas');
      await atlas.click();
      await page.locator('.atlas-heading').waitFor();
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.activeElement === document.querySelector('.expedition-nav .expedition-atlas'));
      await waitAt(page, .25);
    }
    assert.deepEqual(errors, []);
    await context.close();
    console.log(lang, width, 'composition, live WebGL, scroll, stop and reverse passed');
  }

  for (const mode of ['reduced motion', 'WebGL unavailable', 'JavaScript disabled']) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: mode === 'reduced motion' ? 'reduce' : 'no-preference',
      javaScriptEnabled: mode !== 'JavaScript disabled',
    });
    if (mode === 'WebGL unavailable') await context.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === 'webgl2' ? null : original.call(this, type, ...args);
      };
    });
    const page = await context.newPage();
    const assets = [];
    page.on('request', request => assets.push(request.url()));
    await page.goto(origin + '/');
    await page.locator('.expedition-poster--chart img').evaluate(image => image.decode());
    await page.locator('.expedition-scroll').click();
    await page.locator('.expedition-static h2').waitFor();
    await page.locator('.expedition-poster--relief img').evaluate(image => image.decode());
    assert.equal(await page.locator('.expedition[data-render=live]').count(), 0);
    assert.ok(!assets.some(asset => /elevation\.png|sentinel\.webp/.test(asset)), 'Still modes skip GPU assets');
    if (mode === 'reduced motion') await screenshot(page, 'ar-390-reduced-motion.png');
    await context.close();
    console.log(mode, 'static imagery and native navigation passed');
  }
} finally {
  await browser.close();
}
