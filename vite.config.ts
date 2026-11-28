import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { Landing } from './src/landing/Landing';
import { copy } from './src/landing/copy';
import type { Lang, PlacesCollection } from './src/types';

function landingPages(): Plugin {
  const { features } = JSON.parse(readFileSync(new URL('./src/data/locations.geojson', import.meta.url), 'utf8')) as PlacesCollection;
  return {
    name: 'safaga-landing-pages',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const lang: Lang = html.includes('<html lang="en"') ? 'en' : 'ar';
        const { title, description, brand, hero } = copy[lang];
        const metadata = renderToStaticMarkup(React.createElement(React.Fragment, null,
          React.createElement('title', null, title),
          React.createElement('meta', { name: 'description', content: description }),
          React.createElement('meta', { property: 'og:type', content: 'website' }),
          React.createElement('meta', { property: 'og:site_name', content: brand }),
          React.createElement('meta', { property: 'og:title', content: title }),
          React.createElement('meta', { property: 'og:description', content: description }),
          React.createElement('meta', { property: 'og:locale', content: lang === 'en' ? 'en_US' : 'ar_EG' }),
          React.createElement('meta', { name: 'twitter:card', content: 'summary' }),
          React.createElement('link', { rel: 'alternate', hrefLang: 'ar', href: '/' }),
          React.createElement('link', { rel: 'alternate', hrefLang: 'en', href: '/en/' }),
        ));
        const destination = JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          inLanguage: lang,
          name: title,
          description,
          about: {
            '@type': 'TouristDestination',
            name: hero,
            containedInPlace: { '@type': 'Country', name: lang === 'en' ? 'Egypt' : 'مصر' },
          },
        }).replaceAll('<', '\\u003c');
        const content = renderToStaticMarkup(React.createElement(Landing, { lang, places: features }));
        return html
          .replace('<!-- film-metadata -->', () => `${metadata}<script type="application/ld+json">${destination}</script>`)
          .replace('<!-- film-content -->', () => content);
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), landingPages()],
  base: '/',
  build: { rollupOptions: { input: ['index.html', 'en/index.html'] } },
});
