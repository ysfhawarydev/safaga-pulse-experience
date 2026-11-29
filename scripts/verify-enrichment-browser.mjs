// Run after production build. Basemap is a fixture. Photos and route graph are bundled assets.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const port = '4291', base = 'http://127.0.0.1:' + port;
const evidence = process.env.ATLAS_EVIDENCE;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', port, '--strictPort'],
  { stdio: ['ignore', 'pipe', 'inherit'] });
let browser;
try {
  await new Promise((resolve, reject) => {
    server.stdout.on('data', chunk => { if (String(chunk).includes(base)) resolve(); });
    server.on('exit', code => reject(Error('Preview exited ' + code)));
  });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/google-chrome-stable',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  if (evidence) mkdirSync(evidence, { recursive: true });
  for (const lang of ['en', 'ar']) {
    const ar = lang === 'ar', l = (en, arabic) => ar ? arabic : en;
    const context = await browser.newContext({ reducedMotion: 'reduce',
      viewport: ar ? { width: 390, height: 844 } : { width: 1440, height: 900 } });
    if (!process.env.ATLAS_LIVE) await context.route('https://tiles.openfreemap.org/**', route => route.fulfill({
      json: { version: 8, sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#dfd4bd' } }] },
    }));
    const page = await context.newPage();
    const errors = [], requests = [];
    const liveTiles = process.env.ATLAS_LIVE ? page.waitForResponse(response =>
      response.ok() && /tiles.openfreemap.org\/backup_planet\/.+pbf/.test(response.url())) : null;
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => requests.push(request.url()));
    const capture = name => evidence && page.screenshot({ path: `${evidence}/${lang}-${name}.png` });
    const button = name => page.getByRole('button', { name, exact: true });
    const search = page.getByRole('textbox', { name: l('Search places', 'بحث عن مكان') });
    const hospital = l('Safaga Central Hospital', 'مستشفى سفاجا المركزي');
    const ferry = l('Safaga Ferry Terminal', 'محطة عبّارات سفاجا');
    await page.goto(base + (ar ? '/' : '/en/') + '#atlas');
    await page.locator('.film-map-link').scrollIntoViewIfNeeded();
    assert.ok(!requests.some(url => /ExplorerRoutes|maplibre|safaga-facilities|photos\/atlas|safaga\.json/.test(url)));
    await page.locator('.film-map-link').click();
    await page.locator('.atlas-canvas-region[data-ready=true]').waitFor();
    assert.ok(await button(l('Satellite', 'أقمار صناعية')).isDisabled());
    await liveTiles;

    await button(l('Place directory', 'دليل الأماكن')).click();
    const photo = page.locator('.atlas-pin-photo button[aria-pressed=true] img');
    const close = button(l('Close place details', 'إغلاق تفاصيل المكان'));
    for (const [query, marker] of [
      ['Amwaj Beach Club', 'amwaj'], ['TUI MAGIC LIFE Kalawy', 'kalawy'],
      ['Sentido Caribbean World', 'caribbean-world'], ['ORCA Dive Club Soma Bay jetty', 'soma-jetty'],
      [l('Soma Bay Marina', 'مارينا سوما باي'), 'soma-marina'], [ferry, 'safaga-port'],
    ]) {
      await search.fill(query);
      await page.locator('.atlas-place-item').first().click();
      await photo.waitFor();
      const src = await photo.evaluate(async img => { await img.decode(); return img.currentSrc; });
      assert.match(src, new RegExp(`${marker}-(128|256)\\.webp$`));
      if (marker !== 'safaga-port') await close.click();
    }
    await page.getByRole('heading', { name: ferry, exact: true }).waitFor();
    const details = page.locator('.atlas-detail');
    await details.locator('img').evaluate(img => img.decode());
    assert.equal(await details.getByRole('link', { name: 'CC BY-SA 3.0' }).count(), 1);
    // A selected pin can mount before the destination's vector tiles have painted.
    if (evidence && liveTiles) await page.waitForTimeout(1000);
    if (ar) {
      await button('طي اللوحة').click();
      await capture('ferry-photo-pin');
      await button('توسيع اللوحة').click();
    } else await capture('ferry-photo-pin');
    await button(l('Place profile', 'صفحة المكان')).click();
    await page.getByRole('heading', { level: 1, name: ferry }).waitFor();
    const gallery = page.locator('.verified-gallery img');
    await gallery.scrollIntoViewIfNeeded();
    await gallery.evaluate(img => img.decode());
    assert.match(await gallery.getAttribute('src'), /safaga-port-256\.webp$/);

    // Reopen the atlas in a fresh document. Hash-only navigation preserves selection.
    await page.goto('about:blank');
    await page.goto(base + (ar ? '/' : '/en/') + '#atlas');
    await page.locator('.film-map-link').click();
    await page.locator('.atlas-canvas-region[data-ready=true]').waitFor();
    await button(l('Place directory', 'دليل الأماكن')).click();
    await search.fill(hospital);
    await page.locator('.atlas-place-item').filter({ hasText: hospital }).click();
    await page.getByRole('heading', { name: hospital, exact: true }).waitFor();
    assert.equal(await page.locator('.atlas-detail-photo').count(), 0);
    await details.getByText('+20 65 3251549', { exact: true }).waitFor();
    await capture('hospital-details');
    await button(l('Start here', 'ابدأ من هنا')).click();
    const panel = page.locator('.nearby-panel');
    const category = panel.getByRole('combobox', { name: l('Category', 'التصنيف'), exact: true });
    await category.selectOption('all');
    await panel.getByRole('combobox', { name: l('Geographic radius', 'نصف القطر الجغرافي') }).selectOption('5000');
    const ranking = panel.getByRole('combobox', { name: l('Rank by', 'ترتيب حسب') });
    await ranking.selectOption('driving-duration');
    await panel.locator('.road-summary').getByText(l('Reachable', 'يمكن الوصول إليه'), { exact: false }).waitFor();
    await capture('all-category-routing');
    await category.selectOption('clinic');
    assert.equal(await panel.getByRole('button', { name: /DECO World Safaga|ديكو وورلد سفاجا/ }).count(), 1);
    await category.selectOption('hospital');
    await panel.getByText(l('No matching places.', 'لا توجد أماكن مطابقة.'), { exact: true }).waitFor();
    assert.ok(!requests.some(url => url.includes('api.maptiler.com')));
    assert.deepEqual(errors, []);
    console.log(lang, 'local photographic marker and gallery, hospital fallback, clinic filter, general routing and missing-key behavior passed');
    await context.close();
  }
} finally {
  await browser?.close();
  server.kill();
}
