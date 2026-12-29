// The first AI call: what the message is about, and which records or department it needs.
import * as C from '../constants.js';
import { DEPARTMENT_LIST } from '../departments.js';
import { LEVELS } from '../national.js';
import { allRecords } from '../records.js';
import { chat } from '../sarvam.js';
import { parseJson } from '../text.js';

const SELECT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['inScope', 'isGreeting', 'unclear', 'level', 'departmentCode', 'recordIds', 'searchWords', 'issueType', 'wantsContact'],
  properties: {
    inScope: { type: 'boolean' },
    isGreeting: { type: 'boolean' },
    unclear: { type: 'string', enum: ['none', 'place', 'issue'] },
    level: { type: 'string', enum: LEVELS },
    departmentCode: { type: 'string', enum: [...C.DEPARTMENT_CODES, 'none'] },
    recordIds: { type: 'array', items: { type: 'string' }, maxItems: 3 },
    searchWords: { type: 'string' },
    issueType: { type: 'string', enum: C.ISSUE_TYPES },
    // Last on purpose: after a true or false the model sometimes prints spaces until it is cut off.
    wantsContact: { type: 'boolean' },
  },
};

const index = allRecords
  .map((r) => JSON.stringify({ id: r.id, type: r.type, title: r.title, sector: r.sector, about: r.type === 'work' ? undefined : r.text?.slice(0, 200), year: r.year, publishedOn: r.publishedOn }))
  .join('\n');

export async function select(question, history) {
  const user = `DEPARTMENTS:\n${DEPARTMENT_LIST}\n\nRECORDS:\n${index}\n\nHISTORY:\n${history.map((h) => `${h.role}: ${h.text}`).join('\n')}\n\nMESSAGE:\n${question}`;
  for (let attempt = 1; ; attempt++) {
    const said = await chat(C.SELECT_PROMPT, user, SELECT_SCHEMA);
    try {
      const s = parseJson(said);
      if (typeof s.inScope === 'boolean' && Array.isArray(s.recordIds)) return s;
    } catch {
      // Not JSON at all: ask once more.
    }
    if (attempt === 2) throw new Error('Bad selection from the model');
  }
}

