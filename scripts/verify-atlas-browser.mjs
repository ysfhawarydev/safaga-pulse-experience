// Build first. Default uses empty basemap and DEM fixtures. ATLAS_LIVE=1 makes
// real OpenFreeMap and terrain requests. ATLAS_EVIDENCE saves actual screenshots.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const port = process.env.ATLAS_LIVE ? '4290' : '4289', base = 'http://127.0.0.1:' + port;
const live = Boolean(process.env.ATLAS_LIVE);
const evidence = process.env.ATLAS_EVIDENCE;
if (evidence) mkdirSync(evidence, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', port, '--strictPort'],
  { stdio: ['ignore', 'pipe', 'inherit'] });
const style = { version: 8, sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#dfd4bd' } }] };
let browser;
try {
  await new Promise((resolve, reject) => {
    server.stdout.on('data', chunk => { if (String(chunk).includes(base)) resolve(); });
    server.on('exit', code => reject(Error('Preview exited ' + code)));
  });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/google-chrome-stable',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  const viewports = [[1440, 900], [820, 1180], [390, 844], [320, 700]]
    .filter(([width]) => !process.env.ATLAS_WIDTH || width === Number(process.env.ATLAS_WIDTH));
  for (const [width, height] of viewports) for (const lang of ['en', 'ar']) {
    const ar = lang === 'ar', l = (en, arabic) => ar ? arabic : en;
    const reduce = !live && ((ar && width >= 820) || (!ar && width < 820));
    const lowPower = !live && width === 320 && ar;
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: reduce ? 'reduce' : 'no-preference' });
    await context.addInitScript(limited => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: limited ? 2 : 12 });
      Object.defineProperty(navigator, 'deviceMemory', { value: limited ? 2 : 8 });
      document.addEventListener('click', event => {
        if (event.target.closest('.film-map-link')) window.atlasClickAt = performance.now();
      }, { capture: true });
    }, lowPower);
    if (!live) {
      await context.route('https://tiles.openfreemap.org/**', route => width === 320 && ar
        ? route.fulfill({ status: 503 }) : route.fulfill({ json: style }));
      await context.route('https://s3.amazonaws.com/elevation-tiles-prod/**', route => route.fulfill({ status: 503 }));
    }
    const page = await context.newPage();
    const errors = [], requests = [], responses = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => requests.push(request.url()));
    page.on('response', response => responses.push([response.status(), response.url()]));
    const button = name => page.getByRole('button', { name, exact: true });
    const save = async name => {
      if (evidence) await page.screenshot({ path: `${evidence}/${live ? 'live' : 'fixture'}-${lang}-${width}-${name}.png` });
    };
    await page.goto(base + (ar ? '/' : '/en/') + '#atlas');
    await page.locator('.film-map-link').scrollIntoViewIfNeeded();
    assert.ok(!requests.some(url => /maplibre|ExplorerRoutes|safaga.json|terrarium|photos\/atlas/.test(url)));
    const scroll = await page.evaluate(() => scrollY);
    const cta = page.locator('.film-map-link');
    await cta.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('#film-tool').dataset.atlas === 'open');
    if (reduce) assert.equal(await page.locator('#film-tool').evaluate(node => getComputedStyle(node).animationName), 'none');
    else if (width === 1440 && evidence) {
      // Seek the actual CSS reveal to reproducible stages, leaving the app's
      // internal tile timing and camera untouched.
      for (const time of [135, 420]) {
        if (time === 420) {
          await page.locator('.atlas-canvas-region[data-ready=true]').waitFor();
          await page.waitForTimeout(240);
        }
        await page.locator('#film-tool').evaluate((node, at) => {
          const animation = node.getAnimations().find(a => a.animationName === 'atlas-enter');
          if (animation) { animation.pause(); animation.currentTime = at; }
        }, time);
        await save('entrance-' + time);
      }
      await page.locator('#film-tool').evaluate(node => node.getAnimations().forEach(a => a.play()));
    }
    await page.locator('.atlas-canvas-region[data-ready=true]').waitFor();
    const clickMs = Math.round(await page.evaluate(() => performance.getEntriesByName('safaga-atlas-interactive')[0].startTime - window.atlasClickAt));
    assert.equal(await page.locator('.atlas-canvas-region').getAttribute('data-motion'), String(!reduce && !lowPower));
    const canvas = page.locator('.maplibregl-canvas');
    const rect = await canvas.boundingBox();
    assert.equal(Math.round(rect.width), width);
    assert.equal(Math.round(rect.height), height);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.ok(!requests.some(url => /safaga.json|terrarium/.test(url)));
    await page.locator('.atlas-cluster').first().waitFor({ state: 'attached' });
    if (lowPower) assert.ok(await page.locator('.atlas-pin-host').count() <= 12);
    if (live && !responses.some(([status, url]) => status === 200 && /backup_planet\/.+pbf/.test(url))) {
      await page.waitForResponse(response => response.ok() && /backup_planet\/.+pbf/.test(response.url()));
    }
    await page.waitForTimeout(reduce ? 200 : 920);
    await save('workspace');
    if (!live && width === 320 && ar) {
      await page.getByText('بعض بيانات الخريطة غير متاحة.', { exact: false }).waitFor();
      await page.getByRole('link', { name: 'Preview GeoJSON / ODbL', exact: true }).waitFor({ state: 'attached' });
    }
    if (width === 1440) {
      const centralCluster = page.locator('.atlas-cluster').first();
      await centralCluster.press('Enter');
      const memberList = page.locator('.atlas-cluster-list');
      await memberList.waitFor();
      assert.ok(await memberList.locator('li button').count() > 1);
      await save('cluster-members');
      await button(l('Close cluster', 'إغلاق المجموعة')).click();
    }

    const legend = button(l('Legend', 'المفتاح'));
    await legend.click();
    const legendPanel = page.locator('#atlas-legend');
    const hotels = legendPanel.getByRole('button', { name: new RegExp(l('Hotels', 'فنادق')) });
    assert.equal(await hotels.getAttribute('aria-pressed'), 'true');
    const hospital = legendPanel.getByRole('button', { name: new RegExp(l('Hospitals', 'مستشفيات')) });
    assert.equal(await hospital.isEnabled(), true);
    assert.match(await hospital.innerText(), /3\s*\/\s*3/);
    await hospital.click();
    assert.equal(await hospital.getAttribute('aria-pressed'), 'false');
    await hospital.click();
    await hotels.click();
    assert.equal(await hotels.getAttribute('aria-pressed'), 'false');
    await save('legend');
    await hotels.click();
    await legend.click();

    await button(l('Place directory', 'دليل الأماكن')).click();
    const search = page.getByRole('textbox', { name: l('Search places', 'بحث عن مكان') });
    await search.fill('Menaville');
    await page.locator('.atlas-place-item').filter({ hasText: 'Menaville Resort' }).click();
    const photo = page.locator('.atlas-pin-photo button[aria-pressed=true] img');
    await photo.waitFor();
    assert.ok(await photo.evaluate(async img => { await img.decode(); return img.naturalWidth > 0; }));
    await page.getByRole('heading', { name: 'Menaville Resort' }).waitFor();
    assert.equal(await page.locator('#atlas-sheet-content').evaluate(el => el.scrollTop), 0);
    await page.waitForTimeout(reduce ? 150 : 650);
    await save('place-detail');
    await button(l('Close place details', 'إغلاق تفاصيل المكان')).click();
    await search.fill('Resort');
    await page.locator('.atlas-pin-photo button[aria-pressed=false] img').first().waitFor();
    assert.ok(await page.locator('.atlas-pin-photo button[aria-pressed=false] img').first().evaluate(async img => {
      await img.decode();
      return img.naturalWidth > 0;
    }));
    if (width <= 900) await button(l('Collapse panel', 'طي اللوحة')).click();
    if (width === 1440) {
      for (const name of ['Menaville Resort', 'Lotus Bay Resort']) {
        const unselectedPin = page.locator('.atlas-pin-photo button[aria-pressed=false]').filter({ visible: true })
          .and(page.getByRole('button', { name: new RegExp(`^${name},`) }));
        await unselectedPin.locator('img').waitFor();
        assert.ok(await unselectedPin.locator('img').evaluate(async img => { await img.decode(); return img.complete; }));
      }
    }
    await save('photographic-pins');
    if (width === 1440) {
      // The corrected Palm Royale pin is several kilometres outside the Menaville view.
      await search.fill('Palm Royale');
      await page.locator('.atlas-place-item').filter({ hasText: 'Palm Royale Resort' }).first().click();
      const palm = page.locator('.atlas-pin-photo button[aria-pressed=true] img');
      await palm.waitFor();
      assert.match(await palm.evaluate(async img => { await img.decode(); return img.currentSrc; }), /palm-royale-/);
      await button(l('Close place details', 'إغلاق تفاصيل المكان')).click();
      await search.fill('Resort');
    }

    if (width === 1440 || width === 390) {
      await button(l('Relief', 'التضاريس')).click();
      await page.waitForFunction(() => performance.getEntriesByType('resource').some(r => r.name.includes('/terrarium/')));
      if (live) {
        await page.waitForTimeout(1300);
        await save('relief');
        assert.ok(responses.some(([status, url]) => status === 200 && url.includes('/terrarium/')));
        assert.ok(responses.some(([status, url]) => status === 200 && /backup_planet\/.+pbf/.test(url)));
        assert.ok(responses.some(([status, url]) => status === 200 && url.includes('/fonts/')));
        assert.ok(!responses.some(([status, url]) => status >= 400 && url.includes('/fonts/')));
        await page.locator('.maplibregl-ctrl-attrib').getByText('OpenFreeMap', { exact: true }).waitFor({ state: 'attached' });
        console.log(lang, width, Object.fromEntries(['tiles', 'glyphs', 'elevation'].map((label, i) =>
          [label, responses.filter(([status, url]) => status === 200 &&
            [/backup_planet\/.+pbf/, /\/fonts\//, /\/terrarium\//][i].test(url)).length])));
      } else {
        await page.getByText(l('Elevation unavailable. Tilt and buildings are still available.', 'الارتفاعات غير متاحة. لا يزال عرض الميل والمباني متاحًا.'), { exact: true }).waitFor();
      }
    }
    if (!live && !ar && width === 1440 && await page.evaluate(() => document.fullscreenEnabled)) {
      const full = button('Native fullscreen');
      await full.click();
      await page.waitForFunction(() => document.fullscreenElement?.id === 'film-tool');
      await full.click();
      await page.waitForFunction(() => !document.fullscreenElement);
    }
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement === document.querySelector('.film-map-link'));
    await canvas.waitFor({ state: 'detached' });
    assert.ok(Math.abs(await page.evaluate(() => scrollY) - scroll) <= 2);
    await page.keyboard.press('Enter');
    await page.locator('.atlas-canvas-region[data-ready=true]').waitFor();
    await button(l('Place directory', 'دليل الأماكن')).click();
    assert.equal(await search.inputValue(), 'Resort');
    if (!live && width === 820) {
      await button(l('Search around an origin', 'البحث حول نقطة بداية')).click();
      const nearby = page.locator('.nearby-panel');
      await nearby.getByLabel(l('Latitude', 'خط العرض')).fill('no');
      await nearby.getByLabel(l('Longitude', 'خط الطول')).fill('33.936');
      await button(l('Use coordinates', 'استخدم الإحداثيات')).click();
      await nearby.getByRole('alert').waitFor();
      await nearby.getByLabel(l('Latitude', 'خط العرض')).fill('26.792');
      await button(l('Use coordinates', 'استخدم الإحداثيات')).click();
      await nearby.getByRole('combobox', { name: l('Category', 'التصنيف'), exact: true }).selectOption('hotel');
      assert.equal(await nearby.getByRole('combobox', { name: l('Geographic radius', 'نصف القطر الجغرافي') }).inputValue(), '1000');
      await button(l('Replace origin', 'تغيير نقطة البداية')).click();
      await button(l('Pick on map', 'اختر من الخريطة')).click();
      await save('mobile-pick-origin');
      await page.mouse.click(width * .54, height * .28);
      await nearby.getByRole('combobox', { name: l('Category', 'التصنيف'), exact: true }).waitFor();
      await button(l('Replace origin', 'تغيير نقطة البداية')).click();
      await context.grantPermissions(['geolocation']);
      await context.setGeolocation({ latitude: 26.792, longitude: 33.936 });
      await button(l('Use my location', 'استخدم موقعي')).click();
      await nearby.getByRole('combobox', { name: l('Category', 'التصنيف'), exact: true }).waitFor();
    }
    assert.deepEqual(errors, []);
    console.log(lang, width, reduce ? 'reduced' : 'default', live ? 'live' : 'fixture', 'click-to-map readiness', clickMs, 'ms');
    await context.close();
  }

  const staticContext = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 700 } });
  for (const lang of ['en', 'ar']) {
    const page = await staticContext.newPage();
    await page.goto(base + (lang === 'en' ? '/en/' : '/') + '#atlas');
    assert.equal(await page.locator('#film h1').count(), 1);
    assert.equal(await page.locator('#film section').count(), 3);
    assert.equal(await page.locator('#film-tool').isVisible(), false);
    await page.close();
  }
  await staticContext.close();
} finally {
  await browser?.close();
  server.kill();
}
