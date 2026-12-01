import { Globe2 } from 'lucide-react';
import { languageLabels, languageNames, languages, localePath, type Lang } from '../locales';

export function LanguageMenu({ lang }: { lang: Lang }) {
  return <details className="film-language-menu">
    <summary aria-label={languageLabels[lang]}><Globe2 size={16} aria-hidden="true" />{languageNames[lang]}</summary>
    <ul>
      {languages.map(code => <li key={code}>
        <a href={localePath(code)} hrefLang={code} lang={code} aria-current={code === lang ? 'page' : undefined}
          data-locale-path={localePath(code)}>{languageNames[code]}</a>
      </li>)}
    </ul>
  </details>;
}
