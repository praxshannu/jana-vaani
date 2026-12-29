// Is the matter in a village or a town, and in which district? Only words the citizen used count.
import { readFileSync } from 'node:fs';
import { words } from '../words.js';

const PLACES = JSON.parse(readFileSync(new URL('../../data/places.json', import.meta.url), 'utf8'));
const any = (list) => list.split(',').map((w) => w.trim()).join('|');

const RURAL = words(
  'villages?\\b|gram\\b|gram panchayat|panchayat|grama\\b|pallet?uru|palle\\b|(?:maa|mana|ma|our) (?:oo?ru|oori)\\b|oo?r(?:u|i|lo|ilo)\\b|gaon|gaanv|gaav|rural|hamlet|mandal\\b',
  'గ్రామ|ఊరి|ఊరు|ఊర్లో|ఊళ్లో|పల్లెటూ|పంచాయ|గూడెంలో|తండా|गाँव|गांव|ग्राम|देहात|पंचायत',
);
const URBAN = words(
  'city|cities|town\\b|towns\\b|municipal|municipality|corporation (?:area|limits|office)|urban|patt?anam\\b|nagaram\\b|purapalaka|nagar (?:palika|nigam)|shah?ar|kasba',
  'పట్టణ|నగర(?!్)|సిటీ|టౌన్|మున్సిప|మునిసిప|పురపాలక|शहर|नगर (?:निगम|पालिका)|नगरपालिका|कस्ब|टाउन|सिटी|म्युनिसिप',
);
// A town named with "district" is the whole district, villages included.
const DISTRICT_AFTER = '(?!\\s*(?:district|jilla|zilla|dist\\b|జిల్లా|ज़िल|जिल))';
const TOWN = words(`(?:${any(PLACES.towns.en)})(?![a-z])${DISTRICT_AFTER}`, `(?:${any(`${PLACES.towns.te},${PLACES.towns.hi}`)})[\\u0c00-\\u0c7f]*${DISTRICT_AFTER}`);
const NOT_THAT = /\bnot (?:in )?(?:a |the |my )?(village|town|city)|(గ్రామం|పట్టణం|నగరం) కాదు|(village|town|city) kaadu|(गाँव|गांव|शहर) (?:में )?नहीं/i;

// 'rural', 'urban' or null. "Not a village" means a town, and the other way round.
export function areaOf(message) {
  const q = message.normalize('NFC');
  const denied = q.match(NOT_THAT)?.slice(1).find(Boolean);
  const rest = q.replace(NOT_THAT, ' ');
  const [rural, urban] = [RURAL.test(rest), URBAN.test(rest) || (TOWN.test(rest) && !RURAL.test(rest))];
  if (rural !== urban) return rural ? 'rural' : 'urban';
  if (!rural && denied) return /village|గ్రామ|गाँव|गांव/i.test(denied) ? 'urban' : 'rural';
  return null;
}

const DISTRICTS = PLACES.districts.map(([en, te, hi]) => [en, words(`${en.toLowerCase()}(?![a-z])`, `${te}|${hi}`)]);
// "Guntur" is written గుంటూరు in a Telugu reply.
export const districtName = (name, language) => {
  const [, te, hi] = PLACES.districts.find(([en]) => en === name) ?? [];
  return (language === 'hi' ? hi?.split('|')[0].replace(/ [ज़ज]़?िल$/, '') : ['te', 'tenglish'].includes(language) ? te : null) ?? name;
};
export const DISTRICT_NAMES = PLACES.districts.map(([en]) => en);
export const districtOf = (message) => DISTRICTS.find(([, pattern]) => pattern.test(message.normalize('NFC')))?.[0] ?? null;
// How many districts a text names.
export const districtsIn = (text) => DISTRICTS.filter(([, pattern]) => pattern.test(text.normalize('NFC'))).length;
