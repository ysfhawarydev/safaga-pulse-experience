import shorelineUrl from '../atlas/coastal-preview.geojson?url';
import { createTerrain, loadTerrain } from './terrain';
import { createWater } from './water';
import { chapterIds, chapterPhases, clamp, frameAt, geographicPoint, mix, project, scrollPhase, shoreline, smooth, type Vec } from './timeline';
import { selectionEvent, type MapPoint, type Selection, type SelectionChange, type SelectionId } from './scene-selection';

const chartBounds = { west: 33.70, north: 26.94, east: 33.70 + 600 / 1300,
  south: 26.94 - 630 * Math.cos(26.8 * Math.PI / 180) / 1300 };
const frameWidth = 1120;
const frameHeight = 384;
const framesPerPhase = 15;
const lastPlate = 59;
const asset = '/expedition/';
const chartCorners = [
  geographicPoint(chartBounds.west, chartBounds.north),
  geographicPoint(chartBounds.east, chartBounds.south),
];
const geo = (point: MapPoint) => geographicPoint(point[0], point[1]);

function image(src: string) {
  const node = new Image();
  node.src = src;
  return node.decode().then(() => node);
}

function webgl(alpha: boolean) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: false, alpha, powerPreference: 'low-power' });
  return context && { canvas, context };
}

