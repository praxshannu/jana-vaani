// Reads an official page or document text: its words, language, dates and kind. No AI and no network.
// Used by the collector (scripts/collect) and by the live check of a page (lib/live.js).

const ENTITIES = { quot: '"', nbsp: ' ', amp: '&', lt: '<', gt: '>', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—' };
export const decode = (s) =>
  s
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, n) => String.fromCodePoint(parseInt(n, hex ? 16 : 10)))
    .replace(/&(\w+);/g, (all, name) => ENTITIES[name] ?? all);

const oneLine = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

// Lines that say nothing about the subject: share buttons, counters and "last updated" stamps, which
// change on every visit and would look like a changed rule.
const NOISE =
  /^(?:home|back|menu|close|search|print|share|facebook|x|twitter|instagram|linkedin|login|skip to main content|view details|read more|click here|a|a[+-]|select color|>+|»|[\d\s,|]+|loading\.*|new)$|last updated|site visitors|visitors? (?:count|counter)|^(?:copyright|©)/i;

// The text of a page, one line per block. Lines in `common` (the site's own menu and footer) are left out.
export function pageText(html, common = new Set()) {
  const body = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|nav|header|footer|svg|select|button)\b[\s\S]*?<\/\1>/gi, ' ');
  const main = body.match(/<main\b[\s\S]*<\/main>/i)?.[0] ?? body.match(/<body\b[\s\S]*<\/body>/i)?.[0] ?? body;
  const lines = main
    .replace(/\s+/g, ' ') // a tag can run over several lines
    .replace(/<\/t[dh]>\s*(?=<t[dh])/gi, ' | ')
    .replace(/<\/(?:p|li|tr|h\d|div|dt|dd|section|table|ul|ol)>|<br\s*\/?>/gi, '\n')
    .split('\n')
    .map((line) => oneLine(line).replace(/^(?:\| ?)+|(?: ?\|)+$/g, '').trim())
    .filter((line) => line && !NOISE.test(line) && !common.has(line));
  return lines.filter((line, i) => line !== lines[i - 1]).join('\n');
}

export const pageTitle = (html) => {
  const heading = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => oneLine(m[1])).find((t) => t.length > 3);
  return heading ?? oneLine(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').split(/ [|–] /)[0].trim();
};

const count = (text, pattern) => (text.match(pattern) ?? []).length;

// 'te', 'hi' or 'en', by which letters fill most of the text.
export function languageOf(text) {
  const te = count(text, /[\u0c00-\u0c7f]/g);
  const hi = count(text, /[\u0900-\u097f]/g);
  const en = count(text, /[a-z]/gi);
  if (te > en / 2 && te >= hi) return 'te';
  return hi > en / 2 ? 'hi' : 'en';
}

