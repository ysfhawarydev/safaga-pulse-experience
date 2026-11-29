import type { Lang } from './types';

const lang: Lang = document.documentElement.lang === 'en' ? 'en' : 'ar';
const film = document.querySelector<HTMLElement>('#film')!;
const tool = document.querySelector<HTMLElement>('#film-tool')!;
const status = document.querySelector<HTMLElement>('#film-tool-status')!;
const error = document.querySelector<HTMLElement>('#film-tool-error')!;
const root = document.querySelector<HTMLElement>('#root')!;
const toolClose = tool.querySelector<HTMLAnchorElement>('.film-tool-back')!;
const toolLanguage = tool.querySelector<HTMLAnchorElement>('.film-language')!;
const alternate = toolLanguage.getAttribute('href')!;

let request = 0;
let disposeTool: (() => void) | undefined;
let atlas: ((active: boolean) => void) | undefined;
let launcher: HTMLElement | null = null;
let landingScroll = 0;
let landingHash = location.hash.startsWith('#/') ? null : location.hash || '#surface';

function oldChapter(path: string) {
  if (path === '/') return 'surface';
  if (path === '/articles/marine') return 'reef';
  if (path === '/articles/winds' || path === '/articles/hotels') return 'shore';
  if (path === '/methodology' || path === '/analytics' || path === '/directory'
    || path === '/discover' || path === '/articles' || path.startsWith('/articles/')) return 'atlas';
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

  if (tool.dataset.atlas && path !== '/explorer') {
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    if (current !== request) return;
    if (!path) {
      tool.dataset.atlas = 'exit';
      await Promise.allSettled(tool.getAnimations().map(animation => animation.finished));
      if (current !== request) return;
    }
    delete tool.dataset.atlas;
    atlas?.(false);
    film.inert = false;
    film.hidden = true;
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
        (launcher ?? film.querySelector('.film-map-link') as HTMLElement | null)?.focus({ preventScroll: true });
      }
    }
    landingHash = hash || '#surface';
    return;
  }

  const immersive = path === '/explorer';
  if (!film.hidden && !tool.dataset.atlas) {
    landingScroll = window.scrollY;
    launcher = document.activeElement instanceof HTMLElement && film.contains(document.activeElement) ? document.activeElement : null;
  }
  film.hidden = !immersive || landingHash === null;
  film.inert = immersive;
  if (immersive) {
    tool.dataset.atlas = 'open';
    toolClose.href = landingHash || '#atlas';
  }
  tool.hidden = false;
  toolLanguage.href = alternate + hash;
  status.hidden = false;
  error.hidden = true;
  if (!immersive) window.scrollTo({ top: 0, behavior: 'instant' });
  status.focus({ preventScroll: true });

  try {
    if (immersive && atlas) atlas(true);
    else {
      const { prepareTool } = await import('./toolRuntime');
      const render = await prepareTool(path, lang);
      if (current !== request) return;
      if (immersive) atlas = render(root).activate;
      else disposeTool = render(root).dispose;
    }
    status.hidden = true;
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

window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !event.defaultPrevented && tool.dataset.atlas === 'open' && !document.fullscreenElement) {
    event.preventDefault();
    location.hash = landingHash || '#atlas';
  }
});

const expedition = film.querySelector<HTMLElement>('.expedition');
if (expedition) {
  const startExpedition = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    startExpedition.disconnect();
    void import('./landing/expedition').then(({ mountExpedition }) => mountExpedition(expedition)).catch(() => {});
  });
  startExpedition.observe(expedition);
}
