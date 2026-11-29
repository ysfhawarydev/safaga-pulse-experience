import { createTerrain, geographicPoint, loadTerrain, project, smooth } from './terrain';

const landmarks = {
  sea: geographicPoint(34.035, 26.81),
  soma: geographicPoint(33.969, 26.839),
  safaga: geographicPoint(33.941, 26.761),
  desert: geographicPoint(33.775, 26.782, .75),
};

export function mountExpedition(section: HTMLElement) {
  const stage = section.querySelector<HTMLElement>('.expedition-stage')!;
  const canvas = stage.querySelector<HTMLCanvasElement>('canvas')!;
  const stillRelief = section.querySelector<HTMLElement>('.expedition-static')!;
  const labels = [...stage.querySelectorAll<HTMLElement>('[data-geo]')];
  const film = section.closest<HTMLElement>('.film')!;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const lowPower = navigator.hardwareConcurrency <= 4
    || (navigator as Navigator & { deviceMemory?: number }).deviceMemory === 2;
  let gl: WebGL2RenderingContext | null = null;
  let scene: ReturnType<typeof createTerrain> | undefined;
  let images: Awaited<ReturnType<typeof loadTerrain>> | undefined;
  let frame = 0;
  let visible = false;
  let failed = false;
  let loading = false;
  let previous = { progress: -1, width: 0, height: 0 };
  let meshCompact = false;

  function useStill() {
    cancelAnimationFrame(frame);
    frame = 0;
    delete section.dataset.render;
    delete section.dataset.view;
    stillRelief.removeAttribute('aria-hidden');
    scene?.dispose();
    scene = undefined;
    previous = { progress: -1, width: 0, height: 0 };
  }

  function draw() {
    frame = 0;
    if (!scene || film.inert || film.hidden || document.hidden || !visible) return;
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;
    const top = section.getBoundingClientRect().top;
    const range = section.offsetHeight - height;
    const progress = Math.min(1, Math.max(0, range > 0 ? -top / range : 0));
    if (previous.progress === progress && previous.width === width && previous.height === height) return;
    previous = { progress, width, height };
    const dpr = Math.min(devicePixelRatio, width <= 810 ? 1.65 : 1.5, lowPower ? 1 : Infinity,
      Math.sqrt((lowPower ? 930_000 : 2_350_000) / (width * height)));
    const bufferWidth = Math.round(width * dpr);
    const bufferHeight = Math.round(height * dpr);
    if (canvas.width !== bufferWidth) canvas.width = bufferWidth;
    if (canvas.height !== bufferHeight) canvas.height = bufferHeight;
    const camera = scene.draw(progress, width, height);
    const intro = smooth(.17, .49, progress);
    const relief = smooth(.5, .83, progress);
    stage.style.setProperty('--progress', progress.toFixed(4));
    stage.style.setProperty('--atmosphere', smooth(.34, .97, progress).toFixed(4));
    stage.style.setProperty('--intro-opacity', (1 - intro).toFixed(4));
    stage.style.setProperty('--intro-offset', `${-intro * 15}px`);
    stage.style.setProperty('--relief-opacity', relief.toFixed(4));
    stage.style.setProperty('--relief-offset', `${(1 - relief) * 14}px`);
    section.dataset.view = progress >= .94 ? 'relief' : 'chart';

    const center = geographicPoint(33.94, 26.75);
    const a = project(camera, center, width, height);
    const b = project(camera, geographicPoint(33.94, 26.77), width, height);
    stage.style.setProperty('--north', `${Math.atan2(b.x - a.x, a.y - b.y) * 180 / Math.PI}deg`);
    const rtl = document.documentElement.dir === 'rtl';
    for (const label of labels) {
      const key = label.dataset.geo as keyof typeof landmarks;
      const { x, y, depth } = project(camera, landmarks[key], width, height);
      const overCopy = width <= 810 ? y > height * .49 : (rtl ? x > width * .57 : x < width * .49)
        && y > height * .23 && y < height * .77;
      const copyArea = overCopy && (intro < .95 || relief > .05);
      const available = !copyArea && depth > 0 && x > width * .042 && x + label.offsetWidth < width * .963
        && y > height * .14 && y < height * .82;
      label.style.setProperty('--map-x', `${x.toFixed(2)}px`);
      label.style.setProperty('--map-y', `${y.toFixed(2)}px`);
      label.style.opacity = available ? String(1 - smooth(.64, .94, progress)) : '0';
    }
  }

  function schedule() {
    if (scene && !frame && visible && !film.inert && !film.hidden && !document.hidden) {
      frame = requestAnimationFrame(draw);
    }
  }

  async function activate() {
    if (failed || loading || !visible || film.inert || document.hidden || motion.matches) return;
    const compact = lowPower || stage.clientWidth <= 810;
    if (scene && compact === meshCompact) {
      schedule();
      return;
    }
    loading = true;
    try {
      gl ??= canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' });
      if (!gl) {
        failed = true;
        return;
      }
      images ??= await loadTerrain();
      if (!visible || film.inert || document.hidden || motion.matches || gl.isContextLost()) return;
      scene?.dispose();
      scene = createTerrain(gl, images, compact);
      meshCompact = compact;
      section.dataset.render = 'live';
      stillRelief.setAttribute('aria-hidden', 'true');
      // Resolve a native fragment jump again after replacing the static layout.
      if (location.hash === '#shore' || location.hash === '#reef' || location.hash === '#atlas') {
        document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
      }
      schedule();
    } catch {
      failed = true;
      useStill();
    } finally {
      loading = false;
    }
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) void activate();
  }).observe(stage);
  new ResizeObserver(() => { if (visible) void activate(); }).observe(stage);
  new MutationObserver(() => { if (visible) void activate(); }).observe(film, {
    attributes: true, attributeFilter: ['inert', 'hidden'],
  });
  window.addEventListener('scroll', schedule, { passive: true });
  document.addEventListener('visibilitychange', () => void activate());
  motion.addEventListener('change', () => {
    if (motion.matches) useStill();
    else void activate();
  });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    useStill();
  });
  canvas.addEventListener('webglcontextrestored', () => void activate());
}