// Scans read badly, and Indian language PDFs whose letters come out broken, are not usable text.
const COMMON = {
  en: /^(?:the|of|and|to|in|is|for|or|a|by|be|on|as|with|any|at|from|not|shall|per|under|fee|fees)$/i,
  te: /^(?:మరియు|ఈ|ఆ|యొక్క|కొరకు|కోసం|నుండి|నుంచి|వరకు|ద్వారా|లేదా|ప్రభుత్వ|ప్రభుత్వం|గ్రామ|తేదీ|వారి|వారికి|గల|కలిగి|ఉండాలి|ఉన్న|ప్రతి|అర్హత|దరఖాస్తు|చేయాలి|లో|కు)$/,
  hi: /^(?:के|का|की|में|है|हैं|और|से|को|पर|यह|इस|लिए|या|एवं|तथा|द्वारा|कि|होगा|किया|गया|योजना|आवेदन)$/,
};
// A web page is real text already, so a table of rates with few common words is fine there.
export function readable(text, { web = false } = {}) {
  const tokens = text.split(/\s+/).filter(Boolean);
  if (tokens.length < 20) return false;
  const share = (pattern) => tokens.filter((t) => pattern.test(t)).length / tokens.length;
  const language = languageOf(text);
  if (language === 'en') return share(/^[\x20-\x7e\u2010-\u2026\u20b9]+$/) > 0.9 && (web || share(COMMON.en) > 0.05);
  // A vowel sign cannot start a word, so many of them there means the letters are out of order.
  const broken = share(language === 'te' ? /^[\u0c3e-\u0c56]/ : /^[\u093a-\u094f]/);
  const plain = tokens.map((t) => t.replace(/[.,;:()|!?।"'-]+/g, ''));
  const common = plain.filter((t) => COMMON[language].test(t)).length / tokens.length;
  return broken < 0.03 && (web || common > (language === 'hi' ? 0.05 : 0.01)) && !/\ufffd{2}/.test(text);
}

const MONTHS = 'january february march april may june july august september october november december'.split(' ');
const valid = (y, m, d) => {
  const on = new Date(Date.UTC(y, m - 1, d));
  return y >= 1900 && y <= 2100 && on.getUTCMonth() === m - 1 && on.getUTCDate() === d ? on.toISOString().slice(0, 10) : null;
};
// "13.06.2024", "13-06-2024", "13/06/2024", "13th June, 2024" or "June 13, 2024", as 2024-06-13.
const ANY_MONTH = MONTHS.map((m) => `${m.slice(0, 3)}(?:${m.slice(3)})?`).join('|');
const DATE = `(\\d{1,2})\\s*[./-]\\s*(\\d{1,2})\\s*[./-]\\s*(\\d{4})|(\\d{1,2})(?:st|nd|rd|th)?\\s+(${ANY_MONTH})[,\\s]+(\\d{4})|(${ANY_MONTH})\\s+(\\d{1,2})(?:st|nd|rd|th)?[,\\s]+(\\d{4})`;
const month = (name) => MONTHS.findIndex((m) => m.startsWith(name.toLowerCase().slice(0, 3))) + 1;
const toDate = (g) =>
  g[0] ? valid(+g[2], +g[1], +g[0]) : g[4] ? valid(+g[5], month(g[4]), +g[3]) : g[6] ? valid(+g[8], month(g[6]), +g[7]) : null;
const dateAfter = (text, before) => {
  const m = text.match(new RegExp(`(?:${before})[\\s:.,-]*(?:the\\s+)?(?:${DATE})`, 'i'));
  return m ? toDate(m.slice(1)) : null;
};

// Only a date the document itself gives with a clear word before it. Anything else stays null.
export function datesIn(text) {
  // Further down, a date usually belongs to the history of the subject and not to this document.
  const start = text.slice(0, 900);
  // District sites give a scheme's period as "Date : 01/04/2014 - 31/03/2019".
  const period = start.match(/(?:^|\n)Date\s*:\s*(\d{2}\/\d{2}\/\d{4})\s*-\s*(\d{2}\/\d{2}\/\d{4})?/);
  const day = (s) => (s ? toDate(s.split('/')) : null);
  return {
    publishedOn: dateAfter(start, 'dated|\\bdt|report tabled:?(?:\\s*(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*)?') ?? null,
    effectiveOn: day(period?.[1]) ?? dateAfter(start, 'with effect from|w\\.?e\\.?f\\.?|(?:comes?|came|shall come) into (?:force|effect) (?:on|from)|effective (?:from|on)'),
    endsOn: day(period?.[2]) ?? dateAfter(start, 'valid (?:up ?to|till|until)'),
  };
}

/** @type {[string, RegExp][]} */
const KINDS = [
  ['audit', /\baudit report|comptroller/i],
  ['budget', /budget|fiscal|expenditure|annual credit/i],
  ['statistics', /statistic|economic report|census|survey report|handbook|factsheet/i],
  ['order', /\bg\.? ?o\.? ?(?:ms|rt)\b|government order|\bmemo\b|circular|notification|gazette/i],
  ['faq', /\bfaqs?\b|frequently asked/i],
  ['form', /\bforms?\b|application form|proforma/i],
  ['charter', /charter|service level/i],
  ['guideline', /guideline|scheme|eligib|procedure|how to|\brules?\b|\bact\b|manual|sop\b|fees?\b|tariff|checklist/i],
  ['service', /service|certificate|grievance|complaint/i],
];
export const KIND_NAMES = [...KINDS.map(([kind]) => kind), 'page', 'notice'];
const kindIn = (text) => {
  for (const [kind, pattern] of KINDS) if (pattern.test(text)) return kind;
  return null;
};
/** @returns {string} */
export const kindOf = (title, url = '') => kindIn(title) ?? kindIn(url.split('/').slice(3).join(' ')) ?? 'page';

// The figures of a text, to tell a changed rule from a reworded one.
export const figuresIn = (text) => new Set(text.replace(/(?<=\d),(?=\d)/g, '').match(/\d+(?:\.\d+)?/g) ?? []);
export const sameFigures = (a, b) => {
  const [x, y] = [figuresIn(a), figuresIn(b)];
  return x.size === y.size && [...x].every((n) => y.has(n));
};
