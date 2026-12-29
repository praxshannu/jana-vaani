// Fake Sarvam: replaces global fetch so tests spend no credits.
export function fakeSarvam(...replies) {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init, body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body });
    const next = replies.shift();
    if (next === undefined) throw new Error('unexpected Sarvam call');
    if (next instanceof Response) return next;
    const json = typeof next === 'string' ? chat(next) : next.pick ? chat(JSON.stringify(next.pick)) : next;
    return Response.json(json);
  };
  process.env.SARVAM_API_KEY = 'test-key';
  return calls;
}
const chat = (content) => ({ choices: [{ message: { role: 'assistant', content } }] });

export const pick = (over = {}) => ({
  pick: { inScope: true, isGreeting: false, recordIds: ['work-122298769'], wantsContact: false, issueType: 'moneyQuestion', departmentCode: 'none', level: 'state', searchWords: '', ...over },
});

export const post = (route, body) =>
  route.fetch(new Request('http://x/api', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }));
