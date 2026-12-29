const BASE = 'https://api.sarvam.ai';
const RETRY_MS = process.env.NODE_TEST_CONTEXT ? 1 : 2000;

async function call(path, body, timeoutMs = 12000) {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error('SARVAM_API_KEY is not set');
  const form = body instanceof FormData;
  const send = () => fetch(BASE + path, {
    method: 'POST',
    headers: { 'api-subscription-key': key, ...(form ? {} : { 'Content-Type': 'application/json' }) },
    body: form ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  let res = await send();
  // Too many questions at once, or a gateway that blinked: wait a moment and try one more time.
  // A timeout is not retried, so a phone caller is never left waiting twice as long.
  if ([429, 502, 503, 504].includes(res.status)) {
    await new Promise((done) => setTimeout(done, RETRY_MS));
    res = await send();
  }
  // Only the status is logged: never the key or the citizen's words.
  if (!res.ok) throw new Error(`Sarvam ${path} returned HTTP ${res.status}`);
  return res.json();
}

export async function chat(system, user, schema, timeoutMs) {
  const data = await call('/v1/chat/completions', {
    model: 'sarvam-105b',
    temperature: 0,
    max_tokens: schema ? 600 : 800, // a normal reply is far shorter; this stops a runaway one
    reasoning_effort: null,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    ...(schema && { response_format: { type: 'json_schema', json_schema: { name: 'selection', strict: true, schema } } }),
  }, timeoutMs);
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error('Sarvam returned an empty reply');
  return content;
}

// One vector for each text, in order. The caller adds the prefix that says what the text is for.
// https://docs.sarvam.ai/api/token-factory/models/embeddinggemma-2
export async function embed(input, timeoutMs = 4000) {
  const data = await call('/v2/embeddings', { model: 'embeddinggemma-2', input }, timeoutMs);
  const vectors = [...(data.data ?? [])].sort((a, b) => a.index - b.index).map((d) => d.embedding);
  if (vectors.length !== input.length) throw new Error('Sarvam returned the wrong number of vectors');
  return vectors;
}

export async function speechToText(audio, fileName, languageCode) {
  const form = new FormData();
  form.append('file', audio, fileName);
  form.append('model', 'saaras:v4');
  form.append('mode', 'codemix');
  form.append('language_code', languageCode);
  const data = await call('/speech-to-text', form, 30000);
  return String(data.transcript ?? '');
}

// The same sentences are spoken again and again (greetings, emergencies, a repeated question), and
// each costs credits. The count lives in this server instance only.
const SPOKEN_LIMIT = 30;
const spoken = new Map();

export async function textToSpeech(text, languageCode) {
  const key = `${languageCode} ${text}`;
  if (spoken.has(key)) return spoken.get(key);
  const data = await call('/text-to-speech', {
    text,
    language_code: languageCode,
    model: 'bulbul:v3',
    speaker: 'priya',
    output_audio_codec: 'mp3',
  }, 30000);
  if (!data.audios?.[0]) throw new Error('Sarvam returned no audio');
  if (spoken.size >= SPOKEN_LIMIT) spoken.delete(spoken.keys().next().value);
  spoken.set(key, data.audios[0]);
  return data.audios[0];
}
