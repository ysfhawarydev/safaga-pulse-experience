import { useEffect, useRef } from 'react';
import { ArrowUpLeft, BarChart3, Compass, Layers3, MapPin, Waves } from 'lucide-react';
import type { Lang } from '../types';
import { QueryImage } from './CommonsImage';

function useParallax() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let pending = 0;
    const update = () => {
      pending = 0;
      const rect = element.getBoundingClientRect();
      if (rect.top > window.innerHeight || rect.bottom < 0) return;
      const progress = (window.innerHeight - rect.top) / (window.innerHeight + rect.height);
      element.style.setProperty('--parallax-shift', `${Math.round((progress - 0.5) * 72)}px`);
    };
    const schedule = () => { if (!pending) pending = window.requestAnimationFrame(update); };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (pending) cancelAnimationFrame(pending);
    };
  }, []);
  return ref;
}

export function ParallaxShowcase({ lang }: { lang: Lang }) {
  const ref = useParallax();
  const ar = lang === 'ar';
  return (
    <section ref={ref} className="atlas-parallax-section" aria-label={ar ? 'اكتشف ساحل سفاجا' : 'Discover the Safaga coast'}>
      <div className="atlas-parallax-photo" aria-hidden="true">
        <QueryImage query="Safaga Red Sea Egypt coastline" fallbackQueries={['Red Sea Egypt coral coast']} alt="Red Sea coastline" className="atlas-parallax-visual" />
      </div>
      <div className="atlas-parallax-scrim" />
      <div className="container atlas-parallax-content">
        <div className="atlas-parallax-main" data-reveal>
          <span className="atlas-parallax-kicker"><Waves size={16}/> RED SEA · COASTAL PULSE</span>
          <h2>{ar ? <>سفاجا ليست مجرد نقاط<br/>على <em>Map.</em></> : <>More than dots<br/>on a <em>map.</em></>}</h2>
          <p>{ar ? 'من الشواطئ إلى الأنشطة البحرية، كل مكان يصبح جزءًا من رحلة واضحة ومترابطة تجمع بين الخريطة والمحتوى والتحليل.' : 'From the shoreline to marine experiences, every place becomes part of a connected journey across maps, stories and insights.'}</p>
          <a className="atlas-parallax-cta" href="#/directory">{ar ? 'تصفح الأماكن' : 'Explore places'} <ArrowUpLeft size={19}/></a>
        </div>
        <div className="atlas-parallax-floating" data-reveal>
          <div className="atlas-parallax-icon"><Layers3 size={24}/></div>
          <strong>Spatial storytelling</strong>
          <span>{ar ? 'Interactive Map · Articles · Analytics' : 'Interactive Map · Articles · Analytics'}</span>
          <div className="atlas-parallax-pills"><span><Compass size={13}/> GIS</span><span><MapPin size={13}/> Places</span><span><BarChart3 size={13}/> Insights</span></div>
        </div>
      </div>
    </section>
  );
}
