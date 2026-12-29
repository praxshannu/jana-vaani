export type AppLanguage = 'te' | 'en' | 'hi' | 'tenglish';

export interface LanguageOption {
  code: AppLanguage;
  label: string;
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'te', label: 'తెలుగు' },
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'tenglish', label: 'Tenglish' },
];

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

export interface AskResponse {
  status: 'answered' | 'no_evidence' | 'out_of_scope' | 'error';
  reply: string;
  amounts: Amounts | null;
  sources: SourceItem[];
  office: OfficeItem | null;
  shareText: string | null;
  lastUpdated: string | null;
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
  greeting?: boolean;
}

// The same fixed sentences as lib/constants.js.
export const FIXED_GREETING: Record<AppLanguage, string> = {
  te: 'నమస్తే! నేను జనవాణి. బిల్లులు, కార్డులు, పథకాలు, గ్రామ పనులు లేదా ఫిర్యాదులు, ఏ ఆంధ్రప్రదేశ్ ప్రభుత్వ శాఖ గురించైనా అడగండి.',
  en: 'Namaste! I am Jana Vaani. Ask me about any Andhra Pradesh government department: bills, cards, schemes, village works or complaints.',
  hi: 'नमस्ते! मैं जन वाणी हूँ। बिल, कार्ड, योजना, गाँव के काम या शिकायत, आंध्र प्रदेश के किसी भी सरकारी विभाग के बारे में पूछिए।',
  tenglish: 'నమస్తే! నేను Jana Vaani. Bills, cards, schemes, village works లేదా complaints, ఏ AP government department గురించైనా అడగండి.',
};

export const FIXED_ERROR: Record<AppLanguage, string> = {
  te: 'ఏదో పొరపాటు జరిగింది. దయచేసి మళ్ళీ ప్రయత్నించండి.',
  en: 'Something went wrong. Please try again.',
  hi: 'कुछ गड़बड़ हो गई। कृपया फिर कोशिश करें।',
  tenglish: 'ఏదో problem వచ్చింది. Please మళ్ళీ try చేయండి.',
};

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
    .filter((m) => !m.greeting)
    .slice(-MAX_HISTORY_MESSAGES)
    .map((m) => ({ role: m.role, text: m.text }));

// The API is on the same site as the page, so every path is relative.
async function request<T>(path: string, body?: unknown): Promise<T> {
  const form = body instanceof FormData;
  const res = await fetch(
    path,
    body === undefined
      ? undefined
      : {
          method: 'POST',
          headers: form ? undefined : { 'Content-Type': 'application/json' },
          body: form ? body : JSON.stringify(body),
        }
  );
  if (!res.ok) throw new Error(`${path} failed (HTTP ${res.status})`);
  return (await res.json()) as T;
}

export const apiHealth = () => request<HealthResponse>('/api/health');

export async function apiAsk(
  question: string,
  language: AppLanguage,
  history: HistoryItem[]
): Promise<AskResponse> {
  try {
    return await request<AskResponse>('/api/ask', { question, language, history });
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
