// Explains the answering steps. The examples are checked against the backend in test/explore.test.js.
import { useState } from 'react';
import { ArrowRight, Check, ListChecks } from 'lucide-react';
import watchlist from '../../data/watchlist.json';
import { AI_STEPS, JOURNEYS, STEPS, Step } from '../lib/examples';
import type { Copy } from '../lib/copy';
import { siteCount } from '../lib/sites';
import { formatWhen } from '../lib/when';

export default function HowItWorks({ copy, lastUpdated, onStart, onSources }: { copy: Copy; lastUpdated: string | null; onStart: () => void; onSources: () => void }) {
  const [id, setId] = useState<(typeof JOURNEYS)[number]['id']>('road');
  const journey = JOURNEYS.find((j) => j.id === id)!;
  const path: readonly Step[] = journey.path;

  return (
    <div className="space-y-10 p-4 lg:p-8">
      <section className="muggu overflow-hidden rounded-3xl bg-brand-deep p-6 text-white lg:p-10">
        <h2 className="display max-w-[18ch] text-[34px] leading-tight lg:text-[46px]">{copy.howTitle}</h2>
        <p className="mt-3 max-w-[52ch] text-white/90">{copy.howLead}</p>
        <button type="button" onClick={onStart} className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-xl bg-gold px-5 font-bold text-ink lg:hidden">
          {copy.startAsking}
          <ArrowRight size={20} aria-hidden />
        </button>
      </section>

      <section aria-labelledby="follow">
        <h2 id="follow" className="heading">{copy.followTitle}</h2>
        <p className="text-muted">{copy.followLead}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {JOURNEYS.map((j) => (
            <button key={j.id} type="button" aria-pressed={id === j.id} onClick={() => setId(j.id)} className="chip">
              {j.question}
            </button>
          ))}
        </div>

        <ol className="mt-5">
          {STEPS.map((step, index) => {
            const on = path.includes(step);
            const [title, detail] = copy.steps[step];
            const ai = AI_STEPS.includes(step);
            return (
              <li key={step} className="relative flex gap-4 pb-3 last:pb-0">
                {index < STEPS.length - 1 && <span aria-hidden className={`absolute top-10 bottom-0 left-[19px] w-0.5 ${on ? 'bg-brand' : 'bg-line'}`} />}
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                    !on ? 'border-line bg-white text-muted' : ai ? 'border-gold bg-gold text-ink' : 'border-brand bg-brand text-white'
                  }`}
                >
                  {on ? <Check size={20} aria-hidden /> : <span aria-hidden>{index + 1}</span>}
                </span>
                <div className={`card min-w-0 flex-1 transition-opacity ${on ? '' : 'border-dashed! shadow-none! opacity-70'}`}>
                  <p className="flex flex-wrap items-center justify-between gap-x-3 font-bold">
                    {title}
                    <span className={`rounded-full px-3 text-[16px] ${!on ? 'text-muted' : ai ? 'bg-gold-soft' : 'bg-brand-soft'}`}>
                      {!on ? copy.skipped : ai ? copy.usesAi : copy.code}
                    </span>
                  </p>
                  <p className="text-[16px] leading-snug">{detail}</p>
                </div>
              </li>
            );
          })}
        </ol>
        <p className="mt-4 rounded-2xl bg-brand-soft p-4" role="status">
          <strong>{journey.aiCalls ? copy.aiCalls(journey.aiCalls) : copy.noAi}.</strong> {copy.outcomes[journey.id]}
        </p>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="card" aria-labelledby="fresh">
          <h2 id="fresh" className="heading">{copy.freshTitle}</h2>
          <p>{copy.fresh(siteCount(watchlist))}</p>
          <p className="mt-2 text-muted">
            {copy.updated}: {lastUpdated ? formatWhen(lastUpdated) : copy.notYet}
          </p>
          <button type="button" onClick={onSources} className="secondary mt-3">
            <ListChecks size={20} aria-hidden />
            {copy.seeSources}
          </button>
        </section>
        <section className="card" aria-labelledby="limits">
          <h2 id="limits" className="heading">{copy.limitsTitle}</h2>
          <ul className="list-disc space-y-1 pl-5">
            {copy.limits.map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
