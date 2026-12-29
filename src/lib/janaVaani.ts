import languages from '../../shared/languages.json' with { type: 'json' };
import sentences from '../../shared/sentences.json' with { type: 'json' };

export type AppLanguage = 'te' | 'en' | 'hi' | 'tenglish';

export interface LanguageOption {
  code: AppLanguage;
  label: string;
}

export const LANGUAGES: LanguageOption[] = languages.map((l) => ({ code: l.id as AppLanguage, label: l.label }));

export const MAX_RECORD_SECONDS = 25;
export const MAX_HISTORY_MESSAGES = 6;

export interface HealthResponse {
  ok: boolean;
  lastUpdated: string | null;
  records: number;
}

export interface HistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

export interface Amounts {
  planned: number;
  spent: number;
  balance: number;
}

export interface SourceItem {
  title: string;
  issuer: string;
  url: string;
  checkedOn: string;
  isDemo: boolean;
}

export interface OfficeItem {
  name: string;
  phone: string | null;
  carry: string[];
}

export interface NextStep {
  text: string;
  url: string | null;
}

// Sent back with the next question, so a place or matter named earlier still counts.
export type Memory = Record<string, string | null>;

export interface ReportFigure {
  label: string;
  stage: string;
  stageLabel: string;
  year: string;
  crore: number;
  until: string | null;
  page: number;
  url: string;
}

export interface Decision {
  mode: 'answer' | 'route' | 'clarify' | 'answer_and_route';
  departmentCode: string | null;
  secondary: string[];
  nextSteps: NextStep[];
  // Figures of public money, each with its stage: planned, revised, really spent, released or paid.
  figures?: ReportFigure[];
  uncertainty?: string[];
  evidence?: { type: string; id: string | null; page: number | null }[];
  memory: Memory;
}

export interface AskResponse {
  status: 'answered' | 'no_evidence' | 'out_of_scope' | 'error';
  reply: string;
  amounts: Amounts | null;
  sources: SourceItem[];
  office: OfficeItem | null;
  shareText: string | null;
  lastUpdated: string | null;
  decision?: Decision | null;
}

export interface TranscribeResponse {
  text: string;
}

export interface SpeakResponse {
  audioBase64: string;
  mimeType: string;
}

export interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  amounts?: Amounts | null;
  sources?: SourceItem[];
  office?: OfficeItem | null;
  shareText?: string | null;
  nextSteps?: NextStep[];
  figures?: ReportFigure[];
  uncertainty?: string[];
  reportId?: string | null;
  greeting?: boolean;
  // Set on a failed reply: the question to send again.
  retry?: string;
}

// The same fixed sentences the backend says (shared/sentences.json).
export const FIXED_GREETING: Record<AppLanguage, string> = sentences.greeting;
export const FIXED_ERROR: Record<AppLanguage, string> = sentences.error;

// "₹19,306.04 crore", exactly as the report has it.
const CRORE: Record<AppLanguage, string> = { te: 'కోట్లు', tenglish: 'కోట్లు', en: 'crore', hi: 'करोड़' };
export const formatCrore = (crore: number, language: AppLanguage) =>
  `${crore < 0 ? '-' : ''}₹${Math.abs(crore).toLocaleString('en-IN', { maximumFractionDigits: 2 })} ${CRORE[language]}`;

/**
 * Formats an exact integer using Indian digit grouping (e.g. 500000 -> ₹5,00,000).
 * Never performs arithmetic on amounts.
 */
export function formatInr(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const digits = Math.abs(Math.trunc(amount)).toString();
  if (digits.length <= 3) return `${sign}₹${digits}`;
  const lastThree = digits.slice(-3);
  const remaining = digits.slice(0, -3);
  const grouped = remaining
    .split('')
    .reverse()
    .reduce<string[]>((acc, ch, idx) => {
      if (idx > 0 && idx % 2 === 0) acc.push(',');
      acc.push(ch);
      return acc;
    }, [])
    .reverse()
    .join('');
  return `${sign}₹${grouped},${lastThree}`;
}

export function buildWhatsAppUrl(shareText: string): string {
  return `https://wa.me/?text=${encodeURIComponent(shareText)}`;
}

export const historyFrom = (messages: ChatMessage[]): HistoryItem[] =>
  messages
    // A failed reply is not something we said, so the backend does not hear it back.
    .filter((m) => !m.greeting && !m.retry)
    .slice(-MAX_HISTORY_MESSAGES)
    .map((m) => ({ role: m.role, text: m.text }));

// The messages without a failed reply and the question that led to it.
export function withoutExchange(messages: ChatMessage[], replyId: number): ChatMessage[] {
  const at = messages.findIndex((m) => m.id === replyId);
  return at < 1 ? messages : [...messages.slice(0, at - 1), ...messages.slice(at + 1)];
}

// Safari before 16 has no AbortSignal.timeout.
export function giveUpAfter(ms: number): AbortSignal {
  if (AbortSignal.timeout) return AbortSignal.timeout(ms);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

// The API is on the same site as the page, so every path is relative.
async function request<T>(path: string, body?: unknown, timeoutMs = 40_000): Promise<T> {
  const form = body instanceof FormData;
  // Without a limit a lost connection would leave the chat waiting for ever.
  const signal = giveUpAfter(timeoutMs);
  const res = await fetch(
    path,
    body === undefined
      ? { signal }
      : {
          method: 'POST',
          headers: form ? undefined : { 'Content-Type': 'application/json' },
          body: form ? body : JSON.stringify(body),
          signal,
        }
  );
  if (!res.ok) throw new Error(`${path} failed (HTTP ${res.status})`);
  return (await res.json()) as T;
}

export const apiHealth = () => request<HealthResponse>('/api/health', undefined, 10_000);

export async function apiAsk(
  question: string,
  language: AppLanguage,
  history: HistoryItem[],
  memory?: Memory | null
): Promise<AskResponse> {
  try {
    // Longer than the others: a document answer can take several AI calls.
    return await request<AskResponse>('/api/ask', { question, language, history, ...(memory && { memory }) }, 60_000);
  } catch {
    return {
      status: 'error',
      reply: FIXED_ERROR[language],
      amounts: null,
      sources: [],
      office: null,
      shareText: null,
      lastUpdated: null,
    };
  }
}

export function apiTranscribe(audio: Blob, language: AppLanguage) {
  const form = new FormData();
  form.append('audio', audio, audio.type.includes('mp4') ? 'recording.mp4' : 'recording.webm');
  form.append('language', language);
  return request<TranscribeResponse>('/api/transcribe', form);
}

export const apiSpeak = (text: string, language: AppLanguage) =>
  request<SpeakResponse>('/api/speak', { text, language });
