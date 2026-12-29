const BASE = 'https://api.sarvam.ai';

async function call(path, body, timeoutMs = 12000) {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error('SARVAM_API_KEY is not set');
  const form = body instanceof FormData;
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'api-subscription-key': key, ...(form ? {} : { 'Content-Type': 'application/json' }) },
    body: form ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  // Only the status is logged: never the key or the citizen's words.
  if (!res.ok) throw new Error(`Sarvam ${path} returned HTTP ${res.status}`);
  return res.json();
}

export async function chat(system, user, schema) {
  const data = await call('/v1/chat/completions', {
    model: 'sarvam-105b',
    temperature: 0,
    reasoning_effort: null,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    ...(schema && { response_format: { type: 'json_schema', json_schema: { name: 'selection', strict: true, schema } } }),
  });
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error('Sarvam returned an empty reply');
  return content;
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

export async function textToSpeech(text, languageCode) {
  const data = await call('/text-to-speech', {
    text,
    language_code: languageCode,
    model: 'bulbul:v3',
    speaker: 'priya',
    output_audio_codec: 'mp3',
  }, 30000);
  if (!data.audios?.[0]) throw new Error('Sarvam returned no audio');
  return data.audios[0];
}
