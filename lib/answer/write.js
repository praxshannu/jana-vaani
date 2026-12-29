// The second AI call: a short answer from the chosen records, with every number checked by code.
import * as C from '../constants.js';
import { chat } from '../sarvam.js';
import { approvalNote, HOME, HOME_NAME, spendingNote } from '../sectors.js';
import { numbersMatch, rupees, withoutQuestions } from '../text.js';

export const hasAmounts = (r) => r.type === 'work' && Number.isFinite(r.planned) && Number.isFinite(r.spent);
const withBalance = (r) => (hasAmounts(r) ? { ...r, balance: r.planned - r.spent } : r);

// A document or release has no money. Its empty fields are left out, or the AI talks
// about missing spending and sample data when answering about the RTI fee.
export function evidenceOf(record) {
  if (record.type === 'work') return withBalance(record);
  const { isDemo, ...source } = record.source;
  const full = { ...record, title: record.title.en, source: isDemo ? record.source : source };
  return Object.fromEntries(Object.entries(full).filter(([, value]) => value !== null));
}

export const replyRules = (evidence, phone = false) => [
  evidence.some((r) => r.type === 'work') && C.VILLAGE_RULE,
  evidence.some((r) => r.source.isDemo) && C.DEMO_RULE,
  evidence.some((r) => r.spent === null) && C.NO_SPENDING_RULE,
  evidence.some((r) => r.type === 'release') && (phone ? C.RELEASE_FACTS : C.RELEASE_RULE),
  phone && C.PHONE_RULE,
].filter(Boolean).join(' ');

export async function write(question, evidence, language, phone) {
  const prompt = C.REPLY_PROMPT.replace('{LANGUAGE}', C.LANGUAGES[language].name);
  const system = [prompt, replyRules(evidence, phone)].filter(Boolean).join(' ');
  const user = `EVIDENCE:\n${JSON.stringify(evidence)}\n\nQUESTION:\n${question}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const reply = withoutQuestions(await chat(system, user));
    if (reply && numbersMatch(reply, evidence)) return reply;
  }
  const work = evidence.find(hasAmounts);
  if (!work) return null;
  const title = work.title[language === 'tenglish' ? 'te' : language] ?? work.title.en;
  return C.FALLBACK[language]
    .replace('{title}', title)
    .replace('{planned}', rupees(work.planned))
    .replace('{spent}', rupees(work.spent))
    .replace('{balance}', rupees(work.balance));
}

// Said by code, not left to the AI: the village, then missing spending and approvals.
export function aboutWorks(reply, works, language, phone) {
  if (!works.length) return reply;
  const named = new RegExp(HOME, 'i').test(reply) ? reply : `${HOME_NAME[language]}: ${reply}`;
  return [named, spendingNote(works, language), !phone && approvalNote(works, language)].filter(Boolean).join(' ');
}
