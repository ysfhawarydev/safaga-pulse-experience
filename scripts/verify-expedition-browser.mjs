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

async function position(page, id, fraction, offset = 0) {
  await page.evaluate(({id,fraction,offset}) => {
    const section = document.getElementById(id);
    const stage = section.querySelector('[data-stage]');
    const top = scrollY + section.getBoundingClientRect().top;
    const scrub = stage ? (section.offsetHeight - stage.offsetHeight) * fraction : 0;
    scrollTo({top:top + scrub - offset,behavior:'instant'});
  },{id,fraction,offset});
}

const checkProgress = (page,id,key,p) => page.waitForFunction(({id,key,p}) => {
  const section = document.getElementById(id);
  const value = Number((section.dataset[key] ?? section.querySelector('[data-water]')?.dataset[key]) || '-1');
  return Math.abs(value - p) < .012;
},{id,key,p});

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
    await page.locator('[data-water=surface][data-live]').waitFor();
    await settle(page);
    const header = page.locator('.lc-masthead');
    assert.equal(await page.locator('html').getAttribute('dir'), en ? 'ltr' : 'rtl');
    assert.ok((await header.locator('.lc-atlas-link').boundingBox()).height >= 44);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    assert.ok(!requests.some(url=>/ExplorerRoutes|maplibre|safaga\.json-|sentinel\.webp|(?:reef|dive)-/.test(url)),
      'Atlas, road graph, reef and terrain imagery start deferred');
    await page.mouse.move(width*.28,height*.72);
    await save('01-arrival');

    await header.locator('summary').focus();
    await page.keyboard.press('Enter');
    assert.equal(await header.locator('nav a').count(),8);
    assert.ok(await header.locator('nav a').first().isVisible());
    await page.keyboard.press('Escape');
    assert.equal(await header.locator('nav a').first().isVisible(),false);
    await header.locator('summary').evaluate(node => node.blur());
    await position(page,'shore',0);
    await checkProgress(page,'shore','progress',0);
    const coastMode = await page.locator('#shore').getAttribute('data-render') ?? 'poster';
    await save('02a-chart');
    await page.mouse.move(width*.4,height*.42);
    await page.mouse.wheel(0,113);
    await page.waitForFunction(() => +document.getElementById('shore').dataset.progress > .1);
    const held = await page.locator('#shore').getAttribute('data-progress');
    await page.waitForTimeout(130);
    assert.equal(await page.locator('#shore').getAttribute('data-progress'),held,'Terrain stops when the wheel stops');
    await page.mouse.wheel(0,-113);
    await checkProgress(page,'shore','progress',0);
    await page.locator('[data-terrain-jump="1"]').focus();
    await page.keyboard.press('Enter');
    await checkProgress(page,'shore','progress',1);
    await save('02b-relief');

    await position(page,'reef',.49);
    await checkProgress(page,'reef','waterProgress',.49);
    await save('03a-waterline');
    await position(page,'reef',1);
    await checkProgress(page,'reef','waterProgress',1);
    const hotspots = page.locator('.lc-reef-options button');
    if (mobile) {
      await hotspots.nth(1).scrollIntoViewIfNeeded();
      const box = await hotspots.nth(1).boundingBox();
      await page.touchscreen.tap(box.x + box.width/2,box.y + box.height/2);
    } else await hotspots.nth(1).click();
    await page.waitForFunction(()=>document.querySelectorAll('.lc-reef-options button')[1].ariaPressed === 'true');
    assert.match(await page.locator('.lc-reef-result a').getAttribute('href'), /activity-004$/);
    await save('03b-reef');

    await position(page,'desert',.7);
    await checkProgress(page,'desert','progress',.7);
    await save('04-desert');
    await position(page,'activities',0,64);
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
    await position(page,'activities',0,64);
    await save('05-activities');

    await position(page,'stays',0,64);
    await page.locator('.lc-stays-directory button').nth(2).click();
    assert.equal(await page.locator('.lc-stay-feature').getAttribute('data-stay'),'hotel-010');
    assert.ok(await page.locator('.lc-stay-nearby bdi').textContent());
    await position(page,'stays',0,64);
    await save('06-stays');
    if (reviews && mobile) {
      await page.locator('.lc-stay-caption').scrollIntoViewIfNeeded();
      await save('06b-stay-detail');
    }

    await position(page,'intelligence',0,64);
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
    await position(page,'intelligence',0,64);
    await save('07-intelligence');
    if (reviews && mobile) {
      await page.locator('.lc-lab-figure').scrollIntoViewIfNeeded();
      await save('07b-route-result');
    }
    if (width === 1440 || width === 390) await scan(page);
    const routeText = (await page.locator('.lc-route-options').innerText()).replace(/\s*\n\s*/g,' | ');

    await position(page,'atlas',0,64);
    await save('08-atlas');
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
    console.log(`${browserName} ${lang} ${width} · full journey · coast ${coastMode} · ${routeText}`);
    await context.close();
  }

  for (const [label,opts] of [['reduced-motion',{reducedMotion:'reduce'}],['no-js',{javaScriptEnabled:false}]]) {
    const {context,page} = await createPage({viewport:{width:390,height:844},...opts});
    await page.goto(origin);
    assert.equal(await page.locator('main section').count(),8);
    assert.equal(await page.locator('[data-live], [data-render=live]').count(),0);
    assert.ok(await page.locator('.lc-arrival img').evaluate(img=>img.complete && img.naturalWidth > 0));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
    if (label === 'reduced-motion') {
      assert.equal(await page.locator('#shore [data-stage]').evaluate(el=>getComputedStyle(el).position),'relative');
      await page.locator('.film-map-link').click();
      await page.locator('.atlas-workspace').waitFor();
      assert.equal(await page.locator('#film-tool').evaluate(node=>getComputedStyle(node).animationName),'none');
    }
    console.log(`${browserName} ${label} · localized static content and visible media`);
    await context.close();
  }
} finally { await browser.close(); }
