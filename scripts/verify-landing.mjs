// Run after npm run build to verify the HTML that crawlers and browsers receive.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

for (const [file, lang, dir, alternate] of [
  ['dist/index.html', 'ar', 'rtl', '/en/'],
  ['dist/en/index.html', 'en', 'ltr', '/'],
]) {
  const html = readFileSync(file, 'utf8');
  const main = html.match(/<main\b[\s\S]+?<\/main>/)?.[0];
  assert.ok(main, `${lang} landing has static main content`);
  assert.ok(html.includes(`<html lang="${lang}" dir="${dir}">`));
  assert.ok(html.includes('<meta name="description"'));
  assert.equal((main.match(/<h1\b/g) ?? []).length, 1);
  assert.deepEqual([...main.matchAll(/<section id="([^"]+)"/g)].map(match => match[1]),
    ['surface', 'reef', 'shore', 'atlas']);
  assert.ok(main.includes('href="#/explorer"'));
  assert.ok(html.includes(`rel="alternate" hrefLang="${lang === 'ar' ? 'en' : 'ar'}" href="${alternate}"`));
  const structured = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
  assert.equal(structured.inLanguage, lang);
  assert.equal(structured.about['@type'], 'TouristDestination');
  for (const image of main.matchAll(/\/film\/[\w-]+\.webp/g)) {
    assert.ok(existsSync(`dist${image[0]}`), `Missing image ${image[0]}`);
  }
  const initialAssets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(match => match[1]);
  assert.ok(initialAssets.some(asset => asset.endsWith('.js')));
  assert.ok(initialAssets.every(asset => /^\/assets\/main-/.test(asset)),
    'Only landing JS and CSS are loaded initially');
}

console.log('Static landing: both languages, scene order, metadata, local images and deferred tools passed.');
