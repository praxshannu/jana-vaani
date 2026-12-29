// Even with a strict schema the model sometimes leaves out a comma, or prints spaces after a field
// until it is cut off, so the closing bracket is missing. Nothing else is repaired.
export function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    const fixed = text.trim().replace(/(true|false|null|\d|"|\])(\s*)(?="\w+"\s*:)/g, '$1,$2').replace(/,$/, '');
    return JSON.parse(fixed.endsWith('}') ? fixed : `${fixed}}`);
  }
}

// Zero code points of the Devanagari and Telugu digits.
const ZEROS = [0x0966, 0x0c66];
export const asciiDigits = (s) =>
  s.replace(/[\u0966-\u096f\u0c66-\u0c6f]/g, (c) => String(c.charCodeAt(0) - ZEROS.find((z) => c.charCodeAt(0) - z < 10 && c.charCodeAt(0) >= z)));

const AADHAAR = /(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/dg;
const OTP = /(?:otp|o\.t\.p\.?|ఓటీపీ|ओटीपी)\D{0,15}?(\d{4,8})(?!\d)/dgi;
const OTP_AFTER = /(?<!\d)(\d{4,8})\s*(?:is\s+(?:the\s+|my\s+)?)?(?:otp|ఓటీపీ|ओटीपी)/dgi;
const NAMES_A_SECRET = /otp|o\.t\.p|one[ -]time password|ఓటీపీ|ఓటిపి|ओटीपी|a?adha+r|ఆధార్|आधार/i;

// Digits said as words, as a speech-to-text reply may write them.
const DIGIT_WORDS = new Set(
  [
    'zero oh one two three four five six seven eight nine',
    'sunna okati rendu moodu nalugu aidu aaru edu enimidi tommidi',
    'shunya ek do teen char paanch chhe saat aath nau',
    'సున్నా ఒకటి రెండు మూడు నాలుగు ఐదు అయిదు ఆరు ఏడు ఎనిమిది తొమ్మిది',
    'జీరో వన్ టూ త్రీ ఫోర్ ఫైవ్ సిక్స్ సెవెన్ ఎయిట్ నైన్',
    'शून्य एक दो तीन चार पांच पाँच छह छे सात आठ नौ',
  ].join(' ').normalize('NFC').split(' '),
);

// Stretches of digits and digit words that are long enough to be an Aadhaar number or an OTP.
function spokenSecrets(text, plain) {
  const runs = [[]];
  for (const m of plain.matchAll(/[^\s,.!?।:;-]+/g)) {
    const word = DIGIT_WORDS.has(m[0].toLowerCase().normalize('NFC'));
    if (word || /^\d+$/.test(m[0])) {
      runs.at(-1).push({ from: m.index, to: m.index + m[0].length, digits: word ? 1 : m[0].length, word });
    } else if (runs.at(-1).length) runs.push([]);
  }
  const named = NAMES_A_SECRET.test(text);
  return runs
    .filter((run) => {
      const total = run.reduce((n, t) => n + t.digits, 0);
      // Amounts and years are not spoken one digit at a time.
      const oneByOne = run.some((t) => t.word) || run.every((t) => t.digits === 1);
      return oneByOne && (total >= 12 || (named && total >= 4));
    })
    .map((run) => [run[0].from, run.at(-1).to]);
}

// Replaces Aadhaar numbers and OTPs before any AI sees the text.
export function redact(text) {
  const plain = asciiDigits(text); // same length as text, so indexes match
  const spans = [
    ...[...plain.matchAll(AADHAAR)].map((m) => m.indices[0]),
    ...[...plain.matchAll(OTP)].map((m) => m.indices[1]),
    ...[...plain.matchAll(OTP_AFTER)].map((m) => m.indices[1]),
    ...spokenSecrets(text, plain),
  ].sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [from, to] of spans) {
    const last = merged.at(-1);
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else merged.push([from, to]);
  }
  return merged.reduceRight((out, [from, to]) => out.slice(0, from) + '[removed]' + out.slice(to), text);
}

const numbersIn = (s) => asciiDigits(s).replace(/(?<=\d),(?=\d)/g, '').match(/\d+(\.\d+)?/g) ?? [];
const MAGNITUDE = /\d\s*(lakh|lac\b|crore|thousand|million|లక్ష|కోటి|కోట్ల|వేల|लाख|करोड़|हज़ार|हजार)/i;

// True when every number in the reply is present in the evidence.
export function numbersMatch(reply, evidence) {
  const known = new Set();
  const texts = [];
  const walk = (v) => {
    if (v && typeof v === 'object') Object.values(v).forEach(walk);
    else if (typeof v === 'string' || typeof v === 'number') {
      texts.push(String(v));
      numbersIn(String(v)).forEach((n) => known.add(n));
    }
  };
  walk(evidence);
  // "5 lakh" would slip past a digit check, so magnitude words need to be in the evidence too.
  if (MAGNITUDE.test(asciiDigits(reply)) && !texts.some((t) => MAGNITUDE.test(t))) return false;
  return numbersIn(reply).every((n) => known.has(n));
}

export const rupees = (n) => n.toLocaleString('en-IN');

// The AI is told to ask no question and sometimes does anyway. Code adds its own follow-up,
// so questions at the end of a reply are dropped. A full stop in "Rs." does not end a sentence.
export function withoutQuestions(reply) {
  const sentences = reply.trim().split(/(?<=[.!?।])(?<!\b(?:Rs|No|Dr|Sri|St|Mr)\.)\s+/);
  while (sentences.length && /\?["'”’)]*$/.test(sentences.at(-1))) sentences.pop();
  return sentences.join(' ');
}

const ONES = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const NUMBER_WORDS = new RegExp(`\\b(?:(${TENS.join('|')})(?:[ -](${ONES.slice(0, 9).join('|')}))?|(${ONES.join('|')}))\\b`, 'gi');

// The numbers an Act writes as words, in digits: "within forty-five days" gives ["45"].
export const wordNumbers = (text) =>
  [...text.matchAll(NUMBER_WORDS)].map(([, tens, one, small]) =>
    String(small ? ONES.indexOf(small.toLowerCase()) + 1 : (TENS.indexOf(tens.toLowerCase()) + 2) * 10 + (one ? ONES.indexOf(one.toLowerCase()) + 1 : 0)));
