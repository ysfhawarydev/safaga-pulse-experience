import { localeFrom } from './locales';

const lang = localeFrom(document.documentElement.lang);
const film = document.querySelector<HTMLElement>('#film')!;
const tool = document.querySelector<HTMLElement>('#film-tool')!;
const status = document.querySelector<HTMLElement>('#film-tool-status')!;
const error = document.querySelector<HTMLElement>('#film-tool-error')!;
const root = document.querySelector<HTMLElement>('#root')!;
const toolClose = tool.querySelector<HTMLAnchorElement>('.film-tool-back')!;

let request = 0;
let disposeTool: (() => void) | undefined;
let atlas: ((active: boolean, place?: string) => void) | undefined;
let launcher: HTMLElement | null = null;
let clickedLauncher: HTMLElement | null = null;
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
  const place = immersive ? new URLSearchParams(hash.split('?')[1]).get('place') ?? undefined : undefined;
  if (!film.hidden && !tool.dataset.atlas) {
    landingScroll = window.scrollY;
    launcher = clickedLauncher ?? (document.activeElement instanceof HTMLElement && film.contains(document.activeElement) ? document.activeElement : null);
    clickedLauncher = null;
  }
  film.hidden = !immersive || landingHash === null;
  film.inert = immersive;
  if (immersive) {
    tool.dataset.atlas = 'open';
    toolClose.href = landingHash || '#atlas';
  }
  tool.hidden = false;
  status.hidden = false;
  error.hidden = true;
  if (!immersive) window.scrollTo({ top: 0, behavior: 'instant' });
  status.focus({ preventScroll: true });

  try {
    if (immersive && atlas) atlas(true, place);
    else {
      const { prepareTool } = await import('./toolRuntime');
      const render = await prepareTool(path, lang);
      if (current !== request) return;
      if (immersive) atlas = render(root, place).activate;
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
document.addEventListener('click', event => {
  const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[data-locale-path]');
  if (link?.dataset.localePath) link.href = link.dataset.localePath + location.search + location.hash;
});
window.addEventListener('hashchange', showLocation);
if (window.location.hash.startsWith('#/')) void showLocation();

function returnToLanding() {
  // A native fragment jump would expose the horizon behind the closing atlas.
  history.pushState(history.state, '', landingHash || '#atlas');
  void showLocation();
}

toolClose.addEventListener('click', event => {
  if (tool.dataset.atlas !== 'open' || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  returnToLanding();
});
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !event.defaultPrevented && tool.dataset.atlas === 'open' && !document.fullscreenElement) {
    event.preventDefault();
    returnToLanding();
  }
});

const expedition = import('./landing/expedition').then(module => module.mountExpedition(film)).catch(() => {});
let hasDiscovery = false;
const preload = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    if (entry.target.id === 'intelligence-island') {
      preload.unobserve(entry.target);
      void Promise.all([expedition, import('./landing/Intelligence')])
        .then(([, module]) => module.mountIntelligence(entry.target as HTMLElement, lang)).catch(() => {});
    } else if (!hasDiscovery) {
      hasDiscovery = true;
      for (const id of ['reef-island', 'activities-island', 'stays-island']) preload.unobserve(document.getElementById(id)!);
      void Promise.all([expedition, import('./landing/discoverRuntime')])
        .then(([, module]) => module.mountDiscovery(lang)).catch(() => {});
    }
  }
}, { rootMargin: '340px' });
for (const id of ['reef-island', 'activities-island', 'stays-island', 'intelligence-island']) {
  preload.observe(document.getElementById(id)!);
}

const menu = film.querySelector<HTMLDetailsElement>('.lc-chapter-menu')!;
menu.addEventListener('click', event => { if ((event.target as Element).closest('nav a')) menu.open = false; });
document.addEventListener('pointerdown', event => {
  if (menu.open && !menu.contains(event.target as Node)) menu.open = false;
});
menu.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.open) {
    menu.open = false;
    menu.querySelector('summary')?.focus();
  }
});

const visual = film.querySelector<HTMLElement>('[data-expedition-stage]')!;
film.addEventListener('click', event => {
  const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#/explorer"]');
  if (!link) return;
  if (!event.defaultPrevented && !event.button && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    clickedLauncher = link;
  }
  const rect = film.querySelector<HTMLElement>('[data-atlas-frame]')!.getBoundingClientRect();
  const x = innerWidth * (parseFloat(visual.style.getPropertyValue('--datum-x')) / 100 || .5);
  const y = innerHeight * (parseFloat(visual.style.getPropertyValue('--datum-y')) / 100 || .5);
  const usingStage = film.dataset.continuous === 'true';
  const edges = usingStage ? {
    top: y - innerHeight * .31, right: innerWidth - x - innerWidth * .21,
    bottom: innerHeight - y - innerHeight * .31, left: x - innerWidth * .21,
  } : {
    top: rect.top, right: innerWidth - rect.right, bottom: innerHeight - rect.bottom, left: rect.left,
  };
  const fromChart = link.classList.contains('lc-atlas-primary') && (usingStage || (rect.bottom > 0 && rect.top < innerHeight));
  for (const [edge, coordinate] of Object.entries(edges)) {
    if (fromChart) tool.style.setProperty('--atlas-enter-' + edge, Math.max(0, coordinate) + 'px');
    else tool.style.removeProperty('--atlas-enter-' + edge);
  }
});
