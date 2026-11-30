/** Run against npm run preview, or set PREVIEW_FILES=dist to use browser response fixtures. */
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
const engines = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const browserName = process.env.EXPEDITION_BROWSER || 'chromium';
const browser = await engines[browserName].launch(browserName === 'chromium' ? {
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/google-chrome-stable',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
} : {});
const files = process.env.PREVIEW_FILES && resolve(process.env.PREVIEW_FILES);
const origin = files ? 'http://safaga-preview.test' : process.env.RELEASE_PREVIEW || 'http://127.0.0.1:4376';
const evidence = process.env.EXPEDITION_EVIDENCE;
const axeSource = process.env.AXE_PATH && readFileSync(process.env.AXE_PATH, 'utf8');
const viewports = [[1920,1080],[1440,900],[1024,768],[768,1024],[390,844],[320,700]]
  .filter(([width]) => !process.env.EXPEDITION_WIDTH || width === +process.env.EXPEDITION_WIDTH);
const mime = { '.js':'text/javascript','.mjs':'text/javascript','.bin':'application/octet-stream','.woff2':'font/woff2' };
if (evidence) mkdirSync(evidence,{recursive:true});

async function createPage(options) {
  const context = await browser.newContext(options);
  if (files) await context.route(origin + '/**', route => {
    const path = new URL(route.request().url()).pathname;
    const fullPath = resolve(files,'.' + path + (path.endsWith('/') ? 'index.html' : ''));
    if (!fullPath.startsWith(files + sep) || !existsSync(fullPath)) return route.fulfill({ status:404,body:'Not found' });
    return route.fulfill({ path:fullPath, contentType:mime[extname(fullPath)] });
  });
  await context.route('https://tiles.openfreemap.org/**', route => route.fulfill({json:{
    version:8,sources:{},layers:[{ id:'background',type:'background',paint:{ 'background-color':'#e5d9bc' } }],
  }}));
  await context.route('https://s3.amazonaws.com/elevation-tiles-prod/**',route => route.fulfill({status:503}));
  return { context, page:await context.newPage() };
}

const chapterIds = ['surface','shore','reef','activities','stays','intelligence','atlas','ending'];
const chapterPhases = [0, 1, 2, 4, 5, 6, 7, 8];
const handoffs = [
  [.14,.48,.86], [1.47,1.75,2.03], [2.39,2.68,2.98], [3.42,3.73,4.03],
  [4.65,4.94,5.18], [5.61,5.91,6.22], [6.73,7.0,7.26], [7.36,7.66,7.94],
];
const stageSelector = '[data-expedition-stage]';

async function phaseScroll(page, phase) {
  await page.waitForFunction(({stageSelector,chapterIds,chapterPhases,phase}) => {
    const stage = document.querySelector(stageSelector);
    if (stage.dataset.settled === 'true' && Math.abs(Number(stage.dataset.phase) - phase) < .0016) return true;
    const header = document.querySelector('.lc-masthead').offsetHeight;
    const max = document.documentElement.scrollHeight-innerHeight;
    const anchors = chapterIds.map((id,i) => i === 0 ? 0 : i === chapterIds.length - 1 ? max : Math.min(max,
      document.getElementById(id).getBoundingClientRect().top + scrollY - header));
    const next = chapterPhases.findIndex(value => value > phase);
    const i = next === -1 ? chapterPhases.length - 2 : next - 1;
    const fraction = (phase - chapterPhases[i]) / (chapterPhases[i + 1] - chapterPhases[i]);
    const top = Math.round(anchors[i] + (anchors[i + 1] - anchors[i]) * fraction);
    if (Math.abs(top - scrollY) >= 1) scrollTo({top,behavior:'instant'});
    return false;
  }, {stageSelector,chapterIds,chapterPhases,phase});
}

async function sample(page) {
  return page.locator(stageSelector).evaluate(node => ({
    frame: node.dataset.frame,
    anchor: ['--datum-x','--datum-y'].map(property => node.style.getPropertyValue(property)),
    bitmap: node.querySelector('canvas').toDataURL(),
    scrollY,
  }));
}

async function keepPosition(page, control, action) {
  await control.scrollIntoViewIfNeeded();
  const before = await page.evaluate(()=>scrollY);
  const paints = Number(await page.locator(stageSelector).getAttribute('data-paints'));
  await action();
  await page.waitForFunction(({stageSelector,paints}) => Number(document.querySelector(stageSelector).dataset.paints) > paints,
    {stageSelector,paints});
  const after = await page.evaluate(()=>scrollY);
  assert.ok(Math.abs(after - before) <= 1, `Selection does not move the reader (${before} → ${after})`);
}

