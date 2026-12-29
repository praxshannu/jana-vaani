// One message and what code can tell about it before anything is answered.
import { isOwnCase, wantsConnection } from '../safety.js';
import { isComplaint, otherVillage, saysOurVillage } from '../sectors.js';
import { redact } from '../text.js';

// Cut before redacting, with room to spare, so a huge message costs little and no secret is split at 500.
const tidy = (text) => redact(text.slice(0, 2000)).slice(0, 500);

export function readTurn({ question, language, history, channel }) {
  const clean = tidy(question.trim());
  const past = history.slice(-6).map((h) => ({ role: h.role, text: tidy(h.text) }));
  const phone = channel === 'phone';
  // "Connect me" is about the question before it, unless it says what it is about.
  const lastAsked = past.findLast((h) => h.role === 'user' && !wantsConnection(h.text))?.text ?? '';
  return {
    clean,
    past,
    language,
    phone,
    lastAsked,
    connecting: wantsConnection(clean),
    complaint: isComplaint(clean),
    ownCase: isOwnCase(clean),
    // Another village, named now or in the question this one follows, never gets our figures.
    elsewhere: otherVillage(clean) || (!saysOurVillage(clean) && otherVillage(lastAsked)),
    base: { question: clean, language, phone },
  };
}
