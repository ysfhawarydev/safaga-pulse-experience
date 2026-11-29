// Serve the production build with Vite preview on port 4361, including its headers.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';

const engine = process.env.BROWSER ?? 'chromium';
const playwright = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const browser = await playwright[engine].launch(engine === 'chromium' ? {
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/google-chrome-stable',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
} : {});
const origin = process.env.RELEASE_PREVIEW ?? 'http://127.0.0.1:4361';
const evidence = process.env.ATLAS_EVIDENCE;
const axe = process.env.AXE_PATH && readFileSync(process.env.AXE_PATH, 'utf8');
if (evidence) mkdirSync(evidence, { recursive: true });

try {
  const downloads = await browser.newContext({ acceptDownloads: true, javaScriptEnabled: false });
  const dataPage = await downloads.newPage();
  await dataPage.goto(origin + '/data-licenses.html');
  const graph = dataPage.getByRole('link', { name: /Regional routing database/ });
  const [download] = await Promise.all([dataPage.waitForEvent('download'), graph.click()]);
  assert.equal(download.suggestedFilename(), 'safaga-road-network.json.gz');
  assert.deepEqual(readFileSync(await download.path()), readFileSync('src/gis/roads/safaga.json.gz'));
  await downloads.close();
  const sizes = (engine === 'chromium' ? [[1440, 900], [820, 1180], [390, 844], [320, 700]] : [[390, 844]])
    .filter(([width]) => !process.env.ATLAS_WIDTH || width === Number(process.env.ATLAS_WIDTH));
  for (const [width, height] of sizes) for (const lang of ['en', 'ar']) {
    const reducedMotion = width === 320 || width === 820 ? 'reduce' : 'no-preference';
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion });
    await context.route('https://tiles.openfreemap.org/styles/liberty', route => route.fulfill({
      json: { version: 8, sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#dfd4bd' } }] },
    }));
    await context.addInitScript(() => {
      window.policyViolations = [];
      window.addEventListener('securitypolicyviolation', event => {
        window.policyViolations.push([event.violatedDirective, event.blockedURI]);
      });
    });
    const page = await context.newPage();
    const locale = lang === 'ar' ? '/' : '/en/';
    const l = (en, ar) => lang === 'ar' ? ar : en;
    const button = name => page.getByRole('button', { name, exact: true });
    const save = async scene => {
      if (evidence) await page.screenshot({ path: `${evidence}/${lang}-${width}-${scene}.png` });
    };
    const violations = [];
    async function scan(state) {
      if (!axe) return;
      await page.evaluate(source => window.eval(source), axe);
      const findings = await page.evaluate(async () => (await window.axe.run({
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      })).violations.map(finding => [finding.id, finding.nodes.map(node => [node.target, node.failureSummary])]));
      if (findings.length) violations.push([state, findings]);
    }
    const response = await page.goto(origin + locale);
    for (const header of ['content-security-policy', 'referrer-policy', 'permissions-policy', 'x-content-type-options', 'x-frame-options'])
      assert.ok(response.headers()[header], header);
    assert.equal(await page.locator('html').getAttribute('lang'), lang);
    assert.equal(await page.locator('html').getAttribute('dir'), l('ltr', 'rtl'));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await page.evaluate(() => document.fonts.ready);
    await page.locator('.film-hero h1').waitFor();
    await page.waitForTimeout(reducedMotion === 'reduce' ? 0 : 770);
    if (width === 1440 || width === 390) {
      await save('horizon');
      for (const scene of ['reef', 'shore', 'atlas']) {
        await page.locator('#' + scene).evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
        if (scene !== 'atlas') await page.waitForFunction(id => {
          const image = document.querySelector(`#${id} img`);
          return image?.complete && image.naturalWidth > 0;
        }, scene);
        await save(scene);
      }
    }
    await scan('landing');
    await page.evaluate(() => { location.hash = '/discover'; });
    await page.waitForFunction(() => location.hash === '#atlas');
    const cta = page.locator('.film-map-link');
    await cta.focus();
    await page.keyboard.press('Enter');
    await page.locator('.atlas-heading').waitFor();
    assert.ok(await page.locator('#film').evaluate(el => el.inert));
    const webgl = await page.locator('.atlas-canvas-region[data-ready=true]').waitFor({ timeout: 10000 })
      .then(() => true, () => false);
    if (engine === 'chromium') assert.ok(webgl, 'WebGL canvas is present in Chromium');
    if (!webgl) await page.getByText(/WebGL unavailable|WebGL غير متاح/).waitFor();
    if (reducedMotion === 'reduce') assert.equal(await page.locator('#film-tool').evaluate(el => getComputedStyle(el).animationName), 'none');
    const legend = button(l('Legend', 'المفتاح'));
    await legend.click();
    await page.locator('#atlas-legend button:enabled').first().focus();
    await page.keyboard.press('Escape');
    assert.equal(await legend.getAttribute('aria-expanded'), 'false');
    assert.ok(await legend.evaluate(el => el === document.activeElement));
    await button(l('Place directory', 'دليل الأماكن')).click();
    await page.locator('.atlas-place-item').filter({ hasText: /Safaga Central Hospital|مستشفى سفاجا المركزي/ }).click();
    await page.locator('.atlas-detail .atlas-medical-note').waitFor();
    assert.equal(await page.locator('.atlas-detail-actions a[href*="maps/dir"]').count(), 0);
    if (engine === 'chromium' && width <= 900) {
      const obstruction = await page.evaluate(() => {
        const sheet = document.querySelector('.atlas-sheet').getBoundingClientRect();
        return [...document.querySelectorAll('.maplibregl-ctrl-attrib, .maplibregl-ctrl-scale, .maplibregl-ctrl-group button, .atlas-map-actions')].filter(element => {
          const control = element.getBoundingClientRect();
          return Math.min(control.right, sheet.right) > Math.max(control.left, sheet.left) &&
            Math.min(control.bottom, sheet.bottom) > Math.max(control.top, sheet.top);
        }).map(element => element.className);
      });
      assert.deepEqual(obstruction, []);
    }
    await scan('facility');
    await button(l('Start here', 'ابدأ من هنا')).click();
    await page.locator('.nearby-panel').getByRole('combobox', { name: l('Category', 'التصنيف'), exact: true }).selectOption('hotel');
    assert.equal(await page.getByLabel(l('Geographic radius', 'نصف القطر الجغرافي')).inputValue(), '1000');
    await button(l('Replace origin', 'تغيير نقطة البداية')).click();
    await button(l('Use coordinates', 'استخدم الإحداثيات')).click();
    assert.equal(await page.getByLabel(l('Latitude', 'خط العرض')).getAttribute('aria-invalid'), 'true');
    await scan('origin validation');
    if (width === 320) {
      const panel = page.locator('#atlas-sheet-content');
      const input = page.getByLabel(l('Latitude', 'خط العرض'));
      const initialTextSize = await input.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      assert.ok(await input.evaluate(el => parseFloat(getComputedStyle(el).fontSize)) >= initialTextSize * 2);
      assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth));
      await page.evaluate(() => { document.documentElement.style.removeProperty('font-size'); });
    }
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement === document.querySelector('.film-map-link'));
    await page.locator('.maplibregl-canvas').waitFor({ state: 'detached' });
    assert.deepEqual(await page.evaluate(() => window.policyViolations), []);
    if (violations.length) console.log(JSON.stringify(violations));
    console.log(engine, lang, width, reducedMotion, webgl ? 'WebGL' : 'HTML fallback', 'axe findings', violations.length);
    assert.deepEqual(violations, []);
    await context.close();
  }
} finally {
  await browser.close();
}
