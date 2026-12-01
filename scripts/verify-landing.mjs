// Run after npm run build to verify the HTML that crawlers and browsers receive.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const origin = new URL(process.env.SAFAGA_SITE_ORIGIN || 'https://safaga-experience.example').origin;
const outDir = process.env.SAFAGA_BUILD_DIR || 'dist';
const sitemap = existsSync(outDir + '/sitemap.xml') ? readFileSync(outDir + '/sitemap.xml', 'utf8') : null;
const robots = readFileSync(outDir + '/robots.txt', 'utf8');
const titles = new Set(), descriptions = new Set();
const locales = ['ar', 'en', 'fr', 'de', 'it', 'es', 'ru'];
for (const lang of locales) {
  const path = lang === 'ar' ? '/' : `/${lang}/`;
  const file = path + 'index.html';
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const html = readFileSync(outDir + file, 'utf8');
  const main = html.match(/<main\b[\s\S]+?<\/main>/)?.[0];
  assert.ok(main, `${lang} landing has static main content`);
  assert.ok(html.includes(`<html lang="${lang}" dir="${dir}">`));
  assert.ok(html.includes('<meta name="description"'));
  if (lang === 'ar' || lang === 'en') assert.match(html, /<h1 id="surface-title"[^>]*><bdi[^>]*><span class="travelio-name">TRAVELIO<\/span><span class="travelio-place">safaga<\/span>/);
  titles.add(html.match(/<title>([^<]+)<\/title>/)[1]);
  descriptions.add(html.match(/<meta name="description" content="([^"]+)"/)[1]);
  assert.equal((main.match(/<h1\b/g) ?? []).length, 1);
  assert.deepEqual([...main.matchAll(/<section id="([^"]+)"/g)].map(match => match[1]),
    ['surface', 'shore', 'reef', 'activities', 'stays', 'intelligence', 'atlas']);
  assert.ok(main.includes('href="#/explorer"'));
  assert.ok(main.includes('href="#/planner"'));
  assert.equal((html.match(/data-expedition-stage=/g) ?? []).length, 1);
  assert.equal((html.match(/<canvas/g) ?? []).length, 1);
  assert.ok(html.includes('<footer id="ending"'));
  assert.ok(main.includes('href="#shore"'));
  for (const name of ['arrival', 'arrival-mobile', 'chart', 'chart-mobile', 'relief', 'relief-mobile', 'dive', 'dive-mobile'])
    assert.ok(main.includes(`/expedition/${name}.webp`));
  for (const alternate of locales) {
    const alternatePath = alternate === 'ar' ? '/' : `/${alternate}/`;
    assert.ok(html.includes(`rel="alternate" hrefLang="${alternate}" href="${sitemap ? origin : ''}${alternatePath}"`));
    assert.ok(html.includes(`data-locale-path="${alternatePath}"`));
  }
  assert.ok(html.includes('hrefLang="x-default"'));
  assert.ok(html.includes('href="/data-licenses.html"'));
  if (sitemap) {
    const canonical = origin + path;
    assert.ok(html.includes(`rel="canonical" href="${canonical}"`));
    assert.ok(html.includes(`property="og:url" content="${canonical}"`));
    assert.ok(html.includes(`property="og:image" content="${origin}/expedition/arrival.webp"`));
    assert.ok(sitemap.includes(`<loc>${canonical}</loc>`));
    assert.ok(robots.includes(`Sitemap: ${origin}/sitemap.xml`));
  } else {
    assert.ok(html.includes('name="robots" content="noindex"'));
    assert.ok(!html.includes('rel="canonical"'));
  }
  const structured = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
  assert.equal(structured.inLanguage, lang);
  assert.equal(structured.about['@type'], 'TouristDestination');
  for (const image of main.matchAll(/\/expedition\/[\w-]+\.webp/g)) {
    assert.ok(existsSync(outDir + image[0]), `Missing image ${image[0]}`);
  }
  const initialAssets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(match => match[1]);
  assert.ok(initialAssets.some(asset => asset.endsWith('.js')));
  assert.ok(initialAssets.every(asset => /^\/assets\/(?:main|locales)-/.test(asset)),
    'Only landing and locale assets are loaded initially');
}

assert.ok(titles.has('TRAVELIO safaga'));
assert.equal(titles.size, 6);
assert.equal(descriptions.size, 7);
const licenses = readFileSync(outDir + '/data-licenses.html', 'utf8');
const files = [...licenses.matchAll(/href="(\/[^"]+)" download="[^"]*"/g)].map(match => match[1]);
assert.equal(files.length, 6);
for (const file of files) assert.ok(existsSync(outDir + file));
for (const [pattern, source] of [
  [/safaga\.json-.*\.bin$/, 'src/gis/roads/safaga.json.gz'],
  [/coastal-preview-.*\.geojson$/, 'src/atlas/coastal-preview.geojson'],
  [/safaga-facilities-.*\.json$/, 'src/data/safaga-facilities.json'],
]) assert.deepEqual(readFileSync(outDir + files.find(file => pattern.test(file))), readFileSync(source));
assert.ok(licenses.includes('https://opendatacommons.org/licenses/odbl/1-0/'));
assert.ok(licenses.includes('https://creativecommons.org/licenses/by-sa/4.0/'));
assert.ok(licenses.includes('Contains modified Copernicus Sentinel data 2025'));
for (const name of ['elevation.png', 'sentinel.webp']) assert.ok(existsSync(outDir + '/expedition/' + name));
console.log('Static landing: all seven locales, metadata, local images, deferred tools and six licensed downloads passed.');
