import { languages, localeFrom, localePath, openGraphLocales, translate } from './src/locales';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { defineConfig, loadEnv, type Plugin, type Rollup } from 'vite';
import react from '@vitejs/plugin-react';
import { Landing } from './src/landing/Landing';
import { copy } from './src/landing/copy';
import type { PlacesCollection } from './src/types';
import corrections from './src/data/coordinate-corrections.json';
import photos from './src/data/venue-images.json';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
type HeaderRule = { source: string; headers: { key: string; value: string }[] };
const headerRules: HeaderRule[] = JSON.parse(read('./vercel.json')).headers;
const output: Rollup.OutputOptions = {
  // Serve raw gzip bytes. Static hosts may treat a .gz suffix as HTTP content encoding.
  assetFileNames: asset => asset.names.includes('safaga.json.gz')
    ? 'assets/safaga.json-[hash].bin' : 'assets/[name]-[hash][extname]',
};

function productionOrigin(input: string | undefined) {
  if (!input?.trim()) return '';
  const url = new URL(input.trim());
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' ||
      url.search || url.hash || url.hostname === 'safaga-pulse.vercel.app') {
    throw new Error('SAFAGA_SITE_ORIGIN must be the independent HTTPS origin without a path.');
  }
  return url.origin;
}

function landingPages(origin: string): Plugin {
  const places = (JSON.parse(read('./src/data/locations.geojson')) as PlacesCollection).features;

  const e = React.createElement;
  return {
    name: 'safaga-landing-pages',
    configurePreviewServer(server) {
      const rules = headerRules.map(rule => ({ ...rule, pattern: new RegExp(`^${rule.source}$`) }));
      server.middlewares.use((request, response, next) => {
        const path = request.url?.split('?')[0] ?? '';
        for (const rule of rules) {
          if (rule.pattern.test(path)) for (const { key, value } of rule.headers) response.setHeader(key, value);
        }
        next();
      });
    },
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const lang = localeFrom(html.match(/<html lang="([a-z]+)"/)?.[1]);
        const { title, description, brand, hero } = copy[lang];
        const canonical = origin && origin + localePath(lang);
        const shareImage = origin && origin + '/expedition/arrival.webp';
        const metadata = renderToStaticMarkup(e(React.Fragment, null,
          e('title', null, title),
          e('meta', { name: 'description', content: description }),
          e('meta', { property: 'og:type', content: 'website' }),
          e('meta', { property: 'og:site_name', content: brand }),
          e('meta', { property: 'og:title', content: title }),
          e('meta', { property: 'og:description', content: description }),
          e('meta', { property: 'og:locale', content: openGraphLocales[lang] }),
          ...languages.filter(code => code !== lang).map(code => e('meta', { key: code, property: 'og:locale:alternate', content: openGraphLocales[code] })),
          e('meta', { name: 'twitter:card', content: origin ? 'summary_large_image' : 'summary' }),
          canonical ? e(React.Fragment, null,
            e('link', { rel: 'canonical', href: canonical }),
            e('meta', { property: 'og:url', content: canonical }),
            e('meta', { property: 'og:image', content: shareImage }),
            e('meta', { property: 'og:image:alt', content: hero }),
          ) : e('meta', { name: 'robots', content: 'noindex' }),
          ...languages.map(code => e('link', { key: code, rel: 'alternate', hrefLang: code, href: origin + localePath(code) })),
          e('link', { rel: 'alternate', hrefLang: 'x-default', href: origin + localePath('ar') }),
        ));
        const destination = JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          inLanguage: lang,
          name: title,
          description,
          ...(canonical ? { url: canonical } : {}),
          about: {
            '@type': 'TouristDestination',
            name: hero,
            containedInPlace: { '@type': 'Country', name: translate(lang, 'Egypt', 'مصر') },
          },
        }).replaceAll('<', '\\u003c');
        const content = renderToString(React.createElement(Landing, { lang, places }));
        return html
          .replace('<!-- film-metadata -->', () => `${metadata}<script type="application/ld+json">${destination}</script>`)
          .replace('<!-- film-content -->', () => content);
      },
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const emit = (fileName: string, source: string) => this.emitFile({ type: 'asset', fileName, source });
        emit('robots.txt', origin
          ? `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`
          : 'User-agent: *\nAllow: /\n');
        if (origin) {
          emit('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${languages.map(localePath)
            .map(path => `<url><loc>${origin}${path}</loc></url>`).join('')}</urlset>\n`);
        }
        const findAsset = (original: string) => {
          const found = Object.values(bundle).find(asset =>
            asset.type === 'asset' && asset.originalFileNames.some(name => name.endsWith('/' + original)));
          if (!found) throw new Error(`Missing atlas data asset: ${original}`);
          return '/' + found.fileName;
        };
        emit('data/osm-coordinate-corrections.json', JSON.stringify(corrections
          .filter(record => new URL(record.source).hostname === 'www.openstreetmap.org')
          .map(({ uid, point, source, date, accuracy }) => ({ uid, point, source, date, accuracy })), null, 2));
        emit('data/local-facilities.json', read('./src/data/local-facilities.json'));
        const restStops = JSON.parse(read('./src/data/rest-stops.json')) as { uid: string }[];
        emit('data/osm-rest-stops.json', JSON.stringify(restStops.filter(stop => stop.uid.startsWith('osm-')), null, 2));
        const downloads = [
          [findAsset('safaga.json.gz'), 'Regional routing database (JSON gzip)', 'شبكة الطرق الإقليمية'],
          [findAsset('coastal-preview.geojson'), 'Shoreline preview (GeoJSON)', 'معاينة الساحل'],
          [findAsset('safaga-facilities.json'), 'Mapped facilities (JSON)', 'المرافق المرسومة'],
          ['/data/osm-rest-stops.json', 'OSM rest areas (JSON)', 'الاستراحات المرسومة'],
          ['/data/osm-coordinate-corrections.json', 'OSM coordinate corrections (JSON)', 'تصحيحات الإحداثيات من OpenStreetMap'],
        ];
        const link = (href: string, label: string) => e('a', { href }, label);
        const notices = e('html', { lang: 'en' },
          e('head', null, e('meta', { charSet: 'utf-8' }), e('meta', { name: 'viewport', content: 'width=device-width, initial-scale=1' }),
            e('meta', { name: 'robots', content: 'noindex' }), e('title', null, 'Safaga Atlas data and licenses')),
          e('body', null, e('main', null,
            e('h1', null, 'Safaga Atlas data and licenses'),
            e('p', { lang: 'ar', dir: 'rtl' }, 'بيانات أطلس سفاجا وتراخيصها'),
            e('p', null, '© ', link('https://www.openstreetmap.org/copyright', 'OpenStreetMap contributors'),
              ' · ', link('https://opendatacommons.org/licenses/odbl/1-0/', 'Open Database License 1.0'),
              '. Downloads are available under the same license. The graph and facility extract use the 1 January 2026 Geofabrik Egypt snapshot. The simplified shoreline uses the 22 November 2026 OpenFreeMap / OpenMapTiles tiles.'),
            e('ul', null, downloads.map(([href, en, ar]) => e('li', { key: href },
              e('a', { href, download: href.endsWith('.bin') ? 'safaga-road-network.json.gz' : true },
                en, ' · ', e('span', { lang: 'ar', dir: 'rtl' }, ar))))),
            e('p', null, e('a', { href: '/data/local-facilities.json', download: true }, 'Local facility references (JSON)'),
              ' · positions adapted from ', link('https://de.wikivoyage.org/wiki/Saf%C4%81g%C4%81#Gesundheit', 'Wikivoyage contributors'),
              ' under ', link('https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA 4.0'), '.'),
            e('p', null, link('https://openfreemap.org/', 'OpenFreeMap'), ' · ', link('https://openmaptiles.org/', 'OpenMapTiles'),
              ' · ', link('https://github.com/hyperknot/openfreemap/blob/main/LICENSE.md', 'Noto Sans glyphs and map credits'),
              ' · ', link('https://registry.opendata.aws/terrain-tiles/', 'Mapzen terrain'),
              ' · ', link('https://github.com/tilezen/joerd/blob/master/docs/attribution.md', 'Elevation source credits (USGS and NOAA)')),
            e('p', null, 'Expedition elevation from Mapzen Terrain Tiles, accessed 29 November 2026. ',
              'Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. ',
              'Global ETOPO1 terrain data from the U.S. National Oceanic and Atmospheric Administration. ',
              'The display resamples elevation and exaggerates the vertical scale.'),
            e('p', null, 'Contains modified Copernicus Sentinel data 2025. ',
              link('https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_36RWQ_20251110_0_L2A', 'Sentinel-2 tile 36RWQ'), ' · ',
              link('https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_36RXQ_20251110_0_L2A', 'Sentinel-2 tile 36RXQ'),
              '. True-color layers mosaicked, resampled and color-graded for the visual experience.'),
            e('p', null, 'The expedition field chart adapts the same shoreline and road preview with contours derived from the Mapzen elevation grid. ', link('/expedition/field-chart.svg', 'Open field chart'), '.'),
            e('h2', { id: 'venue-imagery' }, 'Venue imagery'),
            e('ul', null, photos.map(photo => e('li', { key: photo.marker },
              link(photo.sourceUrl, photo.title), ' · ', photo.author, ' · ', link(photo.licenseUrl, photo.license), '. ', photo.adaptation, '.'))),
            e('p', null, 'The dive chapter uses a generated illustration. It does not depict surveyed underwater geography or a listed venue.'),
            e('p', null, link('/en/',   'English landing'), ' · ', e('a', { href: '/', lang: 'ar' }, 'الصفحة العربية')),
          )),
        );
        emit('data-licenses.html', '<!doctype html>' + renderToStaticMarkup(notices));
      },
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), landingPages(productionOrigin(loadEnv(mode, process.cwd(), 'SAFAGA_').SAFAGA_SITE_ORIGIN))],
  base: '/',
  build: { rollupOptions: { input: languages.map(lang => localePath(lang).slice(1) + 'index.html'), output } },
  worker: { rollupOptions: { output } },
}));
