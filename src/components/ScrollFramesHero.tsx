import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUpLeft, Compass, MapPinned, Sparkles } from 'lucide-react';
import type { Lang } from '../types';
import { EditorialImage } from './CommonsImage';
import { sceneMedia } from '../lib/media';

export function ScrollFramesHero({ lang }: { lang: Lang }) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [active, setActive] = useState(0);
  const [progress, setProgress] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const frames = useMemo(() => ([
    {
      kicker: '01 / COAST',
      title: lang === 'ar' ? 'سفاجا من زاوية أجمل' : 'Safaga from another angle',
      text: lang === 'ar' ? 'البحر الأحمر، الساحل المفتوح، وأماكن تستحق أن تعرفها.' : 'A distinctive coast, open horizons, and places to discover.',
    },
    {
      kicker: '02 / REEF',
      title: lang === 'ar' ? 'عالم تحت سطح البحر' : 'A world beneath the surface',
      text: lang === 'ar' ? 'تجارب Diving وSnorkeling تجعل لكل رحلة طابعها الخاص.' : 'Diving and snorkeling give the coastline its own rhythm.',
    },
    {
      kicker: '03 / SOMA BAY',
      title: lang === 'ar' ? 'تفاصيل الساحل' : 'Stories along the coast',
      text: lang === 'ar' ? 'مشاهد تفتح الطريق لاكتشاف الأماكن والأنشطة.' : 'Places and experiences unfold across the shoreline.',
    },
    {
      kicker: '04 / EXPERIENCE',
      title: lang === 'ar' ? 'كل مكان له تجربة' : 'Every place has a feeling',
      text: lang === 'ar' ? 'الفنادق والطبيعة والرحلات في مشهد واحد متكامل.' : 'Stay, nature, and exploration come together.',
    },
    {
      kicker: '05 / EXPLORE',
      title: lang === 'ar' ? 'الخريطة بداية رحلتك' : 'Your journey starts with the map',
      text: lang === 'ar' ? 'افتح Interactive Map واستكشف الأماكن بالمعلومات والـ Filters.' : 'Open the interactive map and explore places with filters and details.',
    },
  ]), [lang]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMedia = () => setReducedMotion(media.matches);
    syncMedia();
    media.addEventListener('change', syncMedia);
    let frame = 0;
    const update = () => {
      frame = 0;
      if (media.matches) return;
      const rect = section.getBoundingClientRect();
      const span = Math.max(1, section.offsetHeight - window.innerHeight);
      const next = Math.min(1, Math.max(0, -rect.top / span));
      setProgress(next);
      setActive(Math.min(frames.length - 1, Math.round(next * (frames.length - 1))));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      media.removeEventListener('change', syncMedia);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [frames.length]);

  const navigate = (index: number) => {
    setActive(index);
    const section = sectionRef.current;
    if (!section || reducedMotion) return;
    const absoluteTop = window.scrollY + section.getBoundingClientRect().top;
    const travel = Math.max(0, section.offsetHeight - window.innerHeight);
    window.scrollTo({ top: absoluteTop + (travel * index / (frames.length - 1)), behavior: 'smooth' });
  };

  return (
    <section ref={sectionRef} className="scroll-frames-section cinematic-frames-section atlas-story-hero" aria-label="Safaga coast in five scenes">
      <div className="scroll-frames-sticky container atlas-story-sticky">
        <div className="scroll-frames-copy atlas-story-copy">
          <span className="eyebrow">THE RED SEA / SAFAGA</span>
          <h1>{lang === 'ar' ? 'اكتشف سفاجا، مشهد بعد مشهد.' : 'Safaga, one scene at a time.'}</h1>
          <p>{lang === 'ar' ? 'رحلة بصرية بين البحر والأنشطة والأماكن. مع كل Scroll، فصل جديد من ساحل سفاجا.' : 'Scroll through the coast, its experiences, and its most memorable perspectives.'}</p>
          <div className="scroll-frames-actions">
            <a href="#/explorer" className="button primary"><Compass size={18}/>{lang === 'ar' ? 'افتح Interactive Map' : 'Explore the map'}<ArrowUpLeft size={16}/></a>
            <a href="#/directory" className="button outline"><Sparkles size={18}/>{lang === 'ar' ? 'دليل الأماكن' : 'Explore places'}</a>
          </div>
          <div className="atlas-story-progress" aria-label={`Scene ${active + 1} of ${frames.length}`}>
            <div className="atlas-story-progress-bar" style={{ transform: `scaleX(${(active + 1) / frames.length})` }}/>
          </div>
          <div className="scroll-frames-steps atlas-story-steps" aria-label="Scenes">
            {frames.map((f, i) => <button type="button" key={f.kicker} className={active === i ? 'active' : ''} aria-current={active === i ? 'step' : undefined} onClick={() => navigate(i)}>
              <span>{f.kicker}</span><strong>{f.title}</strong>
            </button>)}
          </div>
          <div className="atlas-story-mobile-count">{String(active + 1).padStart(2, '0')} / {String(frames.length).padStart(2, '0')}</div>
        </div>
        <div className="scroll-frames-visual atlas-story-visual">
          <div className="frames-stage atlas-story-stage">
            {frames.map((f, i) => <article key={f.kicker} className={`atlas-story-frame ${active === i ? 'active' : ''}`} aria-hidden={active !== i}>
              <EditorialImage asset={sceneMedia[i]} alt={sceneMedia[i].title} creditLink className="atlas-story-photo"/>
              <div className="atlas-story-shade"/>
              <span className="atlas-story-geo"><MapPinned size={14}/> {sceneMedia[i].area}</span>
              <div className="atlas-story-caption"><small>{f.kicker}</small><h2>{f.title}</h2><p>{f.text}</p></div>
              <div className="atlas-story-scrollcue"><ArrowDown size={15}/><span>SCROLL TO EXPLORE</span></div>
            </article>)}
          </div>
        </div>
      </div>
    </section>
  );
}