export function mountExpedition(film: HTMLElement) {
  const stage = film.querySelector<HTMLElement>('[data-expedition-stage]')!;
  const canvas = stage.querySelector('canvas')!;
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) return;
  const pen = context;
  const anchors = chapterIds.map(id => document.getElementById(id)!);
  const header = film.querySelector<HTMLElement>('.lc-masthead')!;
  const chartButtons = [...film.querySelectorAll<HTMLButtonElement>('[data-terrain-jump]')];
  const contrast = matchMedia('(prefers-reduced-motion: reduce)');
  const rtl = film.dir === 'rtl' || document.dir === 'rtl';
  const locations = (JSON.parse(stage.dataset.places ?? '[]') as { chapter: 'reef' | 'activities' | 'stays'; points: MapPoint[] }[]);
  const selections: Partial<Record<SelectionId, Selection>> = {};
  let positions: number[] = [];
  let layoutDirty = true;
  let pending = 0;
  let surface: HTMLImageElement | undefined;
  let reef: HTMLImageElement | undefined;
  let chart: HTMLImageElement | undefined;
  let coast: Vec[][] = [];
  let surfaceGL: { canvas: HTMLCanvasElement; renderer: ReturnType<typeof createWater> } | undefined;
  let reefGL: typeof surfaceGL;
  let terrainGL: { canvas: HTMLCanvasElement; renderer: ReturnType<typeof createTerrain> } | undefined;
  let wantsTerrain = false;
  let gpuTerrain = false;
  let wantedReef = false;
  let requestedChart = false;
  let viewportVisible = true;
  let assetVersion = 0;
  let selectionVersion = 0;
  let surveyMode: 'chart' | 'relief' | undefined;
  let lastFrame = '';
  let paints = 0;
  let posterObserved = false;
  const plates = new Map<number, HTMLImageElement>();
  const requests = new Set<number>();
  const mask = document.createElement('canvas');
  const maskPen = mask.getContext('2d')!;
  const active = () => viewportVisible && !film.hidden && !film.inert && !document.hidden && !contrast.matches;

  function schedule() {
    if (!pending) pending = requestAnimationFrame(draw);
  }

  function loaded() { assetVersion++; schedule(); }
  function invalidateLayout() { layoutDirty = true; schedule(); }

  async function prepareWater(undersea: boolean) {
    try {
      const driver = webgl(false);
      if (!driver) return;
      const texture = undersea ? reef! : await image(asset + 'ridge-profile.png');
      const renderer = createWater(driver.context, texture, undersea);
      driver.canvas.addEventListener('webglcontextlost', () => {
        if (undersea) reefGL = undefined;
        else surfaceGL = undefined;
        loaded();
      });
      return { canvas: driver.canvas, renderer };
    } catch { return; }
  }
  function prepareSurface() {
    if (surface) return;
    const poster = film.querySelector<HTMLImageElement>('.lc-arrival .lc-picture img')!;
    if (!posterObserved) {
      poster.addEventListener('load', loaded);
      posterObserved = true;
    }
    void poster.decode().then(() => {
      surface = poster;
      loaded();
      return prepareWater(false);
    }).then(driver => { surfaceGL = driver; if (driver) loaded(); }).catch(() => {});
  }
  function prepareReef() {
    if (wantedReef) return;
    wantedReef = true;
    void image(asset + 'dive.webp').then(texture => {
      reef = texture;
      loaded();
      return prepareWater(true);
    }).then(driver => { reefGL = driver; if (driver) loaded(); }).catch(() => {});
  }
  function prepareChart() {
    if (requestedChart) return;
    requestedChart = true;
    void image(asset + 'field-chart.svg').then(texture => { chart = texture; loaded(); }).catch(() => {});
  }

  function prepareCoast() {
    if (wantsTerrain) return;
    wantsTerrain = true;
    void fetch(shorelineUrl).then(response => {
      if (!response.ok) throw new Error('Shoreline unavailable');
      return response.json();
    }).then(({ features }) => {
      // Preserve polygon rings and omit long tile edges when drawing the shoreline trace.
      coast = features.filter((feature: { properties: { layer: string } }) => feature.properties.layer === 'water')
        .flatMap((feature: { geometry: { coordinates: MapPoint[][] } }) => feature.geometry.coordinates)
        .map((ring: MapPoint[]) => ring.map(geo));
      loaded();
    }).catch(() => {});
    try {
      const driver = webgl(true);
      if (!driver) return;
      gpuTerrain = true;
      driver.canvas.addEventListener('webglcontextlost', () => {
        terrainGL = undefined;
        gpuTerrain = false;
        loaded();
      });
      void loadTerrain().then(images => {
        terrainGL = { canvas: driver.canvas, renderer: createTerrain(driver.context, images, innerWidth < 820) };
        loaded();
      }).catch(() => { gpuTerrain = false; loaded(); });
    } catch { gpuTerrain = false; }
  }

  function loadPlate(pack: number) {
    if (requests.has(pack) || pack < 0 || pack > lastPlate >> 2) return;
    requests.add(pack);
    void image(asset + 'coast/' + String(pack).padStart(2, '0') + '.webp')
      .then(texture => { plates.set(pack, texture); loaded(); }).catch(() => {});
  }
  function terrainPlates(phase: number, height: number, x: number, y: number) {
    const index = Math.min(lastPlate, phase * framesPerPhase);
    const low = Math.floor(index);
    const high = Math.ceil(index);
    const pack = low >> 2;
    for (const offset of [0, 1, -1]) loadPlate(pack + offset);
    const a = plates.get(low >> 2);
    const b = plates.get(high >> 2);
    const ratio = height / frameHeight;
    const targetWidth = frameWidth * ratio;
    const paint = (texture: HTMLImageElement, frame: number) => {
      pen.drawImage(texture, (frame % 2) * frameWidth, ((frame % 4) >> 1) * frameHeight, frameWidth, frameHeight,
        x - targetWidth / 2, y - height / 2, targetWidth, height);
    };
    if (a) paint(a, low);
    if (b && high !== low) {
      pen.save();
      pen.globalAlpha *= a ? index - low : 1;
      paint(b, high);
      pen.restore();
    }
    if (!a && !b && plates.size) {
      const nearest = [...plates.keys()].reduce((best, key) => Math.abs(key - pack) < Math.abs(best - pack) ? key : best);
      paint(plates.get(nearest)!, nearest * 4);
    }
    return !!(a && b);
  }

  function setBuffer(node: HTMLCanvasElement, width: number, height: number) {
    if (node.width !== width) node.width = width;
    if (node.height !== height) node.height = height;
  }
  function cover(target: CanvasRenderingContext2D, source: HTMLImageElement, width: number, height: number, scale = 1, y = .5) {
    const ratio = Math.max(width / source.naturalWidth, height / source.naturalHeight) * scale;
    const w = source.naturalWidth * ratio;
    const h = source.naturalHeight * ratio;
    target.drawImage(source, (width - w) / 2, (height - h) * y, w, h);
  }

  function renderReef(width: number, height: number, phase: number, x: number, y: number, bend: number) {
    const submersion = smooth(1.42, 2.02, phase) * (1 - smooth(2.34, 2.94, phase));
    if (submersion <= 0 || !reef) return;
    setBuffer(mask, width, height);
    maskPen.globalCompositeOperation = 'source-over';
    if (reefGL) {
      setBuffer(reefGL.canvas, width, height);
      reefGL.renderer.draw(width, height, phase * 3.7, y / height);
      maskPen.drawImage(reefGL.canvas, 0, 0);
    } else cover(maskPen, reef, width, height, 1.04 + .07 * submersion, .47);

    // The cut runs through the shared datum and borrows the projected shoreline's tilt.
    const line = mix(height + 50, -height * .24, submersion) + (y - height * .38) * .3;
    const diagonal = bend * (1 - submersion) * width;
    const maskGradient = maskPen.createLinearGradient(x, line - height * .045, x - diagonal * .1, line + height * .09);
    maskGradient.addColorStop(0, 'transparent');
    maskGradient.addColorStop(.4, '#0009');
    maskGradient.addColorStop(1, '#000');
    maskPen.setTransform(1, bend * (1 - submersion), 0, 1, 0, -x * bend * (1 - submersion));
    maskPen.globalCompositeOperation = 'destination-in';
    maskPen.fillStyle = maskGradient;
    maskPen.fillRect(-width, -height * 3, width * 3, height * 7);
    maskPen.resetTransform();
    pen.drawImage(mask, 0, 0);
    if (line > -50 && line < height + 30) {
      const wake = pen.createLinearGradient(0, line - 22, 0, line + 25);
      wake.addColorStop(0, '#78e6dc00');
      wake.addColorStop(.46, '#b5f5e633');
      wake.addColorStop(.52, '#d0fff465');
      wake.addColorStop(1, '#78e6dc00');
      pen.save();
      pen.transform(1, bend * (1 - submersion), 0, 1, 0, -x * bend * (1 - submersion));
      pen.fillStyle = wake;
      pen.fillRect(-5, line - 22, width + 10, 47);
      pen.restore();
    }
  }

  function draw() {
    pending = 0;
    if (!active()) {
      if (contrast.matches) delete film.dataset.continuous;
      return;
    }
    if (surface && !film.dataset.continuous) {
      film.dataset.continuous = 'true';
      const anchor = anchors.find(node => '#' + node.id === location.hash);
      if (anchor && anchor !== anchors[0]) anchor.scrollIntoView({ behavior: 'instant' });
      layoutDirty = true;
    }
    if (layoutDirty) {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      positions = anchors.map((node, index) => index === 0 ? 0 : index === anchors.length - 1 ? maxScroll :
        Math.min(maxScroll, Math.max(0, node.getBoundingClientRect().top + scrollY - header.offsetHeight)));
      layoutDirty = false;
    }
    const phase = scrollPhase(scrollY, positions);
    const viewport = stage.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio, 1.3, Math.sqrt(1_120_000 / (viewport.width * viewport.height)));
    const width = Math.round(viewport.width * scale);
    const height = Math.round(viewport.height * scale);
    if (!width || !height || !surface) return;
    const frameKey = [phase, width, height, assetVersion, selectionVersion].join('/');
    if (lastFrame === frameKey) return;
    lastFrame = frameKey;
    setBuffer(canvas, width, height);

    if (phase > .06 && phase < 4.1) prepareCoast();
    if (phase > .96 && phase < 3.2) prepareReef();
    if (phase > 3.25) { prepareCoast(); prepareChart(); }
    const frame = frameAt(phase, width, height, rtl);
    const anchorX = frame.anchorX * width;
    const anchorY = frame.anchorY * height;
    const toScreen = (point: Vec) => project(frame.terrain.camera, point, width, height);
    const sky = pen.createLinearGradient(0, 0, 0, height);
    const desert = frame.terrain.desert;
    sky.addColorStop(0, desert > .04 ? `hsl(29 30% ${20 + desert * 31}%)` : '#102e35');
    sky.addColorStop(.51, desert > .04 ? `hsl(36 37% ${29 + desert * 36}%)` : '#264b4d');
    sky.addColorStop(1, '#132e33');
    pen.fillStyle = sky;
    pen.fillRect(0, 0, width, height);
    const terrainAmount = smooth(.06, .89, phase);
    const survey = smooth(.75, 1.04, phase) * (1 - smooth(1.57, 1.83, phase));
    const chartChoice = surveyMode === 'chart' ? survey : 0;
    if (terrainAmount < .999) {
      pen.save();
      pen.globalAlpha = 1 - terrainAmount;
      if (surfaceGL) {
        setBuffer(surfaceGL.canvas, width, height);
        surfaceGL.renderer.draw(width, height, 7.5 + phase * 5, frame.anchorY);
        pen.drawImage(surfaceGL.canvas, 0, 0);
      } else {
        const zoom = 1 + Math.abs(frame.anchorY - .5) * 2.2 + terrainAmount * .08;
        const ratio = Math.max(width / surface.naturalWidth, height / surface.naturalHeight) * zoom;
        const w = surface.naturalWidth * ratio;
        const h = surface.naturalHeight * ratio;
        pen.drawImage(surface, (width - w) / 2, anchorY - h / 2, w, h);
      }
      pen.restore();
    }

    let plateReady = phase >= 4;
    if (phase > .04 && phase < 4.01) {
      pen.save();
      pen.globalAlpha = terrainAmount * (1 - smooth(3.80, 4, phase));
      if (terrainGL) {
        setBuffer(terrainGL.canvas, width, height);
        const natural = surveyMode ? mix(frame.terrain.natural, surveyMode === 'chart' ? .11 : 1, survey) : frame.terrain.natural;
        terrainGL.renderer.draw({ ...frame.terrain, natural });
        pen.drawImage(terrainGL.canvas, 0, 0);
        plateReady = true;
      } else {
        if (chartChoice > 0) pen.filter = `saturate(${1 - chartChoice * .55}) brightness(${1 - chartChoice * .22})`;
        plateReady = terrainPlates(phase, height, anchorX, anchorY);
        if (!plateReady && plates.size === 0) cover(pen, surface, width, height);
      }
      pen.restore();
    }
    const chartAmount = smooth(3.80, 4, phase);
    if (chart && chartAmount > 0) {
      const [a, b] = chartCorners.map(toScreen);
      const tint = .17 + .41 * smooth(7.35, 8, phase);
      pen.save();
      setBuffer(mask, width, height);
      maskPen.globalCompositeOperation = 'source-over';
      maskPen.fillStyle = '#9dbbb2';
      maskPen.fillRect(0, 0, width, height);
      maskPen.fillStyle = '#e5d7bb';
      maskPen.fillRect(0, 0, a.x + 2, height);
      maskPen.drawImage(chart, a.x, a.y, b.x - a.x, b.y - a.y);
      maskPen.fillStyle = `rgba(16,47,45,${tint})`;
      maskPen.fillRect(0, 0, width, height);
      pen.globalAlpha = chartAmount;
      pen.drawImage(mask, 0, 0);
      pen.restore();
    }

    const hint = toScreen(geographicPoint(33.95, 26.780));
    const bend = Math.max(-.27, Math.min(.27, (hint.y - anchorY) / Math.max(80, Math.abs(hint.x - anchorX)) * .65));
    renderReef(width, height, phase, anchorX, anchorY, bend);

    const edge = pen.createLinearGradient(0, 0, width, height);
    edge.addColorStop(0, '#07242965');
    edge.addColorStop(.5, '#092e3700');
    edge.addColorStop(1, '#07242970');
    pen.fillStyle = edge;
    pen.fillRect(0, 0, width, height);

    if (chartChoice && !terrainGL) {
      pen.save();
      pen.globalAlpha = chartChoice * .56;
      pen.strokeStyle = '#d5f1d4a3';
      pen.lineWidth = 1;
      pen.beginPath();
      for (let i = -7; i <= 7; i++) {
        const spacing = height * .086;
        const x = anchorX + i * spacing;
        const y = anchorY + i * spacing;
        pen.moveTo(x + bend * height, 0); pen.lineTo(x - bend * height, height);
        pen.moveTo(0, y - bend * anchorX); pen.lineTo(width, y + bend * (width - anchorX));
      }
      pen.stroke();
      pen.restore();
    }

    const alpha = smooth(.10, .65, phase) * (1 - .61 * smooth(1.55, 1.98, phase) * (1 - smooth(2.32, 2.92, phase)));
    pen.save();
    pen.globalAlpha = alpha;
    pen.lineWidth = Math.max(1, scale * 1.17);
    pen.strokeStyle = phase < 4 ? '#d2eee0b3' : '#e6f2ddb5';
    pen.beginPath();
    for (const ring of coast) {
      let last: Vec | undefined;
      let drawing = false;
      for (const point of ring) {
        const screen = toScreen(point);
        const continuous = last && Math.hypot(point[0] - last[0], point[2] - last[2]) < 3.1;
        if (screen.depth > .75) {
          if (continuous && drawing) pen.lineTo(screen.x, screen.y);
          else pen.moveTo(screen.x, screen.y);
          drawing = true;
        } else drawing = false;
        last = point;
      }
    }
    pen.stroke();
    pen.restore();

    function path(points: readonly MapPoint[], stroke: string, opacity: number, lineWidth: number, fill?: string) {
      if (opacity <= 0 || !points.length) return;
      pen.save();
      pen.globalAlpha = opacity;
      pen.strokeStyle = stroke;
      pen.lineWidth = lineWidth * scale;
      pen.lineJoin = 'round';
      pen.beginPath();
      points.forEach((point, i) => {
        const position = toScreen(geo(point));
        if (i) pen.lineTo(position.x, position.y);
        else pen.moveTo(position.x, position.y);
      });
      if (fill) { pen.fillStyle = fill; pen.fill(); }
      pen.stroke();
      pen.restore();
    }
    function dotAt(point: MapPoint, color: string, opacity: number, radius: number, outlined = false) {
      if (opacity <= 0) return;
      const { x, y, depth } = toScreen(geo(point));
      if (depth < .75) return;
      pen.save();
      pen.globalAlpha = opacity;
      pen.beginPath();
      pen.arc(x, y, radius * scale, 0, Math.PI * 2);
      pen.fillStyle = color;
      pen.fill();
      if (outlined) {
        pen.strokeStyle = '#e7f1dc';
        pen.lineWidth = 1.3 * scale;
        pen.stroke();
      }
      pen.restore();
    }

    const weights: Record<SelectionId, number> = {
      reef: smooth(1.56, 1.96, phase) * (1 - smooth(2.36, 2.82, phase)),
      activities: smooth(3.35, 3.96, phase) * (1 - .70 * smooth(4.58, 5.14, phase)),
      stays: smooth(4.42, 5.01, phase) * (1 - .55 * smooth(5.72, 6.1, phase)),
      intelligence: smooth(5.56, 6.0, phase) * (1 - smooth(6.77, 7.55, phase)),
    };
    for (const {chapter, points} of locations) {
      const selected = selections[chapter];
      const opacity = weights[chapter] * (1 - .5 * smooth(7.27, 8, phase));
      const color = chapter === 'stays' ? '#b87752' : '#e3f3bc';
      points.forEach(point => dotAt(point, color, opacity * .7, 2.7, true));
      if (!selected) continue;
      if (selected.related) path([selected.point, selected.related], '#ffe4ae', opacity * .8, 1.7);
      dotAt(selected.point, '#e8bc6f', opacity, 6.3, true);
    }
    const lab = selections.intelligence;
    if (lab) {
      const opacity = weights.intelligence;
      if (lab.ring) path(lab.ring, '#d5efc9', opacity * .84, 1.5, '#387a7160');
      lab.results?.forEach(point => dotAt(point, '#e9f4d2', opacity * .71, 2.35));
      if (lab.route) {
        path(lab.route, '#163f4b', opacity, 6);
        path(lab.route, '#f4cd85', opacity, 2.8);
      }
      dotAt(lab.point, '#dcaf63', opacity, 6, true);
      if (lab.related) dotAt(lab.related, '#c76c45', opacity, 5, true);
    }

    // This geographic point also anchors the photographic crop, reef cut and paper chart.
    const showDatum = smooth(.02, .19, phase);
    const { x, y } = toScreen(geo(shoreline));
    pen.save();
    pen.globalAlpha = showDatum;
    pen.translate(x, y);
    pen.strokeStyle = '#f1e9ae';
    pen.lineWidth = 1.15 * scale;
    pen.beginPath();
    pen.arc(0, 0, 9 * scale, 0, Math.PI * 2);
    pen.moveTo(-16 * scale, 0); pen.lineTo(-5 * scale, 0);
    pen.moveTo(5 * scale, 0); pen.lineTo(16 * scale, 0);
    pen.moveTo(0, -16 * scale); pen.lineTo(0, -5 * scale);
    pen.moveTo(0, 5 * scale); pen.lineTo(0, 16 * scale);
    pen.stroke();
    pen.restore();

    stage.dataset.paints = String(++paints);
    stage.dataset.phase = phase.toFixed(5);
    stage.dataset.frame = [phase, width, height, ...frame.terrain.camera.eye].map(n => n.toFixed(5)).join('/');
    stage.dataset.renderer = terrainGL ? 'webgl' : 'plates';
    stage.dataset.settled = String((plateReady || phase < .04)
      && (phase < .11 || coast.length > 0)
      && (phase < 1.43 || phase > 2.94 || !!reef)
      && (phase < 3.8 || !!chart));
    stage.style.setProperty('--datum-x', `${frame.anchorX * 100}%`);
    stage.style.setProperty('--datum-y', `${frame.anchorY * 100}%`);
    stage.style.setProperty('--datum-alpha', String(showDatum));
    film.style.setProperty('--opening-travel', String(smooth(.06, .92, phase)));
    film.style.setProperty('--journey-progress', String(phase / 8));
    for (const button of chartButtons) {
      button.parentElement!.hidden = false;
      button.setAttribute('aria-pressed', String((button.dataset.terrainJump === '1') === (surveyMode ? surveyMode === 'relief' : phase >= 1.34)));
    }
    if (!plateReady && !gpuTerrain && phase >= .04 && phase < 3.99) loadPlate(Math.floor(phase * framesPerPhase) >> 2);
  }

  const preload = new IntersectionObserver(entries => {
    if (!active()) return;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      if (entry.target.id === 'shore' || entry.target.id === 'reef') {
        prepareCoast();
        if (!gpuTerrain) {
          const key = chapterIds.indexOf(entry.target.id as typeof chapterIds[number]);
          const pack = Math.floor(chapterPhases[key] * framesPerPhase) >> 2;
          for (const offset of [-2, -1, 0, 1]) loadPlate(pack + offset);
        }
      }
      if (entry.target.id === 'shore') prepareChart();
      if (entry.target.id === 'reef') prepareReef();
      if (entry.target.id === 'activities' || entry.target.id === 'atlas') prepareChart();
    }
  }, { rootMargin: '34% 0px' });
  for (const node of anchors) if (['shore', 'reef', 'activities', 'atlas'].includes(node.id)) preload.observe(node);
  new IntersectionObserver(([entry]) => { viewportVisible = entry.isIntersecting; schedule(); }).observe(film);
  const resize = new ResizeObserver(invalidateLayout);
  resize.observe(film);
  for (const node of anchors) resize.observe(node);
  new MutationObserver(() => { if (!film.inert && !film.hidden) invalidateLayout(); })
    .observe(film, { attributes: true, attributeFilter: ['hidden', 'inert'] });
  document.addEventListener(selectionEvent, event => {
    const { chapter, selection } = (event as CustomEvent<SelectionChange>).detail;
    selections[chapter] = selection;
    selectionVersion++;
    schedule();
  });
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', invalidateLayout, { passive: true });
  contrast.addEventListener('change', () => {
    lastFrame = '';
    for (const button of chartButtons) button.parentElement!.hidden = contrast.matches;
    if (!contrast.matches) prepareSurface();
    invalidateLayout();
  });
  for (const button of chartButtons) button.addEventListener('click', () => {
    surveyMode = button.dataset.terrainJump === '1' ? 'relief' : 'chart';
    selectionVersion++;
    schedule();
  });
  if (!contrast.matches) prepareSurface();
}
