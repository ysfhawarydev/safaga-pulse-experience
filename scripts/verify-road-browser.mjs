// Run after build with playwright-core available to Node. External basemap/overlay
// responses are fixtures. Worker, graph, reducer, route geometry and UI are production code.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const evidence = process.env.ATLAS_EVIDENCE;
if (evidence) mkdirSync(evidence, { recursive: true });
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const port = '4228', base = 'http://127.0.0.1:'+port;
const server = spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',port,'--strictPort'],
  {stdio:['ignore','pipe','inherit']});
let browser;
try {
  await new Promise((resolve,reject)=>{
    server.stdout.on('data',chunk=>{if(String(chunk).includes(base))resolve();});
    server.on('exit',code=>reject(Error('Preview exited '+code)));
  });
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/google-chrome-stable',
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  for(const lang of ['en','ar']){
    const ar=lang==='ar', l=(en,arabic)=>ar?arabic:en;
    const context=await browser.newContext({viewport:ar?{width:390,height:844}:{width:1440,height:900},reducedMotion:'reduce'});
    const errors=[], requests=[];
    context.on('request',r=>requests.push(r.url()));
    if (!process.env.ATLAS_LIVE) await context.route('https://**/*',r=>{
      const host=new URL(r.request().url()).hostname;
      if(host==='tiles.openfreemap.org')return r.fulfill({json:{version:8,sources:{},layers:[{id:'background',type:'background',paint:{'background-color':'#d4e5df'}}]}});
      if(host==='nominatim.openstreetmap.org')return r.fulfill({json:[]});
      if(host==='overpass-api.de')return r.fulfill({json:{elements:[]}});
      return r.abort();
    });
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    async function capture(label, target) {
      if (!evidence) return;
      if (target) await target.evaluate(element => element.scrollIntoView({ block: 'nearest' }));
      await page.waitForTimeout(650); // Allow the WebGL style and source tiles to paint.
      await page.screenshot({ path: `${evidence}/${lang}-${label}.png`, timeout: 12000 });
    }
    const button=name=>page.getByRole('button',{name,exact:true});
    const combo=name=>page.getByRole('combobox',{name,exact:true});
    const panel=page.locator('.nearby-panel'), summary=panel.locator('.road-summary');
    const specific=l('Route to this place','المسار إلى هذا المكان'), direct=l('Find nearest by road','اكتشف الأقرب عبر الطرق');
    const shortest=l('Shortest distance','أقصر مسافة'), fastest=l('Fastest time','أسرع وقت');
    const action=(group,name)=>page.getByRole('group',{name:group,exact:true}).getByRole('button',{name,exact:true}).click();
    async function ready() {
      await summary.waitFor();
      await summary.getByText(l('Road length','طول الطريق'),{exact:false}).waitFor();
    }
    async function expectPathPixels(){
      // A WebGL paint can follow the React summary and the style response.
      const canvas=page.locator('.maplibregl-canvas');
      const deadline=Date.now()+8000;
      while(Date.now()<deadline){
        const png=(await canvas.screenshot()).toString('base64');
        const pixels=await page.evaluate(async data=>{
          const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
          const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
          const g=c.getContext('2d');g.drawImage(img,0,0);
          const rgba=g.getImageData(0,0,c.width,c.height).data;
          let n=0;for(let i=0;i<rgba.length;i+=4)
            if(rgba[i]===121&&rgba[i+1]===47&&rgba[i+2]===153)n++;
          return n;
        },png);
        if(pixels>150)return;
      }
      assert.fail('Optimized route line missing from the painted map');
    }
    await page.goto(base+(ar?'/':'/en/')+'#atlas');
    assert.ok(requests.every(url=>!url.includes('safaga.json-')&&!url.includes('/assets/worker-')));
    await page.locator('.film-map-link').click();
    await button(l('Search around an origin','البحث حول نقطة بداية')).click();
    await combo(l('Start at a place','ابدأ من مكان مسجل')).selectOption('activity-004');
    await combo(l('Category','التصنيف')).selectOption('hotel');
    await combo(l('Geographic radius','نصف القطر الجغرافي')).selectOption('5000');
    await capture('nearby-buffer', panel.locator('li button').first());
    await panel.locator('li button').filter({hasText:'Amarina Abu Soma Resort & Aquapark'}).click();
    assert.ok(requests.every(url=>!url.includes('safaga.json-')));
    const cold=performance.now();
    await action(specific,shortest);await ready();
    const coldMs=Math.round(performance.now()-cold);
    assert.ok((await summary.innerText()).includes(new Intl.NumberFormat(lang,{maximumFractionDigits:1}).format(5081.059)));
    await expectPathPixels();
    await capture('shortest-route', summary);
    await action(specific,fastest);await ready();
    const fastText=await summary.innerText();
    assert.ok(fastText.includes(new Intl.NumberFormat(lang,{maximumFractionDigits:1}).format(5409.143)));
    await capture('fastest-route', summary);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => location.hash === '#atlas' && document.querySelector('.film-map-link') === document.activeElement);
    await page.locator('.film-map-link').click();
    await ready();
    assert.equal(await summary.innerText(), fastText);
    await expectPathPixels();
    await button(l('Layers','الطبقات')).click();
    const dark=page.waitForResponse(r=>r.url().endsWith('/styles/dark'));
    await button(l('Dark','داكنة')).click();await dark;
    await button(l('Layers','الطبقات')).click();
    await expectPathPixels();
    await button(l('Within a radius','داخل نطاق جغرافي')).click();
    await panel.locator('form input').fill('4400.5');
    await button(l('Apply radius','تطبيق النطاق')).click();
    await action(direct,shortest);await ready();
    assert.ok((await panel.innerText()).includes('Amarina Abu Soma Resort & Aquapark'));
    await capture('hotel-to-activity', summary);
    await button(l('Nearest on the road','الأقرب عبر الطرق')).click();
    await action(direct,fastest);await ready();
    await capture('activity-to-hotel', summary);
    // Restore the earlier explicit leg and re-check its geometry and costs.
    for(let n=0;n<8 && !(await summary.count() && (await summary.innerText())===fastText);n++)
      await button(l('Back one step','الخطوة السابقة')).click();
    assert.equal(await summary.innerText(),fastText);await expectPathPixels();
    await combo(l('Rank by','ترتيب حسب')).selectOption('driving-distance');
    await summary.waitFor();
    const first=await panel.locator('li small').first().innerText();
    assert.match(first,/\d/);
    await combo(l('Rank by','ترتيب حسب')).selectOption('driving-duration');
    await summary.waitFor();
    assert.ok((await panel.locator('li small').first().innerText()).includes(l('Estimated driving time','زمن القيادة المقدّر')));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    // Force a real graph-load failure after dropping the session cache. The batch
    // must fail as a whole, and retry must evaluate the original request.
    await button(l('Reset search','بدء بحث جديد')).click();
    await combo(l('Start at a place','ابدأ من مكان مسجل')).selectOption('activity-035');
    await combo(l('Category','التصنيف')).selectOption('hotel');
    await combo(l('Geographic radius','نصف القطر الجغرافي')).selectOption('5000');
    const asset='**/assets/safaga.json-*.bin';
    await context.route(asset,r=>r.fulfill({status:503,body:'Unavailable'}));
    await action(direct,shortest);
    await button(l('Retry routing','أعد حساب المسار')).waitFor();
    assert.equal(await panel.locator('.nearby-destination').count(),0);
    await context.unroute(asset);
    await button(l('Retry routing','أعد حساب المسار')).click();await ready();
    assert.match(await panel.locator('.nearby-destination h3').innerText(),/Shams Lodge/);
    await action(direct,fastest);await ready();
    assert.match(await panel.locator('.nearby-destination h3').innerText(),/Hotel Ali Baba/);
    assert.deepEqual(errors,[]);
    console.log(lang,'real graph, both objectives, route pixels before/after style change, cross-category round trip, history and rankings passed; cold click-to-metrics',coldMs,'ms');
    await context.close();
  }
} finally {await browser?.close();server.kill();}
