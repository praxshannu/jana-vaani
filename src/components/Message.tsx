// One chat bubble with the cards under it, in the order PRD section 9 gives.
import { BookOpenText, ExternalLink, FileText, MapPin, MessageCircle, Phone, RefreshCw, Square, Volume2 } from 'lucide-react';
import { AppLanguage, ChatMessage, Amounts, ReportFigure, buildWhatsAppUrl, formatCrore, formatInr } from '../lib/janaVaani';
import type { Copy } from '../lib/copy';
import { fromEgramSwaraj } from '../lib/checked';

interface Props {
  message: ChatMessage;
  copy: Copy;
  language: AppLanguage;
  onReport: (id: string) => void;
  playing: boolean;
  onListen: (message: ChatMessage) => void;
  onRetry?: (message: ChatMessage) => void;
}

export default function Message({ message, copy, language, playing, onListen, onRetry, onReport }: Props) {
  const { role, text, amounts, sources, office, shareText, nextSteps, retry, figures, uncertainty, reportId } = message;
  if (role === 'user') {
    return (
      <p className="rise ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-md bg-brand px-4 py-2.5 break-words text-white">
        {text}
      </p>
    );
  }
  return (
    <div className="rise max-w-[94%] space-y-2.5">
      <div className="flex items-end gap-2">
        <p className="min-w-0 rounded-3xl rounded-bl-md border border-line bg-white px-4 py-2.5 break-words shadow-card">{text}</p>
        <button
          type="button"
          onClick={() => onListen(message)}
          aria-label={playing ? copy.stopListening : copy.listen}
          title={playing ? copy.stopListening : copy.listen}
          className={`flex size-12 shrink-0 items-center justify-center rounded-full border border-line text-brand hover:bg-brand-soft ${playing ? 'bg-brand-soft' : 'bg-white'}`}
        >
          {playing ? <Square size={20} aria-hidden /> : <Volume2 size={22} aria-hidden />}
        </button>
      </div>

      {retry && onRetry && (
        <button type="button" onClick={() => onRetry(message)} className="secondary bg-white">
          <RefreshCw size={18} aria-hidden />
          {copy.retry}
        </button>
      )}

      {amounts && <AmountsCard amounts={amounts} copy={copy} checked={fromEgramSwaraj(sources)} />}

      {!!figures?.length && <FiguresCard figures={figures} copy={copy} language={language} notes={uncertainty} />}

      {reportId && (
        <button type="button" onClick={() => onReport(reportId)} className="secondary w-full bg-white">
          <BookOpenText size={20} className="shrink-0" aria-hidden />
          {copy.seeReport}
        </button>
      )}

      {sources?.map((source) => (
        <div key={source.url + source.title} className="card break-words">
          {source.isDemo && <p className="mb-1 w-fit rounded-md bg-demo-soft px-2 font-bold text-demo">DEMO DATA</p>}
          <p className="flex gap-2 font-bold">
            <FileText size={20} className="mt-1 shrink-0 text-brand" aria-hidden />
            {source.title}
          </p>
          <p>{source.issuer}</p>
          <p className="text-muted">
            {copy.lastChecked} {source.checkedOn}
          </p>
          <a href={source.url} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center gap-1.5 font-bold text-brand underline">
            {copy.openSource}
            <ExternalLink size={18} aria-hidden />
          </a>
        </div>
      ))}

      {office && (
        <div className="card border-brand/50! bg-brand-soft!">
          <p className="flex gap-2 font-bold">
            <MapPin size={20} className="mt-1 shrink-0 text-brand" aria-hidden />
            {office.name}
          </p>
          <ul className="mt-1 list-disc pl-6">
            {office.carry.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {office.phone && (
            <a href={`tel:${office.phone}`} className="mt-2 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand font-bold text-white">
              <Phone size={20} aria-hidden />
              {copy.call} {office.phone}
            </a>
          )}
        </div>
      )}

      {!!nextSteps?.length && (
        <div className="card">
          <p className="font-bold">{copy.nextSteps}</p>
          <ul className="mt-1 list-disc space-y-1 pl-6">
            {nextSteps.map((step) => (
              <li key={step.text}>
                {step.url ? (
                  <a href={step.url} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center gap-1.5 font-bold text-brand underline">
                    {step.text}
                    <ExternalLink size={18} className="shrink-0" aria-hidden />
                  </a>
                ) : (
                  step.text
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {shareText && (
        <a
          href={buildWhatsAppUrl(shareText)}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-whatsapp font-bold text-white"
        >
          <MessageCircle size={20} aria-hidden />
          WhatsApp
        </a>
      )}
    </div>
  );
}

// Each figure says what it is, so money planned is never read as money spent.
function FiguresCard({ figures, copy, language, notes }: { figures: ReportFigure[]; copy: Copy; language: AppLanguage; notes?: string[] }) {
  return (
    <div className="card">
      <p className="font-bold">{copy.figures}</p>
      <ul className="mt-1 divide-y divide-line">
        {figures.map((f) => (
          <li key={`${f.label}${f.stage}${f.year}`} className="py-2">
            <p className="leading-snug first-letter:uppercase">{f.label}</p>
            <p className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="text-[16px] text-muted">
                {f.year} · {f.stageLabel}
              </span>
              <span className="font-bold tabular-nums">{formatCrore(f.crore, language)}</span>
            </p>
          </li>
        ))}
      </ul>
      {!!notes?.length && (
        <p className="mt-1 text-[16px] leading-snug text-muted">
          <strong>{copy.notCertain}:</strong> {notes.join(' ')}
        </p>
      )}
    </div>
  );
}

function AmountsCard({ amounts, copy, checked }: { amounts: Amounts; copy: Copy; checked: boolean }) {
  const { planned, spent, balance } = amounts;
  const over = spent > planned;
  const width = planned > 0 ? Math.min(100, (spent / planned) * 100) : 0;
  return (
    <div className="card">
      <dl>
        {(
          [
            [copy.card.planned, planned],
            [copy.card.spent, spent],
            [copy.card.balance, balance],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt>{label}</dt>
            <dd className="font-bold tabular-nums">{formatInr(value)}</dd>
          </div>
        ))}
      </dl>
      {/* The numbers above say the same thing, so screen readers skip the bar. */}
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-brand-soft" aria-hidden>
        <div className={`h-full rounded-full ${over ? 'bg-demo' : 'bg-brand'}`} style={{ width: `${width}%` }} />
      </div>
      {over && <p className="mt-1 text-[16px] text-demo">{copy.overspent}</p>}
      {checked && <p className="mt-1 text-[16px] leading-snug text-muted">{copy.checked}</p>}
    </div>
  );
}
