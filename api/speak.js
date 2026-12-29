import { route, json, badRequest } from '../lib/http.js';
import { LANGUAGES } from '../lib/constants.js';
import { textToSpeech } from '../lib/sarvam.js';

export default route('POST', async (request) => {
  const body = await request.json().catch(() => null);
  const { text, language } = body ?? {};
  if (typeof text !== 'string' || !text.trim() || text.length > 2500 || !Object.hasOwn(LANGUAGES, language)) return badRequest();
  try {
    return json({ audioBase64: await textToSpeech(text, LANGUAGES[language].code), mimeType: 'audio/mpeg' });
  } catch (error) {
    console.error(error.message);
    return json({ error: 'speakFailed' }, 502);
  }
});
