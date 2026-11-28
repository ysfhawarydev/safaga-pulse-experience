import { useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import type { Lang } from './types';
import './styles.css';

function ToolContent({ children }: { children: React.ReactNode }) {
  useLayoutEffect(() => {
    const heading = document.querySelector<HTMLElement>('#root h1');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }, []);
  return children;
}

export async function prepareTool(path: string, lang: Lang) {
  let content;
  if (path === '/planner') {
    const { TripPlanner } = await import('./components/TripPlanner');
    content = <TripPlanner lang={lang} />;
  } else if (path === '/explorer' || path.startsWith('/place/')) {
    const { Explorer, PlaceRoute } = await import('./ExplorerRoutes');
    content = path === '/explorer'
      ? <Explorer lang={lang} />
      : <PlaceRoute lang={lang} uid={path.slice('/place/'.length)} />;
  } else {
    content = <main className="container inner-page"><h1>{lang === 'ar' ? 'الصفحة غير موجودة' : 'Page not found'}</h1></main>;
  }

  return (host: HTMLElement) => {
    const root = createRoot(host);
    root.render(<ToolContent>{content}</ToolContent>);
    return () => root.unmount();
  };
}
