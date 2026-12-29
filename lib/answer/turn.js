// One message and what code can tell about it before anything is answered.
import { isOwnCase, wantsConnection } from '../safety.js';
import { languageAsked } from '../intent.js';
import { isComplaint, otherVillage, saysOurVillage } from '../sectors.js';
import { redact } from '../text.js';
import { mattersIn, settle } from '../router/settle.js';
import { readMemory } from './memory.js';

// Cut before redacting, with room to spare, so a huge message costs little and no secret is split at 500.
const tidy = (text) => redact(text.slice(0, 2000)).slice(0, 500);

export function readTurn({ question, language: chosen, history, channel, memory: given }) {
  const clean = tidy(question.trim());
  // "Explain it in Telugu" is answered in Telugu, whatever the page is set to.
  const language = languageAsked(clean) ?? chosen;
  const past = history.slice(-6).map((h) => ({ role: h.role, text: tidy(h.text) }));
  const phone = channel === 'phone';
  // "Connect me" is about the question before it, unless it says what it is about.
  const asked = past.filter((h) => h.role === 'user' && !wantsConnection(h.text)).map((h) => h.text);
  const lastAsked = asked.at(-1) ?? '';
  const memory = readMemory(given);
  const settled = settle(clean, asked, memory);
  const matters = mattersIn(clean, settled.boundary);
  return {
    clean,
    past,
    language,
    phone,
    asked,
    lastAsked,
    memory,
    settled,
    // More than one matter in one message. One alone is what the message is about, not a second matter.
    matters: settled.code ? matters.filter((code) => code !== settled.code) : matters.length > 1 ? matters : [],
    trace: {}, // what each step decided, for the structured decision (decision.js)
    connecting: wantsConnection(clean),
    complaint: isComplaint(clean),
    ownCase: isOwnCase(clean),
    // Another village, named now or in the question this one follows, never gets our figures.
    elsewhere: otherVillage(clean) || (!saysOurVillage(clean) && otherVillage(lastAsked)),
    base: { question: clean, language, phone },
  };
}
