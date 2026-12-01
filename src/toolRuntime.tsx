import { translate } from './locales';
import { useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import type { Lang } from './types';
import './styles.css';

function ToolContent({ children, active, host }: { children: React.ReactNode; active: boolean; host: HTMLElement }) {
  useLayoutEffect(() => {
    if (!active) return;
    const heading = host.querySelector<HTMLElement>('h1');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }, [active, host]);
  return children;
}

export async function prepareTool(path: string, lang: Lang) {
  let content: (active: boolean, place?: string) => React.ReactNode;
  if (path === '/planner') {
    const { TripPlanner } = await import('./components/TripPlanner');
    content = () => <TripPlanner lang={lang} />;
  } else if (path === '/explorer' || path.startsWith('/place/')) {
    const { Explorer, PlaceRoute } = await import('./ExplorerRoutes');
    content = (active, place) => path === '/explorer'
      ? <Explorer lang={lang} active={active} landingPlace={place} />
      : <PlaceRoute lang={lang} uid={path.slice('/place/'.length)} />;
  } else {
    content = () => <main className="container inner-page"><h1>{translate(lang, 'Page not found', 'الصفحة غير موجودة')}</h1></main>;
  }

  return (host: HTMLElement, place?: string) => {
    const surface = document.createElement('div');
    host.append(surface);
    const root = createRoot(surface);
    const activate = (active: boolean, selectedPlace?: string) => {
      surface.hidden = !active;
      root.render(<ToolContent active={active} host={surface}>{content(active, selectedPlace)}</ToolContent>);
    };
    activate(true, place);
    return { activate, dispose: () => { root.unmount(); surface.remove(); } };
  };
}
