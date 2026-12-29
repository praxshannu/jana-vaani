// Browse the village plan, the departments and the latest notices. Loaded only when opened.
import { useMemo, useRef, useState } from 'react';
import { ArrowUpRight, ExternalLink, MessageCircleQuestion, Search } from 'lucide-react';
import { AppLanguage, formatInr } from '../lib/janaVaani';
import { SECTOR_QUESTIONS } from '../lib/examples';
import { DEPARTMENTS, RELEASES, SECTORS, WORKS, Work, total } from '../lib/explore';
import { spendingChecked } from '../lib/checked';
import type { Copy } from '../lib/copy';

interface Props {
  language: AppLanguage;
  copy: Copy;
  onAsk: (question: string) => void;
  onDraft: (text: string) => void;
}

const FIRST = 8;
const LARGEST = Math.max(...SECTORS.map((s) => Math.max(s.planned ?? 0, s.spent ?? 0)));

export default function Explore({ language, copy, onAsk, onDraft }: Props) {
  const [sector, setSector] = useState('');
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [problem, setProblem] = useState('');
  const [allSectors, setAllSectors] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const telugu = language === 'te';

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return WORKS.filter((w) => (!sector || w.sector === sector) && (!q || `${w.title} ${w.titleTe ?? ''} ${w.sector}`.toLowerCase().includes(q))).sort(
      (a, b) => (b.planned ?? 0) - (a.planned ?? 0)
    );
  }, [sector, query]);

  const departments = useMemo(() => {
    const q = problem.trim().toLowerCase();
    if (!q) return DEPARTMENTS;
    return DEPARTMENTS.filter((d) => `${d.name} ${d.nameTe} ${d.examples.join(' ')}`.toLowerCase().includes(q));
  }, [problem]);

  const pickSector = (name: string) => {
    setSector(name === sector ? '' : name);
    setShowAll(false);
    if (name !== sector) list.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const tiles = [
    [copy.works, String(WORKS.length)],
    [copy.planned, formatInr(total(WORKS.map((w) => w.planned)) ?? 0)],
    [copy.spent, formatInr(total(WORKS.map((w) => w.spent)) ?? 0)],
    [copy.withSpending, `${WORKS.filter((w) => w.spent !== null).length} / ${WORKS.length}`],
  ];

  return (
    <div className="space-y-10 p-4 lg:p-8">
      <section aria-labelledby="village">
        <h2 id="village" className="heading">{copy.villageTitle}</h2>
        <p className="text-muted">{copy.villageLead}</p>
        {WORKS.some((w) => w.isDemo) && (
          <p className="mt-3 rounded-xl bg-demo-soft px-4 py-2 text-demo">
            <strong>DEMO DATA.</strong> {copy.demo}
          </p>
        )}
        <dl className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
          {tiles.map(([label, value]) => (
            <div key={label} className="card">
              <dt className="text-[16px] leading-snug text-muted">{label}</dt>
              <dd className="display text-[26px] text-brand">{value}</dd>
            </div>
          ))}
        </dl>
        {spendingChecked(WORKS) && <p className="mt-2 text-[16px] leading-snug text-muted">{copy.spent}: {copy.checked}</p>}

        <figure className="card mt-4">
          <figcaption>
            <p className="font-bold">{copy.chartTitle}</p>
            <p className="text-[16px] text-muted">{copy.chartHint}</p>
            <p className="text-[16px] leading-snug text-muted">{copy.chartNote}</p>
            {spendingChecked(WORKS) && <p className="text-[16px] leading-snug text-muted">{copy.spent}: {copy.checked}</p>}
            <p className="mt-2 flex flex-wrap gap-x-5 text-[16px]">
              <span className="flex items-center gap-2"><i className="size-3 rounded-sm bg-chart-planned" />{copy.planned}</span>
              <span className="flex items-center gap-2"><i className="size-3 rounded-sm bg-chart-spent" />{copy.spent}</span>
            </p>
          </figcaption>
          <ul className="mt-2">
            {(allSectors ? SECTORS : SECTORS.slice(0, FIRST)).map((s) => (
              <li key={s.name}>
                <button
                  type="button"
                  aria-pressed={sector === s.name}
                  onClick={() => pickSector(s.name)}
                  className="w-full rounded-lg px-2 py-2 text-left hover:bg-brand-soft aria-pressed:bg-brand-soft"
                >
                  <span className="block text-[16px] leading-snug">
                    {s.name} <span className="text-muted">({s.count})</span>
                  </span>
                  <Bar value={s.planned} color="bg-chart-planned" empty={copy.noPlanned} />
                  {s.spent !== null && <Bar value={s.spent} color="bg-chart-spent" />}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" aria-expanded={allSectors} onClick={() => setAllSectors(!allSectors)} className="secondary mt-2 w-full">
            {allSectors ? copy.showLess : `${copy.showMore} (${SECTORS.length})`}
          </button>
        </figure>

        <div ref={list} className="scroll-mt-4 pt-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <SearchBox value={query} onChange={(v) => { setQuery(v); setShowAll(false); }} label={copy.search} />
            <select
              value={sector}
              onChange={(event) => { setSector(event.target.value); setShowAll(false); }}
              aria-label={copy.all}
              className="min-h-12 rounded-xl border border-line bg-white px-3"
            >
              <option value="">{copy.all}</option>
              {SECTORS.map((s) => (
                <option key={s.name} value={s.name}>{s.name}</option>
              ))}
            </select>
          </div>

          {SECTOR_QUESTIONS[sector] && (
            <button type="button" onClick={() => onAsk(SECTOR_QUESTIONS[sector][language])} className="primary mt-3 w-full">
              <MessageCircleQuestion size={20} aria-hidden />
              {copy.askSector}
            </button>
          )}

          <p className="mt-3 text-[16px] text-muted" role="status">
            {matches.length ? `${matches.length} / ${WORKS.length}` : copy.noMatch}
          </p>
          <ul className="mt-2 grid gap-3 xl:grid-cols-2">
            {(showAll ? matches : matches.slice(0, FIRST)).map((w) => (
              <WorkCard key={w.id} work={w} copy={copy} telugu={telugu} />
            ))}
          </ul>
          {!showAll && matches.length > FIRST && (
            <button type="button" onClick={() => setShowAll(true)} className="secondary mt-3 w-full">
              {copy.showMore} ({matches.length})
            </button>
          )}
        </div>
      </section>

      <section aria-labelledby="departments">
        <h2 id="departments" className="heading">{copy.deptTitle}</h2>
        <p className="text-muted">{copy.deptLead}</p>
        <div className="mt-3 flex">
          <SearchBox value={problem} onChange={setProblem} label={copy.deptSearch} />
        </div>
        {!departments.length && <p className="mt-3 text-muted">{copy.deptNone}</p>}
        <ul className="mt-3 grid max-h-[480px] gap-3 overflow-y-auto pr-1 xl:grid-cols-2">
          {departments.map((d) => (
            <li key={d.code} className="card">
              <p className="font-bold leading-snug">{telugu ? d.nameTe : d.name}</p>
              <p className="mt-2 flex flex-wrap gap-2">
                {d.examples.map((example) => (
                  <button key={example} type="button" onClick={() => onDraft(example)} className="chip">
                    {example}
                  </button>
                ))}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="news">
        <h2 id="news" className="heading">{copy.newsTitle}</h2>
        {!RELEASES.length && <p className="text-muted">{copy.newsNone}</p>}
        <ul className="mt-3 space-y-2">
          {RELEASES.slice(0, 6).map((r) => (
            <li key={r.id}>
              <a href={r.url} target="_blank" rel="noreferrer" className="card flex items-start gap-3 hover:border-brand">
                <span className="min-w-0 flex-1 break-words">
                  <span className="block leading-snug">{r.title}</span>
                  <span className="block text-[16px] text-muted">
                    {r.issuer}
                    {r.date && ` · ${r.date}`}
                  </span>
                </span>
                <ArrowUpRight size={20} className="shrink-0 text-brand" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

// The bar takes at most 68% of the row, so the amount always fits after it.
function Bar({ value, color, empty }: { value: number | null; color: string; empty?: string }) {
  if (value === null) return <span className="block text-[16px] text-muted">{empty}</span>;
  return (
    <span className="mt-0.5 flex items-center gap-2">
      <i className={`h-3 min-w-0.5 rounded-r ${color}`} style={{ width: `${(value / LARGEST) * 68}%` }} />
      <span className="text-[16px] tabular-nums">{formatInr(value)}</span>
    </span>
  );
}

function WorkCard({ work, copy, telugu }: { work: Work; copy: Copy; telugu: boolean }) {
  return (
    <li className="card flex flex-col gap-1 break-words">
      <p className="leading-snug font-bold">{(telugu && work.titleTe) || work.title}</p>
      <p className="text-[16px] text-muted">{work.sector}</p>
      <p className="tabular-nums">
        {work.planned === null ? copy.noPlanned : `${copy.planned}: ${formatInr(work.planned)}`}
        <br />
        {work.spent === null ? <span className="text-muted">{copy.noSpent}</span> : `${copy.spent}: ${formatInr(work.spent)}`}
      </p>
      {spendingChecked([work]) && <p className="text-[16px] leading-snug text-muted">{copy.checked}</p>}
      <p className="mt-auto flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full border border-line px-3 text-[16px]">{copy.status[work.status ?? 'unknown']}</span>
        <a href={work.url} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center gap-1 text-[16px] text-brand underline">
          {copy.source}
          <ExternalLink size={16} aria-hidden />
        </a>
      </p>
    </li>
  );
}

function SearchBox({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return (
    <label className="relative flex min-h-12 flex-1 items-center gap-2 rounded-xl border border-line bg-white px-3 focus-within:border-brand">
      <Search size={20} className="shrink-0 text-muted" aria-hidden />
      <span className="sr-only">{label}</span>
      <input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={label} className="min-w-0 flex-1 bg-transparent py-2" />
    </label>
  );
}
