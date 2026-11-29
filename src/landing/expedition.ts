import { createTerrain, geographicPoint, loadTerrain, project } from './terrain';

const landmarks = {
  soma: geographicPoint(33.969, 26.839),
  safaga: geographicPoint(33.941, 26.761),
  sea: geographicPoint(34.035, 26.81),
  ridge: geographicPoint(33.77, 26.77, 1.13),
};
let terrainAssets: ReturnType<typeof loadTerrain> | undefined;

export function mountExpedition(section: HTMLElement) {
  const stage = section.querySelector<HTMLElement>('[data-stage]')!;
  const surface = section.querySelector<HTMLElement>('[data-terrain-frame]')!;
  const canvas = surface.querySelector('canvas')!;
  const controls = section.querySelector<HTMLElement>('.lc-geo-controls');
  const buttons = [...(controls?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
  const labels = [...surface.querySelectorAll<HTMLElement>('[data-landmark]')];
  const film = section.closest<HTMLElement>('.film')!;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const lowPower = navigator.hardwareConcurrency <= 4;
  const desert = section.dataset.terrain === 'desert';
  let gl: WebGL2RenderingContext | null = null;
  let scene: ReturnType<typeof createTerrain> | undefined;
  let frame = 0;
  let visible = false;
  let failed = false;
  let loading = false;
  let compactMesh = false;
  let previous = { p: -1, width: 0, height: 0 };

  function useStill() {
    cancelAnimationFrame(frame);
    frame = 0;
    delete section.dataset.render;
    scene?.dispose();
    scene = undefined;
    previous = { p: -1, width: 0, height: 0 };
  }

  const active = () => !film.inert && !film.hidden && !document.hidden && visible && !motion.matches;
  function draw() {
    frame = 0;
    if (!active()) return;
    const width = surface.clientWidth;
    const height = surface.clientHeight;
    if (!width || !height) return;
    const range = section.offsetHeight - stage.offsetHeight;
    const p = Math.min(1, Math.max(0, -section.getBoundingClientRect().top / Math.max(1, range)));
    if (previous.p === p && previous.width === width && previous.height === height) return;
    previous = { p, width, height };
    section.style.setProperty('--terrain-progress', p.toFixed(4));
    section.dataset.progress = p.toFixed(4);
    if (controls) controls.hidden = false;
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String((p >= .5) === (button.dataset.terrainJump === '1')));
    }
    if (!scene) return;
    const budget = lowPower ? 580_000 : 1_260_000;
    const dpr = Math.min(devicePixelRatio, 1.4, Math.sqrt(budget / (width * height)));
    const bufferWidth = Math.round(width * dpr), bufferHeight = Math.round(height * dpr);
    if (canvas.width !== bufferWidth) canvas.width = bufferWidth;
    if (canvas.height !== bufferHeight) canvas.height = bufferHeight;
    const camera = scene.draw(p, width, height);
    section.dataset.render = 'live';
    for (const label of labels) {
      const { x, y, depth } = project(camera, landmarks[label.dataset.landmark as keyof typeof landmarks], width, height);
      label.style.left = `${x.toFixed(2)}px`;
      label.style.top = `${y.toFixed(2)}px`;
      label.style.opacity = depth > 0 && x > 12 && x + label.offsetWidth < width - 14 && y > 20 && y < height - 45 ? '1' : '0';
    }
  }

  function schedule() {
    if (!frame && active()) frame = requestAnimationFrame(draw);
  }

  async function activate() {
    if (!active()) return;
    schedule();
    if (failed || loading) return;
    const compact = lowPower || surface.clientWidth <= 810;
    if (scene && compact === compactMesh) { schedule(); return; }
    loading = true;
    try {
      gl ??= canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' });
      if (!gl) { failed = true; return; }
      terrainAssets ??= loadTerrain().catch(error => { terrainAssets = undefined; throw error; });
      const images = await terrainAssets;
      if (!active() || gl.isContextLost()) return;
      scene?.dispose();
      scene = createTerrain(gl, images, compact, desert ? 'desert' : 'coast');
      compactMesh = compact;
      previous.p = -1;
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
  },{ rootMargin:'70px' }).observe(surface);
  new ResizeObserver(() => { if (visible) void activate(); }).observe(surface);
  new MutationObserver(() => { if (visible) void activate(); }).observe(film, {
    attributes: true, attributeFilter: ['inert', 'hidden'],
  });
  window.addEventListener('scroll', schedule, { passive: true });
  document.addEventListener('visibilitychange', () => void activate());
  motion.addEventListener('change', () => {
    if (motion.matches) { useStill(); if (controls) controls.hidden = true; }
    else void activate();
  });
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); useStill(); });
  canvas.addEventListener('webglcontextrestored', () => void activate());
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const top = scrollY + section.getBoundingClientRect().top;
      const target = top + Number(button.dataset.terrainJump) * (section.offsetHeight - stage.offsetHeight);
      window.scrollTo({ top: target, behavior: 'instant' });
    });
  }
}
