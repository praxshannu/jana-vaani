import { route, json, badRequest, readJson } from '../lib/http.js';
import { LANGUAGES, ERROR } from '../lib/constants.js';
import { answer } from '../lib/ask.js';
import { lastUpdated } from '../lib/records.js';

export default route('POST', async (request) => {
  const body = await readJson(request);
  const { question, language, history = [], channel, memory } = body ?? {};
  if (typeof question !== 'string' || !question.trim() || !Object.hasOwn(LANGUAGES, language) || !Array.isArray(history)) {
    return badRequest();
  }
  const past = history.filter((h) => h && (h.role === 'user' || h.role === 'assistant') && typeof h.text === 'string');
  try {
    return json(await answer({ question, language, history: past, channel, memory }));
  } catch (error) {
    console.error(error.message);
    return json({ status: 'error', reply: ERROR[language], amounts: null, sources: [], office: null, shareText: null, lastUpdated, decision: null });
  }
});
