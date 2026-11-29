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
let atlas: ((active: boolean, place?: string) => void) | undefined;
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
  const place = immersive ? new URLSearchParams(hash.split('?')[1]).get('place') ?? undefined : undefined;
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

const starts = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const section = entry.target as HTMLElement;
    starts.unobserve(section);
    if (section.dataset.terrain) {
      void import('./landing/expedition').then(module => module.mountExpedition(section)).catch(() => {});
    }
    if (section.dataset.water) {
      void import('./landing/water').then(module => module.mountWater(section, section.dataset.water === 'reef')).catch(() => {});
    }
    if (section.id === 'intelligence-island') {
      void import('./landing/Intelligence').then(module => module.mountIntelligence(section, lang)).catch(() => {});
    }
  }
}, { rootMargin:'240px' });

let discoveryRequested = false;
for (const host of film.querySelectorAll<HTMLElement>('[data-terrain], [data-water], #intelligence-island')) starts.observe(host);
// Deep links to activities and stays can land beyond the first discovery island.
const discover = new IntersectionObserver(entries => {
  if (discoveryRequested || !entries.some(entry => entry.isIntersecting)) return;
  discoveryRequested = true;
  discover.disconnect();
  void import('./landing/discoverRuntime').then(module => module.mountDiscovery(lang)).catch(() => {});
}, { rootMargin:'340px' });
for (const id of ['reef-island','activities-island','stays-island']) discover.observe(document.getElementById(id)!);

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

const ending = film.querySelector<HTMLElement>('[data-ending]')!;
const atlasChapter = film.querySelector<HTMLElement>('[data-atlas-chapter]')!;
const atlasFrame = atlasChapter.querySelector<HTMLElement>('[data-atlas-frame]')!;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const visible = new Set<Element>();
let scrollFrame = 0;
function updateChapterMotion() {
  scrollFrame = 0;
  if (motion.matches || film.inert || film.hidden) return;
  for (const element of [atlasChapter, ending]) {
    if (!visible.has(element)) continue;
    const {top,height} = element.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, (innerHeight - top) / (innerHeight + height * .37)));
    element.style.setProperty('--chapter-progress', p.toFixed(4));
  }
}
function scheduleChapterMotion() { if (!scrollFrame && visible.size) scrollFrame = requestAnimationFrame(updateChapterMotion); }
const trackChapters = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) visible.add(entry.target);
    else visible.delete(entry.target);
  }
  scheduleChapterMotion();
});
for (const element of [atlasChapter, ending]) trackChapters.observe(element);
window.addEventListener('scroll', scheduleChapterMotion, { passive:true });
window.addEventListener('resize', scheduleChapterMotion, { passive:true });
motion.addEventListener('change', scheduleChapterMotion);
ending.addEventListener('pointermove', event => {
  if (!motion.matches) ending.style.setProperty('--ending-x', `${event.clientX / innerWidth * 100}%`);
},{ passive:true });
ending.addEventListener('pointerleave', () => ending.style.removeProperty('--ending-x'));
film.addEventListener('click', event => {
  const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#/explorer"]');
  if (!link) return;
  const rect = atlasFrame.getBoundingClientRect();
  const fromChart = link.classList.contains('lc-atlas-primary') && rect.bottom > 0 && rect.top < innerHeight;
  for (const [edge, coordinate] of Object.entries({
    top: Math.max(0, rect.top), right: Math.max(0, innerWidth - rect.right),
    bottom: Math.max(0, innerHeight - rect.bottom), left: Math.max(0, rect.left),
  })) {
    if (fromChart) tool.style.setProperty('--atlas-enter-' + edge, coordinate + 'px');
    else tool.style.removeProperty('--atlas-enter-' + edge);
  }
});
