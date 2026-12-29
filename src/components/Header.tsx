// The title, the language switch and the page tabs (PRD section 9 keeps title then language).
import { BookOpen, Compass, FileText, MessageCircle } from 'lucide-react';
import type { Copy } from '../lib/copy';
import { AppLanguage, LANGUAGES } from '../lib/janaVaani';
import { TAB_IDS, Tab } from '../lib/tabs';

const ICONS = { ask: MessageCircle, reports: FileText, explore: Compass, how: BookOpen };

interface Props {
  language: AppLanguage;
  copy: Copy;
  tab: Tab;
  onLanguage: (next: AppLanguage) => void;
  onTab: (next: Tab) => void;
}

export default function Header({ language, copy, tab, onLanguage, onTab }: Props) {
  return (
    <>
      <header className="muggu shrink-0 bg-brand-deep px-4 pt-3 pb-3 text-white lg:flex lg:items-center lg:justify-between lg:px-8">
        <div>
          <h1 className="display text-[24px] leading-tight">జనవాణి · Jana Vaani</h1>
          <p className="text-[16px] leading-snug text-white/85 max-sm:hidden">{copy.tagline}</p>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-1 rounded-2xl bg-black/25 p-1 lg:mt-0 lg:w-[440px]" role="group" aria-label="Language">
          {LANGUAGES.map(({ code, label }) => (
            <button
              key={code}
              type="button"
              aria-pressed={language === code}
              onClick={() => onLanguage(code)}
              className="min-h-12 min-w-0 rounded-xl aria-pressed:bg-white aria-pressed:font-bold aria-pressed:text-brand"
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <nav className="grid shrink-0 grid-cols-4 border-b border-line bg-white lg:flex lg:px-6" aria-label="Pages">
        {TAB_IDS.map((id) => {
          const Icon = ICONS[id];
          return (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => onTab(id)}
              className={`flex min-h-12 items-center justify-center gap-1.5 border-b-4 px-1 leading-tight lg:px-5 ${
                tab === id ? 'border-brand font-bold text-brand' : 'border-transparent text-muted'
              } ${id === 'ask' ? 'lg:hidden' : ''} ${id === 'reports' && tab === 'ask' ? 'lg:border-brand lg:font-bold lg:text-brand' : ''}`}
            >
              <Icon size={20} className="shrink-0 max-sm:hidden" aria-hidden />
              {copy.tabs[id]}
            </button>
          );
        })}
      </nav>
    </>
  );
}
