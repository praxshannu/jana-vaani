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
export const MAX_AUDIO_BYTES = 4 * 1024 * 1024;
const MOCK_LAST_UPDATED = '2026-12-29T12:00:00Z';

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
  status?: AskResponse['status'];
}

// Exact fixed sentences from PRD section 5.
export const FIXED_GREETING: Record<AppLanguage, string> = {
  te: 'నమస్తే! నేను జనవాణి. ప్రభుత్వ పనులు, నిధులు, పథకాలు లేదా సమాచార హక్కు గురించి అడగండి.',
  en: 'Namaste! I am Jana Vaani. Ask me about government works, money, schemes or your right to information.',
  hi: 'नमस्ते! मैं जन वाणी हूँ। सरकारी काम, खर्च, योजनाओं या सूचना के अधिकार के बारे में पूछिए।',
  tenglish: 'నమస్తే! నేను Jana Vaani. Government works, funds, schemes లేదా RTI గురించి అడగండి.',
};

export const FIXED_OUT_OF_SCOPE: Record<AppLanguage, string> = {
  te: 'నేను ప్రభుత్వ రికార్డులు, పనులు, పథకాలు, సమాచార హక్కు విషయాల్లో మాత్రమే సహాయం చేస్తాను.',
  en: 'I can only help with government records, works, schemes and the right to information.',
  hi: 'मैं केवल सरकारी रिकॉर्ड, काम, योजनाओं और सूचना के अधिकार में मदद करती हूँ।',
  tenglish: 'నేను government records, works, schemes, RTI విషయాల్లో మాత్రమే help చేస్తాను.',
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

// Exact mock data from PRD sections 6 and 9.
export function mockHealth(): HealthResponse {
  return {
    ok: true,
    lastUpdated: MOCK_LAST_UPDATED,
    records: 1,
  };
}

export function mockAsk(question: string, language: AppLanguage): AskResponse {
  const lower = question.toLowerCase();
  if (lower.includes('road') || question.includes('రోడ్')) {
    return {
      status: 'answered',
      reply:
        'This is sample data. 5,00,000 rupees were planned and 3,20,000 spent, so 1,80,000 remains. The work is still in progress. Do you want to know whom to contact?',
      amounts: { planned: 500000, spent: 320000, balance: 180000 },
      sources: [
        {
          title: 'DEMO RECORD, replace with the e-GramSwaraj report',
          issuer: 'Team NDG (sample)',
          url: 'https://egramswaraj.gov.in/',
          checkedOn: '2026-12-29',
          isDemo: true,
        },
      ],
      office: null,
      shareText: null,
      lastUpdated: MOCK_LAST_UPDATED,
    };
  }

  if (lower.includes('bridge') || question.includes('వంతెన')) {
    return {
      status: 'no_evidence',
      reply:
        'I cannot find evidence for that in the government records I have. Please contact the Panchayat Secretary at your village secretariat.',
      amounts: null,
      sources: [],
      office: {
        name: 'the Panchayat Secretary at your village secretariat',
        phone: null,
        carry: ['work name and year', 'a photo of the road'],
      },
      shareText:
        'JANA VAANI\nQuestion: How much was spent on the bridge?\nContact: the Panchayat Secretary at your village secretariat\nCarry: work name and year, a photo of the road\nThis is not a government service.',
      lastUpdated: MOCK_LAST_UPDATED,
    };
  }

  return {
    status: 'out_of_scope',
    reply: FIXED_OUT_OF_SCOPE[language],
    amounts: null,
    sources: [],
    office: null,
    shareText: null,
    lastUpdated: MOCK_LAST_UPDATED,
  };
}

function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

export async function apiHealth(apiBaseUrl: string): Promise<HealthResponse> {
  const base = normalizeBaseUrl(apiBaseUrl);
  if (!base) return mockHealth();
  const res = await fetch(`${base}/api/health`);
  if (!res.ok) {
    throw new Error(`Health check failed (HTTP ${res.status})`);
  }
  return (await res.json()) as HealthResponse;
}

export async function apiAsk(
  apiBaseUrl: string,
  question: string,
  language: AppLanguage,
  history: HistoryItem[]
): Promise<AskResponse> {
  const base = normalizeBaseUrl(apiBaseUrl);
  if (!base) return mockAsk(question, language);

  try {
    const res = await fetch(`${base}/api/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        language,
        history: history.slice(-MAX_HISTORY_MESSAGES),
      }),
    });
    if (!res.ok) {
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
    return (await res.json()) as AskResponse;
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

export async function apiTranscribe(
  apiBaseUrl: string,
  audioBlob: Blob,
  language: AppLanguage
): Promise<TranscribeResponse> {
  const base = normalizeBaseUrl(apiBaseUrl);
  if (!base) {
    throw new Error('Mock mode');
  }
  if (audioBlob.size > MAX_AUDIO_BYTES) {
    throw new Error('Audio exceeds 4 MB');
  }
  const extension = audioBlob.type.includes('mp4') ? 'mp4' : 'webm';
  const form = new FormData();
  form.append('audio', audioBlob, `recording.${extension}`);
  form.append('language', language);

  const res = await fetch(`${base}/api/transcribe`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) {
    throw new Error(`Transcribe failed (HTTP ${res.status})`);
  }
  return (await res.json()) as TranscribeResponse;
}

export async function apiSpeak(
  apiBaseUrl: string,
  text: string,
  language: AppLanguage
): Promise<SpeakResponse> {
  const base = normalizeBaseUrl(apiBaseUrl);
  if (!base) {
    throw new Error('Mock mode');
  }
  const res = await fetch(`${base}/api/speak`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language }),
  });
  if (!res.ok) {
    throw new Error(`Speak failed (HTTP ${res.status})`);
  }
  return (await res.json()) as SpeakResponse;
}
