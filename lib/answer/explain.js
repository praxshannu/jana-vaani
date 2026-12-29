// "Show me the page and explain it": the report shown last, in the citizen's language, from the same
// explanation the report page uses (lib/reports/view.js).
import { sourceOf } from '../documents.js';
import { reportView } from '../reports/view.js';
import { respond } from './respond.js';
import { sayIn } from './citizenWords.js';

export function explainReply(turn) {
  const { explain } = turn.trace;
  if (!explain) return null;
  const { doc, page } = explain;
  const view = reportView(doc, sayIn(turn.language));
  const passage = { doc, page: page.page, text: page.text };
  Object.assign(turn.trace, { passages: [{ passage, quote: '' }], reason: 'citizen', code: null, missing: [], uncertainty: view.uncertain, intent: { goal: 'evidence', subject: doc.title, period: doc.period ?? null, geography: doc.jurisdiction ?? null } });
  return respond({ ...turn.base, status: 'answered', reply: [view.says[0], view.matters[0], view.uncertain[0]].filter(Boolean).join(' '), sources: [sourceOf(passage)] });
}
