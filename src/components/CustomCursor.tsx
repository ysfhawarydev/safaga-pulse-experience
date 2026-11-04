import { useEffect, useRef } from 'react';

/** Decorative pointer follower. Keeps the native cursor for accessibility. */
export function CustomCursor() {
  const ring = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const enabled = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    if (!enabled.matches) return;
    let frame = 0;
    let x = -100;
    let y = -100;
    let interactive = false;
    const draw = () => {
      frame = 0;
      const ringElement = ring.current;
      const dotElement = dot.current;
      if (!ringElement || !dotElement) return;
      ringElement.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${interactive ? 1.32 : 1})`;
      dotElement.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      x = event.clientX;
      y = event.clientY;
      const target = event.target;
      interactive = target instanceof Element && Boolean(target.closest('a, button, input, select, textarea, [role="button"]'));
      ring.current?.classList.toggle('is-interactive', interactive);
      ring.current?.classList.add('is-visible');
      dot.current?.classList.add('is-visible');
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const leave = () => {
      ring.current?.classList.remove('is-visible');
      dot.current?.classList.remove('is-visible');
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', leave);
    window.addEventListener('blur', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', leave);
      window.removeEventListener('blur', leave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return <div className="atlas-cursor-layer" aria-hidden="true"><div ref={ring} className="atlas-cursor-ring" /><div ref={dot} className="atlas-cursor-dot" /></div>;
}