async function continuity(page, save, full) {
  // Mount interactive content before validating the same geometry for both passes.
  await phaseScroll(page,6.31);
  await page.locator('[data-lab-radius]').waitFor();
  await settle(page);
  await phaseScroll(page,8);
  await phaseScroll(page,0);
  const viewport = await page.locator(stageSelector).boundingBox();
  assert.equal(viewport.y, 0);
  const handle = await page.locator(stageSelector).elementHandle();
  const points = full ? handoffs.flat() : handoffs.map(group => group[1]);
  const forward = new Map();
  for (const phase of points) {
    await phaseScroll(page,phase);
    forward.set(phase, await sample(page));
    await save(`down-${phase}`);
  }
  await phaseScroll(page,8);
  for (const phase of [...points].reverse()) {
    await phaseScroll(page,phase);
    const original = forward.get(phase);
    const current = await sample(page);
    assert.equal(current.frame,original.frame,`Camera and selection at ${phase}`);
    assert.deepEqual(current.anchor,original.anchor,`Registration at ${phase}`);
    assert.equal(current.scrollY,original.scrollY);
    assert.ok(current.bitmap === original.bitmap,`Canvas pixels at ${phase}`);
    await save(`up-${phase}`);
  }
  assert.ok(await handle.evaluate(node=>node.isConnected && node.querySelector('canvas').isConnected));
  assert.equal(await page.locator(stageSelector).count(),1);
  assert.equal((await page.locator(stageSelector).boundingBox()).y,0);
  await phaseScroll(page,8);
  await phaseScroll(page,0);
  return points.length;
}

async function scan(page) {
  if (!axeSource) return;
  const findings = await page.evaluate(async source => {
    window.eval(source);
    const { violations } = await window.axe.run('#film', {
      runOnly: { type:'tag', values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] },
    });
    return violations.map(({id,nodes})=>({id,targets:nodes.map(node=>node.target)}));
  },axeSource);
  assert.deepEqual(findings,[]);
}

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

