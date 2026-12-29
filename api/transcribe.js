import { route, json, badRequest } from '../lib/http.js';
import { LANGUAGES } from '../lib/constants.js';
import { speechToText } from '../lib/sarvam.js';
import { redact } from '../lib/text.js';

const MAX_BYTES = 4 * 1024 * 1024;

export default route('POST', async (request) => {
  const form = await request.formData().catch(() => null);
  const audio = form?.get('audio');
  const language = form?.get('language');
  if (!(audio instanceof Blob) || !audio.size || audio.size > MAX_BYTES || !Object.hasOwn(LANGUAGES, language)) return badRequest();
  try {
    // Browsers add ";codecs=opus" to the type; send the plain type.
    const type = audio.type.split(';')[0] || 'audio/webm';
    const name = type.includes('mp4') ? 'audio.mp4' : 'audio.webm';
    const text = await speechToText(new Blob([audio], { type }), name, LANGUAGES[language].code);
    return json({ text: redact(text) });
  } catch (error) {
    console.error(error.message);
    return json({ error: 'transcribeFailed' }, 502);
  }
});
