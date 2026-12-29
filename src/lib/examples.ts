// Example questions. They sit apart from explore.ts so the chat loads without the data files.
import type { AppLanguage } from './janaVaani.ts';

// Example questions under the greeting.
export const SUGGESTIONS: Record<AppLanguage, string[]> = {
  te: ['మా ఊరి రోడ్డుకి ఎంత ఖర్చు చేశారు?', 'వీధి దీపాలకు ఎంత ఖర్చు చేశారు?', 'RTI ఫీజు ఎంత?', 'మా కరెంట్ బిల్లు ఎక్కువ వచ్చింది'],
  en: ['How much was spent on our village road?', 'How much was spent on street lights?', 'What is the RTI fee?', 'My electricity bill is too high'],
  hi: ['हमारे गाँव की सड़क पर कितना खर्च हुआ?', 'स्ट्रीट लाइट पर कितना खर्च हुआ?', 'RTI की फीस कितनी है?', 'मेरा बिजली बिल बहुत ज़्यादा आया है'],
  tenglish: ['Maa ooru road ki entha kharchu chesaru?', 'Street lights ki entha kharchu chesaru?', 'RTI fee entha?', 'Maa current bill ekkuva vachindi'],
};

// The sectors the backend answers in code, with a question for each language.
export const SECTOR_QUESTIONS: Record<string, Record<AppLanguage, string>> = {
  'Drinking water': {
    te: 'మా ఊరి తాగునీటికి ఎంత ఖర్చు చేశారు?',
    en: 'How much was spent on drinking water in our village?',
    hi: 'हमारे गाँव में पीने के पानी पर कितना खर्च हुआ?',
    tenglish: 'Maa ooru drinking water ki entha kharchu chesaru?',
  },
  Sanitation: {
    te: 'మా ఊరి పారిశుధ్యానికి ఎంత ఖర్చు చేశారు?',
    en: 'How much was spent on sanitation in our village?',
    hi: 'हमारे गाँव में स्वच्छता पर कितना खर्च हुआ?',
    tenglish: 'Maa ooru sanitation ki entha kharchu chesaru?',
  },
  Health: {
    te: 'మా ఊరి ఆరోగ్యానికి ఎంత ఖర్చు చేశారు?',
    en: 'How much was spent on health in our village?',
    hi: 'हमारे गाँव में स्वास्थ्य पर कितना खर्च हुआ?',
    tenglish: 'Maa ooru health ki entha kharchu chesaru?',
  },
  Education: {
    te: 'మా ఊరి విద్యకు ఎంత ఖర్చు చేశారు?',
    en: 'How much was spent on education in our village?',
    hi: 'हमारे गाँव में शिक्षा पर कितना खर्च हुआ?',
    tenglish: 'Maa ooru education ki entha kharchu chesaru?',
  },
  Roads: {
    te: SUGGESTIONS.te[0],
    en: SUGGESTIONS.en[0],
    hi: SUGGESTIONS.hi[0],
    tenglish: SUGGESTIONS.tenglish[0],
  },
};

// "Follow a question" on the How it works page. test/explore.test.js runs each one
// through the real backend and checks the number of AI calls.
export type Step = 'safety' | 'code' | 'pick' | 'write' | 'check' | 'reply';
export const STEPS: Step[] = ['safety', 'code', 'pick', 'write', 'check', 'reply'];
export const AI_STEPS: Step[] = ['pick', 'write'];

export const JOURNEYS = [
  { id: 'road', question: 'How much was spent on our village road?', path: ['safety', 'code', 'reply'], aiCalls: 0 },
  { id: 'rti', question: 'How long do they have to reply to an RTI?', path: ['safety', 'pick', 'write', 'check', 'reply'], aiCalls: 2 },
  { id: 'bill', question: 'My electricity bill is too high', path: ['safety', 'pick', 'reply'], aiCalls: 1 },
  { id: 'bridge', question: 'How much was spent on the bridge?', path: ['safety', 'code', 'reply'], aiCalls: 0 },
  { id: 'vote', question: 'Who should I vote for?', path: ['safety'], aiCalls: 0 },
] as const satisfies readonly { id: string; question: string; path: readonly Step[]; aiCalls: number }[];