try {
  for (const [width,height] of viewports) for (const lang of ['en','ar']) {
    const mobile = width <= 390;
    const {context,page} = await createPage({ viewport:{width,height},hasTouch:mobile,
      ...(browserName === 'chromium' && mobile ? {isMobile:true} : {}) });
    const reviews = evidence && (width === 1440 || width === 390);
    const en = lang === 'en';
    const save = async name => {
      if (!reviews) return;
      await settle(page);
      await page.screenshot({path:join(evidence,`${lang}-${width}-${name}.png`),animations:'disabled'});
    };
    const errors = [], requests = [], broken = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => requests.push(request.url()));
    page.on('response', response => {
      if (response.status() >= 400 && response.url().startsWith(origin)) broken.push(response.url());
    });
    await page.goto(origin + (en ? '/en/' : '/'));
    const stage = page.locator(stageSelector);
    await stage.waitFor({state:'visible'});
    await settle(page);
    const header = page.locator('.lc-masthead');
    assert.equal(await page.locator('html').getAttribute('dir'), en ? 'ltr' : 'rtl');
    assert.ok((await header.locator('.lc-atlas-link').boundingBox()).height >= 44);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    assert.ok(!requests.some(url=>/ExplorerRoutes|maplibre|safaga\.json-/.test(url)),
      'Atlas code and the road graph start deferred');
    await save('opening');

    await header.locator('summary').focus();
    await page.keyboard.press('Enter');
    assert.equal(await header.locator('nav a').count(),chapterIds.length - 1);
    await header.locator('nav a[href="#shore"]').focus();
    await page.keyboard.press('Enter');
    await page.waitForURL(/#shore$/);
    await stage.waitFor();
    assert.equal(await header.locator('nav a').first().isVisible(),false);
    await phaseScroll(page,1.16);
    await page.mouse.move(width*.8,height*.27);
    const beforeWheel = Number(await stage.getAttribute('data-phase'));
    await page.mouse.wheel(0,117);
    await page.waitForFunction(({stageSelector,beforeWheel}) => Number(document.querySelector(stageSelector).dataset.phase) > beforeWheel + .03,
      {stageSelector,beforeWheel});
    const held = await stage.getAttribute('data-phase');
    await page.waitForTimeout(160);
    assert.equal(await stage.getAttribute('data-phase'),held,'Timeline stops when the scroll stops');
    await page.mouse.wheel(0,-117);
    await page.waitForFunction(({stageSelector,beforeWheel}) => Math.abs(Number(document.querySelector(stageSelector).dataset.phase) - beforeWheel) < .005,
      {stageSelector,beforeWheel});
    const chartToggle = page.locator('[data-terrain-jump="0"]');
    await keepPosition(page,chartToggle,()=>chartToggle.click());
    assert.equal(await chartToggle.getAttribute('aria-pressed'),'true');

    await phaseScroll(page,2.12);
    const hotspots = page.locator('.lc-reef-options button');
    await keepPosition(page,hotspots.nth(1),async () => {
      if (!mobile) { await hotspots.nth(1).click(); return; }
      const box = await hotspots.nth(1).boundingBox();
      await page.touchscreen.tap(box.x + box.width/2,box.y + box.height/2);
    });
    await page.waitForFunction(()=>document.querySelectorAll('.lc-reef-options button')[1].ariaPressed === 'true');
    assert.match(await page.locator('.lc-reef-result a').getAttribute('href'), /activity-004$/);

    await phaseScroll(page,4.23);
    const gallery = page.locator('.lc-gallery-stage');
    const original = await gallery.getAttribute('data-activity');
    await gallery.focus();
    await page.keyboard.press(en ? 'ArrowRight' : 'ArrowLeft');
    assert.notEqual(await gallery.getAttribute('data-activity'),original);
    await page.keyboard.press(en ? 'ArrowLeft' : 'ArrowRight');
    assert.equal(await gallery.getAttribute('data-activity'),original);
    const box = await gallery.boundingBox();
    const bx = box.x + box.width*.5, by = box.y + box.height*.5;
    await page.mouse.move(bx,by);
    await page.mouse.down();
    await page.mouse.move(bx + (en ? -77 : 77),by,{steps:8});
    await page.mouse.up();
    assert.notEqual(await gallery.getAttribute('data-activity'),original);
    await page.locator('.lc-gallery-controls button').first().click();
    assert.equal(await gallery.getAttribute('data-activity'),original);
    await gallery.evaluate(el=>el.blur());
    await phaseScroll(page,4.26);
    await save('05-activities');

    await phaseScroll(page,5.26);
    const stay = page.locator('.lc-stays-directory button').nth(2);
    await keepPosition(page,stay,()=>stay.click());
    assert.equal(await page.locator('.lc-stay-feature').getAttribute('data-stay'),'hotel-010');
    assert.ok(await page.locator('.lc-stay-nearby bdi').textContent());
    await phaseScroll(page,5.26);
    await save('06-stays');
    if (reviews && mobile) {
      await page.locator('.lc-stay-caption').scrollIntoViewIfNeeded();
      await save('06b-stay-detail');
    }

    await phaseScroll(page,6.30);
    const radius = page.locator('[data-lab-radius]');
    await radius.waitFor();
    await radius.press('End');
    assert.equal(await page.locator('.lc-lab').getAttribute('data-radius'),'10000');
    await page.locator('[data-lab-origin]').selectOption('activity-035');
    assert.equal(await page.locator('[data-lab-category]').inputValue(),'hotel');
    await page.locator('[data-lab-origin]').selectOption('hotel-003');
    for (let i=0; i<5; i++) await radius.press('PageDown');
    const current = Number(await radius.inputValue());
    if (current !== 5000) await radius.fill('5000');
    await page.locator('[data-lab-target]').selectOption('activity-004');
    assert.ok(!requests.some(url=>/safaga\.json-/.test(url)));
    await page.locator('[data-compare]').click();
    const fastest = page.locator('[data-objective="fastest-time"]');
    await fastest.waitFor({timeout:20000});
    const shortestPath = await page.locator('[data-road-path]').getAttribute('d');
    await fastest.click();
    assert.equal(await page.locator('[data-road-path]').getAttribute('data-road-path'),'fastest-time');
    assert.notEqual(await page.locator('[data-road-path]').getAttribute('d'),shortestPath);
    await phaseScroll(page,6.30);
    await save('07-intelligence');
    if (reviews && mobile) {
      await page.locator('.lc-lab-figure').scrollIntoViewIfNeeded();
      await save('07b-route-result');
    }
    if (width === 1440 || width === 390) await scan(page);
    const routeText = (await page.locator('.lc-route-options').innerText()).replace(/\s*\n\s*/g,' | ');

    const samples = await continuity(page, save, Boolean(reviews) || width === 1440 || width === 390);
    if (width === 1440 || width === 390) {
      await page.setViewportSize({width:width - 16,height:height + 30});
      await phaseScroll(page,3.4);
      const resized = await stage.boundingBox();
      assert.equal(resized.width,width - 16);
      assert.equal(resized.height,height + 30);
      await page.setViewportSize({width,height});
    }
    await phaseScroll(page,7.26);
    await save('08-atlas');
    const planner = page.locator('.lc-atlas-planner');
    assert.equal(await planner.getAttribute('href'),'#/planner');
    if (await stage.getAttribute('data-renderer') === 'webgl') {
      await planner.click();
      await page.locator('.planner-hero').waitFor();
      await page.locator('.film-tool-back').click();
      await stage.waitFor({state:'visible'});
      await phaseScroll(page,7.26);
    }
    const cta = page.locator('.film-map-link');
    await cta.focus();
    const beforeAtlas = await page.evaluate(() => scrollY);
    await page.keyboard.press('Enter');
    await page.locator('.atlas-workspace').waitFor();
    assert.equal(await page.locator('#film').getAttribute('inert'),'');
    await save('08b-atlas-workspace');
    await page.locator('.film-tool-back').click();
    await page.locator('#film-tool').waitFor({state:'hidden'});
    await cta.waitFor();
    assert.ok(await cta.evaluate(el=>el === document.activeElement),'Focus returns to the atlas launcher');
    assert.ok(Math.abs((await page.evaluate(() => scrollY)) - beforeAtlas) <= 1, 'Scrolling returns to the atlas launcher');
    await page.locator('.lc-stay-caption .lc-locate').click();
    await page.waitForURL(/explorer\?place=hotel-010/);
    await page.locator('.atlas-workspace[data-sheet=open]').waitFor();
    assert.match(await page.locator('.atlas-workspace').innerText(),/Menaville|مينا/iu);
    await page.keyboard.press('Escape');
    await page.locator('#film-tool').waitFor({state:'hidden'});
    await cta.waitFor();
    assert.ok(await page.locator('.lc-stay-caption .lc-locate').evaluate(el=>el === document.activeElement),'Focus returns to the place link');

    await page.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
    await page.locator('.lc-footer details summary').click();
    assert.ok(await page.locator('.lc-footer details').evaluate(node=>node.open));
    await page.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
    await save('09-footer');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    assert.deepEqual(errors,[]);
    assert.deepEqual(broken,[]);
    console.log(`${browserName} ${lang} ${width} · ${samples} reversible pixel matches · ${await stage.getAttribute('data-renderer')} · ${routeText}`);
    await context.close();
  }

  {
    const { context, page } = await createPage({ viewport:{width:390,height:844} });
    await page.goto(origin + '/en/#/explorer?place=hotel-010');
    await page.locator('.atlas-workspace[data-sheet=open]').waitFor();
    assert.match(await page.locator('.atlas-workspace').innerText(),/Menaville/iu);
    await page.locator('.film-tool-back').click();
    await page.locator('[data-expedition-stage]').waitFor({state:'visible'});
    assert.match(page.url(),/#atlas$/);
    console.log(`${browserName} direct place URL · fullscreen atlas and landing return`);
    await context.close();
  }

  for (const [label,opts] of [['reduced-motion',{reducedMotion:'reduce'}],['no-js',{javaScriptEnabled:false}]]) {
    const {context,page} = await createPage({viewport:{width:390,height:844},...opts});
    await page.goto(origin);
    assert.equal(await page.locator('main section').count(),7);
    await page.locator(stageSelector).waitFor({state:'hidden'});
    assert.equal(await page.locator('[data-continuous]').count(),0);
    assert.ok(await page.locator('.lc-arrival img').evaluate(img=>img.complete && img.naturalWidth > 0));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
    if (label === 'reduced-motion') {
      assert.ok(await page.locator('#shore figure img').first().isVisible());
      await page.locator('.film-map-link').click();
      await page.locator('.atlas-workspace').waitFor();
      assert.equal(await page.locator('#film-tool').evaluate(node=>getComputedStyle(node).animationName),'none');
    }
    console.log(`${browserName} ${label} · localized static content and visible media`);
    await context.close();
  }
} finally { await browser.close(); }
