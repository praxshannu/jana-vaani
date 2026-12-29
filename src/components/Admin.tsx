// How well each department is covered and what needs a person. For the team, so in English only.
// It reads /api/sources and changes nothing: documents are approved with scripts/review.mjs.
import { ReactNode, useEffect, useState } from 'react';
import { ChevronDown, ExternalLink } from 'lucide-react';
import { AdminStatus, DepartmentStatus, SourceStatus, REASONS, COVERAGE, apiSources } from '../lib/admin';
import { formatWhen } from '../lib/when';

export default function Admin() {
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    apiSources().then(setStatus, () => setFailed(true));
  }, []);

  if (failed) return <p role="alert" className="p-6 text-demo">The source status could not be loaded. Reload the page to try again.</p>;
  if (!status) return <p className="p-6 text-muted">Loading the source status</p>;
  const { summary: s, departments, changes, failures, review, outdated, candidates, runs } = status;
  const facts: [string, string][] = [
    ['Departments with official text', `${s.covered} of ${s.departments}`],
    ['Documents used in answers', `${s.usable} of ${s.documents}`],
    ['Sources read by the job', `${s.automatic} of ${s.sources}`],
    ['Sources failing now', String(s.failing)],
  ];

  return (
    <div className="space-y-10 p-4 lg:p-8">
      <section aria-labelledby="health">
        <h2 id="health" className="heading">Sources and collection</h2>
        <p className="text-muted">Last successful update: {status.lastUpdated ? formatWhen(status.lastUpdated) : 'not yet'}</p>
        <dl className="mt-4 grid gap-x-8 border-y border-line sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-4 border-b border-line py-2 last:border-b-0 sm:[&:nth-last-child(2)]:border-b-0">
              <dt>{label}</dt>
              <dd className="shrink-0 font-bold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {runs[0] && (
          <p className="mt-3 text-[16px] text-muted">
            Last run: {runs[0].added} new, {runs[0].changed} changed, {runs[0].gone} gone, {runs[0].failed} of {runs[0].sites} sources failed.
          </p>
        )}
      </section>

      <section aria-labelledby="departments">
        <h2 id="departments" className="heading">Departments</h2>
        <p className="text-muted">“Has text” means some official text is held, not that every rule is covered.</p>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {departments.map((d) => <Department key={d.code} department={d} />)}
        </ul>
      </section>

      <List title="Needs a person" count={review.length} none="Nothing is waiting." lead="Read it, then run: node scripts/review.mjs approve <id>">
        {review.map((r) => (
          <Item key={r.url} title={r.title} url={r.url} detail={`${REASONS[r.reason] ?? r.reason}. ${r.blocking ? 'Not used in answers' : 'The rest is used in answers'}.`} tag={r.id ?? undefined} />
        ))}
      </List>

      <List title="Failed" count={failures.length} none="Every source could be read.">
        {failures.map((f) => (
          <Item key={f.url} title={f.url.replace(/^https:\/\//, '')} url={f.url} detail={`${f.error}. Tried ${f.attempts} ${f.attempts === 1 ? 'time' : 'times'}.`} tag={f.department} />
        ))}
      </List>

      <List title="New and changed" count={changes.length} none="Nothing has changed yet.">
        {changes.map((c) => (
          <Item key={`${c.id} ${c.version} ${c.kind}`} title={c.title} url={c.url} detail={`${c.kind === 'new' ? 'New' : c.kind === 'gone' ? 'No longer online' : `Changed to version ${c.version}${c.figuresChanged ? ', with different figures' : ''}`} on ${formatWhen(c.on)}`} tag={c.department} />
        ))}
      </List>

      <List title="Outdated" count={outdated.length} none="Nothing is out of date.">
        {outdated.map((o) => (
          <Item key={o.id} title={o.title} url={o.url} detail={`${REASONS[o.why] ?? o.why}. Last checked ${o.checkedOn}.`} tag={o.department} />
        ))}
      </List>

      <List title="Official sites we could add" count={candidates.length} none="No new sites were seen." lead="Named on pages we read. Check the owner, then add it to data/watchlist.json.">
        {candidates.map((c) => <Item key={c.host} title={c.host} url={`https://${c.host}/`} detail={`Seen on ${c.seenOn.replace(/^https:\/\//, '')}`} />)}
      </List>
    </div>
  );
}

function Department({ department: d }: { department: DepartmentStatus }) {
  const [open, setOpen] = useState(false);
  const { label, className } = COVERAGE[d.coverage];
  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left hover:bg-brand-soft">
        <span className="min-w-0 flex-1 leading-snug">
          <span className="block font-bold">{d.name}</span>
          <span className="block text-[16px] text-muted">
            {d.usable} {d.usable === 1 ? 'document' : 'documents'}, {d.sources.length} {d.sources.length === 1 ? 'source' : 'sources'}
            {d.lastSuccess && `, read ${formatWhen(d.lastSuccess)}`}
          </span>
        </span>
        <span className={`shrink-0 rounded-md px-2 text-[16px] ${className}`}>{label}</span>
        <ChevronDown size={20} className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <ul className="space-y-3 pb-4 pl-4">
          {d.sources.map((source) => <Source key={source.url} source={source} />)}
          {!d.sources.length && <li className="text-muted">Saved by hand, with no listed source.</li>}
        </ul>
      )}
    </li>
  );
}

function Source({ source: s }: { source: SourceStatus }) {
  const state = s.manual ? `By hand: ${s.reason}` : s.error ? `Failing: ${s.error}` : s.lastSuccess ? `Read ${formatWhen(s.lastSuccess)}` : 'Not read yet';
  return (
    <li className="break-words">
      <a href={s.url} target="_blank" rel="noreferrer" className="font-bold text-brand underline">{s.name}</a>
      <span className="block text-[16px] text-muted">{s.owner} ({s.jurisdiction})</span>
      <span className={`block text-[16px] ${s.error ? 'text-demo' : ''}`}>{state}</span>
    </li>
  );
}

const FIRST = 8;
function List({ title, count, none, lead, children }: { title: string; count: number; none: string; lead?: string; children: ReactNode[] }) {
  const [all, setAll] = useState(false);
  return (
    <section>
      <h2 className="heading">{title} <span className="text-[18px] font-normal text-muted tabular-nums">{count}</span></h2>
      {count ? lead && <p className="text-[16px] text-muted">{lead}</p> : <p className="text-muted">{none}</p>}
      <ul className="mt-2 divide-y divide-line">{all ? children : children.slice(0, FIRST)}</ul>
      {count > FIRST && (
        <button type="button" onClick={() => setAll(!all)} className="secondary mt-3">{all ? 'Show less' : `Show all ${count}`}</button>
      )}
    </section>
  );
}

function Item({ title, url, detail, tag }: { title: string; url: string; detail: string; tag?: string | null }) {
  return (
    <li className="flex items-start gap-3 py-2">
      <span className="min-w-0 flex-1 break-words leading-snug">
        {title}
        <span className="block text-[16px] text-muted">{detail}{tag && ` · ${tag}`}</span>
      </span>
      <a href={url} target="_blank" rel="noreferrer" aria-label={`Open ${title}`} className="flex size-12 shrink-0 items-center justify-center text-brand">
        <ExternalLink size={20} aria-hidden />
      </a>
    </li>
  );
}
