// Zero code points of the Devanagari and Telugu digits.
const ZEROS = [0x0966, 0x0c66];
export const asciiDigits = (s) =>
  s.replace(/[\u0966-\u096f\u0c66-\u0c6f]/g, (c) => String(c.charCodeAt(0) - ZEROS.find((z) => c.charCodeAt(0) - z < 10 && c.charCodeAt(0) >= z)));

const AADHAAR = /(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/dg;
const OTP = /(?:otp|o\.t\.p\.?|ఓటీపీ|ओटीपी)\D{0,15}?(\d{4,8})(?!\d)/dgi;

// Replaces Aadhaar numbers and OTPs before any AI sees the text.
export function redact(text) {
  const plain = asciiDigits(text); // same length as text, so indexes match
  const spans = [
    ...[...plain.matchAll(AADHAAR)].map((m) => m.indices[0]),
    ...[...plain.matchAll(OTP)].map((m) => m.indices[1]),
  ].sort((a, b) => b[0] - a[0]);
  return spans.reduce((out, [from, to]) => out.slice(0, from) + '[removed]' + out.slice(to), text);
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
