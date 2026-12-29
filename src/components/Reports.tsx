// Government reports made simple: a list to search, and one report in seven short parts. Everything
// shown comes from /api/reports; the page adds no fact of its own.
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, ExternalLink, MessageCircleQuestion, Search, Square, Volume2 } from 'lucide-react';
import Typing from './Typing';
import places from '../../data/places.json' with { type: 'json' };
import type { Copy } from '../lib/copy';
import type { AppLanguage, Memory } from '../lib/janaVaani';
import { Report, ReportList, ReportNumber, apiReport, apiReports, byDepartment, spokenReport } from '../lib/reports';

interface Props {
  id: string | null;
  language: AppLanguage;
  copy: Copy;
  playing: boolean;
  onOpen: (id: string | null) => void;
  onAsk: (question: string, about: Memory) => void;
  onListen: (words: string) => void;
}

const FIRST = 12;
const local = (language: AppLanguage) => (language === 'tenglish' ? 'te' : language);

export default function Reports(props: Props) {
  return props.id ? <OneReport key={props.id} {...props} id={props.id} /> : <List {...props} />;
}

function List({ language, copy, onOpen }: Props) {
  const [list, setList] = useState<ReportList | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [department, setDepartment] = useState('');
  const [family, setFamily] = useState('');
  const [all, setAll] = useState(false);

  useEffect(() => {
    apiReports().then(setList).catch(() => setFailed(true));
  }, []);
  const found = useMemo(() => (list ? byDepartment(list, { department, family, query }) : []), [list, department, family, query]);

  if (failed) return <p role="alert" className="p-6 text-demo">{copy.loadFailed}</p>;
  if (!list) return <div className="p-6"><Typing label={copy.waiting} /></div>;
  const change = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setAll(false);
  };

  return (
    <div className="space-y-8 p-4 lg:p-8">
      <section aria-labelledby="reports">
        <h2 id="reports" className="heading">{copy.reportsTitle}</h2>
        <p className="text-muted">{copy.reportsLead}</p>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <label className="relative flex min-h-12 items-center gap-2 rounded-xl border border-line bg-white px-3 focus-within:border-brand sm:col-span-2">
            <Search size={20} className="shrink-0 text-muted" aria-hidden />
            <span className="sr-only">{copy.reportsSearch}</span>
            <input type="search" value={query} onChange={(e) => change(setQuery)(e.target.value)} placeholder={copy.reportsSearch} className="min-w-0 flex-1 bg-transparent py-2" />
          </label>
          <select value={department} onChange={(e) => change(setDepartment)(e.target.value)} aria-label={copy.allDepartments} className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-white px-3">
            <option value="">{copy.allDepartments}</option>
            {list.departments.map((d) => (
              <option key={d.code} value={d.code}>{local(language) === 'te' ? d.nameTe : d.name}</option>
            ))}
          </select>
          <select value={family} onChange={(e) => change(setFamily)(e.target.value)} aria-label={copy.allFamilies} className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-white px-3">
            <option value="">{copy.allFamilies}</option>
            {Object.entries(list.families).map(([key, name]) => (
              <option key={key} value={key}>{name[local(language)]}</option>
            ))}
          </select>
        </div>

        <p className="mt-3 text-[16px] text-muted" role="status">{found.length ? copy.reportCount(found.length) : copy.noReport}</p>
        <ul className="mt-2 grid gap-3 xl:grid-cols-2">
          {(all ? found : found.slice(0, FIRST)).map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => onOpen(r.id)} className="card flex h-full w-full items-start gap-3 text-left hover:border-brand">
                <span className="min-w-0 flex-1 break-words">
                  <span className="text-[16px] font-bold text-brand">
                    {list.families[r.family]?.[local(language)]}
                    {r.period && ` · ${r.period}`}
                  </span>
                  <span className="block leading-snug">{r.title}</span>
                  <span className="block text-[16px] text-muted">{r.issuer} · {r.geography}</span>
                </span>
                <ArrowUpRight size={20} className="mt-1 shrink-0 text-brand" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        {!all && found.length > FIRST && (
          <button type="button" onClick={() => setAll(true)} className="secondary mt-3 w-full">{copy.showMore} ({found.length})</button>
        )}
      </section>

      <details className="card">
        <summary className="min-h-12 cursor-pointer content-center font-bold">{copy.gapsTitle} ({list.gaps.length})</summary>
        <p className="text-[16px] text-muted">{copy.gapsLead}</p>
        <ul className="mt-2 divide-y divide-line">
          {list.gaps.map((g) => (
            <li key={g.url} className="py-2 break-words" lang="en">
              <a href={g.url} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center gap-1.5 font-bold text-brand underline">{g.name}<ExternalLink size={16} className="shrink-0" aria-hidden /></a>
              <p className="text-[16px] leading-snug text-muted">{g.reason}</p>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function OneReport({ id, language, copy, playing, onOpen, onAsk, onListen }: Props & { id: string }) {
  const [report, setReport] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);
  const [district, setDistrict] = useState('');
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let current = true; // a late reply for another language or district is dropped
    setFailed(false);
    apiReport(id, language, district).then((r) => current && setReport(r)).catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [id, language, district]);
  const loaded = report?.id;
  useEffect(() => {
    if (loaded) title.current?.focus();
  }, [loaded]);

  const back = (
    <button type="button" onClick={() => onOpen(null)} className="inline-flex min-h-12 items-center gap-2 font-bold text-brand">
      <ArrowLeft size={20} aria-hidden />
      {copy.back}
    </button>
  );
  if (failed) return <div className="p-4 lg:p-8">{back}<p role="alert" className="text-demo">{copy.loadFailed}</p></div>;
  if (!report) return <div className="p-4 lg:p-8">{back}<Typing label={copy.waiting} /></div>;
  const { parts } = copy;

  return (
    <article className="space-y-6 p-4 lg:p-8">
      <header>
        {back}
        <p className="font-bold text-brand">{report.familyName}{report.period && ` · ${report.period}`}</p>
        <h2 ref={title} tabIndex={-1} className="heading break-words outline-none">{report.title}</h2>
        <p className="mt-1 text-[16px] text-muted">
          {report.department.name} · {copy.area}: {report.geography} · {copy.published}: {report.publishedOn ?? copy.notStated} · {copy.lastChecked} {report.checkedOn}
        </p>
        <button type="button" onClick={() => onListen(spokenReport(report))} className="secondary mt-3 bg-white">
          {playing ? <Square size={20} aria-hidden /> : <Volume2 size={22} aria-hidden />}
          {playing ? copy.stopListening : copy.listenReport}
        </button>
      </header>

      <Part n={1} title={parts.says}><Lines lines={report.says} /></Part>
      <Part n={2} title={parts.matters}><Lines lines={report.matters} /></Part>

      <Part n={3} title={parts.numbers}>
        {report.family === 'survey' && (
          <label className="mb-3 block">
            <span className="block text-[16px] text-muted">{copy.yourDistrict}</span>
            <select value={district} onChange={(e) => setDistrict(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-line bg-white px-3">
              <option value="">{copy.noDistrict}</option>
              {places.districts.map(([en, te, hi]) => (
                <option key={en} value={en}>{local(language) === 'te' ? te : local(language) === 'hi' ? hi.split('|')[0].replace(/ [ज़ज]़?िल$/, '') : en}</option>
              ))}
            </select>
          </label>
        )}
        {report.numbers.length ? (
          <ul className="grid gap-3 xl:grid-cols-2">{report.numbers.map((n, i) => <Figure key={`${n.label}${n.stage}${n.year}${i}`} n={n} copy={copy} />)}</ul>
        ) : (
          <p>{copy.noNumbers}</p>
        )}
      </Part>

      <Part n={4} title={parts.changes}><Lines lines={report.changes} /></Part>
      <Part n={5} title={parts.uncertain} warn><Lines lines={report.uncertain} /></Part>

      <Part n={6} title={parts.steps}>
        <ol className="list-decimal space-y-1 pl-6">
          {report.steps.map((s) => (
            <li key={s.text}>
              {s.url ? (
                <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center gap-1.5 font-bold text-brand underline">{s.text}<ExternalLink size={18} className="shrink-0" aria-hidden /></a>
              ) : s.text}
            </li>
          ))}
        </ol>
        <button type="button" onClick={() => onAsk(copy.whichOffice, { subject: report.subject, departmentCode: report.department.code, evidence: `${report.id}#${report.source.pages[0]}` })} className="primary mt-3 w-full">
          <MessageCircleQuestion size={20} aria-hidden />
          {copy.whichOffice}
        </button>
      </Part>

      <Part n={7} title={parts.source}>
        <p className="font-bold break-words" lang="en">{report.source.title}</p>
        <p className="text-[16px] text-muted">{report.source.issuer}</p>
        <p className="mt-2 flex flex-wrap gap-2">
          {report.source.pages.map((page) => (
            <a key={page} href={`${report.source.url}#page=${page}`} target="_blank" rel="noreferrer" className="chip inline-flex items-center gap-1.5">{copy.pageShort} {page}<ExternalLink size={16} aria-hidden /></a>
          ))}
        </p>
        {!!report.quotes.length && (
          <details className="mt-3">
            <summary className="min-h-12 cursor-pointer content-center font-bold">{copy.asPrinted}</summary>
            <ul className="space-y-2">
              {report.quotes.map((q) => (
                <li key={q.text} className="border-l-4 border-line pl-3 text-[16px] leading-snug break-words">“{q.text}” <span className="text-muted">({copy.pageShort} {q.page})</span></li>
              ))}
            </ul>
          </details>
        )}
      </Part>
    </article>
  );
}

function Part({ n, title, warn = false, children }: { n: number; title: string; warn?: boolean; children: ReactNode }) {
  return (
    <section aria-labelledby={`part-${n}`} className={`card ${warn ? 'border-gold! bg-gold-soft!' : ''}`}>
      <h3 id={`part-${n}`} className="mb-2 flex items-center gap-2 text-[20px] leading-tight font-bold">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand text-[16px] text-white" aria-hidden>{n}</span>
        {title}
      </h3>
      {children}
    </section>
  );
}

const Lines = ({ lines }: { lines: string[] }) => (
  <div className="space-y-2 break-words">{lines.map((line) => <p key={line}>{line}</p>)}</div>
);

const STAGE_STYLE: Record<string, string> = { budget: 'bg-brand-soft text-brand', revised: 'bg-gold-soft text-ink', actual: 'bg-ink text-white', released: 'bg-brand-soft text-brand', paid: 'bg-ink text-white', lent: 'bg-demo-soft text-demo' };

function Figure({ n, copy }: { n: ReportNumber; copy: Copy }) {
  return (
    <li className="rounded-xl border border-line p-3">
      <p className="leading-snug break-words first-letter:uppercase">{n.label}</p>
      <p className="display text-[24px] text-brand tabular-nums">{n.amount}</p>
      {n.stageLabel && (
        <p className={`w-fit rounded-md px-2 text-[16px] ${STAGE_STYLE[n.stage ?? ''] ?? ''}`}>{n.year}{n.until && ` (${n.until})`} · {n.stageLabel}</p>
      )}
      <p className="mt-1 text-[16px] leading-snug text-muted">{n.meaning}</p>
      <a href={n.url} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center gap-1 text-[16px] text-brand underline">{copy.pageShort} {n.page}<ExternalLink size={16} aria-hidden /></a>
    </li>
  );
}
