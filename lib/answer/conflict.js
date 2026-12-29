// Finds another official document that gives a different figure for the same thing. It compares the
// line that was quoted with lines of the other passages, so no AI has to notice the difference.
import { terms } from '../documents.js';
import { asciiDigits } from '../text.js';

const figures = (line) => (asciiDigits(line).replace(/(?<=\d),(?=\d)/g, '').match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
const subject = (line) => new Set(terms(line).filter((t) => !/^\d+$/.test(t) && t !== 'rs'));
const alike = (a, b) => {
  const shared = [...a].filter((t) => b.has(t)).length;
  return shared >= 3 && shared / Math.min(a.size, b.size) >= 0.75 && shared / Math.max(a.size, b.size) >= 0.5;
};
const HAS_MONEY = /(?:rs\.?|₹|rupees|%|per ?cent|days?|years?)/i;

const lineWith = (text, quote) => {
  const letters = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const wanted = letters(quote);
  return text.split('\n').find((line) => letters(line).includes(wanted)) ?? quote;
};

// { passage, line, figure } of a differing document, or null.
export function conflictWith({ passage, quote }, passages) {
  const line = lineWith(passage.text, quote);
  const [mine, about] = [figures(line), subject(line)];
  if (!mine.length || !HAS_MONEY.test(line)) return null;
  for (const other of passages) {
    if (other.doc.id === passage.doc.id) continue;
    for (const theirs of other.text.split('\n')) {
      const different = figures(theirs).filter((n) => !mine.includes(n));
      if (different.length && HAS_MONEY.test(theirs) && alike(about, subject(theirs)) && !mine.every((n) => figures(theirs).includes(n))) {
        return { passage: other, line: theirs.trim(), figure: String(different[0]) };
      }
    }
  }
  return null;
}
