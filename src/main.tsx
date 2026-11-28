import type { Lang } from './types';

const lang: Lang = document.documentElement.lang === 'en' ? 'en' : 'ar';
const film = document.querySelector<HTMLElement>('#film')!;
const tool = document.querySelector<HTMLElement>('#film-tool')!;
const status = document.querySelector<HTMLElement>('#film-tool-status')!;
const error = document.querySelector<HTMLElement>('#film-tool-error')!;
const root = document.querySelector<HTMLElement>('#root')!;
const toolLanguage = tool.querySelector<HTMLAnchorElement>('.film-language')!;
const alternate = toolLanguage.getAttribute('href')!;

let request = 0;
let disposeTool: (() => void) | undefined;
let landingScroll = 0;
let landingHash = location.hash.startsWith('#/') ? null : location.hash;

function oldChapter(path: string) {
  if (path === '/') return 'surface';
  if (path === '/articles/marine') return 'reef';
  if (path === '/articles/winds' || path === '/articles/hotels') return 'shore';
  if (path === '/methodology' || path === '/analytics' || path === '/directory'
    || path === '/articles' || path.startsWith('/articles/')) return 'atlas';
  return null;
}

async function showLocation() {
  const current = ++request;
  disposeTool?.();
  disposeTool = undefined;

  let hash = window.location.hash;
  const path = hash.startsWith('#/') ? hash.slice(1).split('?')[0] : '';
  const chapter = oldChapter(path);
  if (chapter) {
    hash = `#${chapter}`;
    history.replaceState(history.state, '', hash);
  }

  if (chapter || !path) {
    const returning = film.hidden;
    tool.hidden = true;
    film.hidden = false;
    if (returning || chapter) {
      const target = document.getElementById(hash.slice(1));
      if (returning && hash === landingHash) window.scrollTo({ top: landingScroll, behavior: 'instant' });
      else if (target) target.scrollIntoView({ behavior: 'instant' });
      else window.scrollTo({ top: 0, behavior: 'instant' });

      if (returning && (hash === '#atlas' || hash === landingHash)) {
        film.querySelector<HTMLAnchorElement>('.film-map-link')?.focus({ preventScroll: true });
      }
    }
    landingHash = hash;
    return;
  }

  if (!film.hidden) landingScroll = window.scrollY;
  film.hidden = true;
  tool.hidden = false;
  toolLanguage.href = alternate + hash;
  status.hidden = false;
  error.hidden = true;
  window.scrollTo({ top: 0, behavior: 'instant' });
  status.focus({ preventScroll: true });

  try {
    const { prepareTool } = await import('./toolRuntime');
    const render = await prepareTool(path, lang);
    if (current !== request) return;
    status.hidden = true;
    disposeTool = render(root);
  } catch (cause) {
    if (current !== request) return;
    console.error('Safaga explorer failed to load', cause);
    status.hidden = true;
    error.hidden = false;
    error.querySelector('a')?.focus();
  }
}

error.querySelector('[data-retry]')?.addEventListener('click', event => {
  event.preventDefault();
  location.reload();
});
window.addEventListener('hashchange', showLocation);
if (window.location.hash.startsWith('#/')) void showLocation();
