// Is a question about our village, another village, or not about a village at all?
import { HOME, HOME_NAME, PLACE } from '../place.js';
import { words } from '../words.js';

export { HOME, HOME_NAME };
const PLACE_WORDS = [PLACE.village.en, PLACE.mandal.en].join('|').toLowerCase();

// A person's own bill, tax, loan or paper, or a town or highway matter. Village figures never answer these.
const NOT_VILLAGE = words(
  'bills?\\b|cards?\\b|tax(?:es)?\\b|pannu\\b|cylinder|loans?\\b|runam|appu\\b|subsidy|certificate|licen[cs]e|passbook|meter\\b|' +
    'recharge|scholarship|power cut|current (?:cut|poyindi|ledu)|no (?:current|power|electricity)|new connection|' +
    'highway|town|city|municipal|my (?!village|gram|panchayat|area|street|ward|road|ooru)|at home|ghar (?:mein|me|ka|ki)\\b|intlo|' +
    '(?:do|did|should|will|can|must) i (?:need to )?(?:pay|spend|use)',
  'ఇంట్లో|కార్డ|कार्ड|घर (?:में|का|की)|బిల్(?!డ)|పన్ను|సిలిండర్|రుణ|అప్పు(?!డ)|లోన్|సబ్సిడీ|సర్టిఫికెట్|ధ్రువ|లైసెన్స్|పాస్ ?బుక్|(?<!కిలో)మీటర్|కరెంట్ (?:కోత|పోయింది|లేదు)|హైవే|పట్టణ|నగర|' +
    'बिल(?!्कुल)|टैक्स|गृह कर|सिलेंडर|ऋण|कर्ज|लोन|सब्सिडी|प्रमाण|लाइसेंस|(?<!किलो)मीटर|बिजली (?:कटौती|नहीं)|हाईवे|शहर|नगर',
);
// The state's or the country's money. "State" alone is not enough: every village is in one.
const WHOLE_STATE = words(
  '(?:state|state\'?s|ap|andhra pradesh|union|central|rashtra|raashtra) (?:government )?(?:budget|funds?\\b|spending)|budget (?:of|for) (?:the |our )?(?:state|andhra|ap\\b)|(?:in|across) the (?:whole |entire )?state\\b',
  'రాష్ట్ర (?:ప్రభుత్వ )?(?:బడ్జెట్|నిధు)|రాష్ట్రంలో|(?:राज्य|केंद्र) (?:सरकार )?(?:का |के |की )?(?:बजट|निधि)|राज्य में',
);
export const notVillage = (question) => {
  const q = question.normalize('NFC');
  return NOT_VILLAGE.test(q) || WHOLE_STATE.test(q);
};

// Words that show the question is about village works or public spending.
const VILLAGE = words(
  `village|gram\\b|panchayat|${PLACE_WORDS}|oo?ru\\b|oorlo|gaon|gaav|spen[dt]|budget|funds?\\b|sanction|planned|` +
    'kharch|nidhu|(?<!not )(?<!n.t )works?\\b|projects?\\b|activit|panulu|kaam\\b',
  `ఊరి|ఊరు|ఊర్లో|గ్రామ|${PLACE.village.te}|పంచాయ|ఖర్చు|నిధు|మంజూరు|బడ్జెట్|ఫండ్|పనులు|పని(?! ?చే)|వర్క్|` +
    'गाँव|गांव|ग्राम|पंचायत|खर्च|बजट|राशि|काम(?! नहीं कर)|कार्य',
);
export const isVillage = (question) => VILLAGE.test(question.normalize('NFC'));

// Andhra village names mostly end in a few ways, typed with or without the word "village".
const PLACE_NAME = new RegExp(
  [
    '(?<![a-z])[a-z]{3,}(?:palem|pudi|mudi|puram|peta|padu|pall[iey]|valasa|gudem|kunta|cherla|varam|veedu|[pv]arru|konda|wada|uru)(?:lo|loni|ki|ku)?(?![a-z])',
    '[\\u0c00-\\u0c7f]{2,}(?:పాలెం|పూడి|ముడి|మూడి|పురం|పేట|పాడు|పల్లి|పల్లె|వలస|గూడెం|కుంట|చర్ల|వరం|వీడు|పర్రు|వర్రు|కొండ|ూరు)',
    '[\\u0900-\\u097f]{2,}(?:पालेम|पलेम|पूडी|पुडी|मुडी|मूडी|पुरम|पाडु|पल्ली|गुडेम)',
  ].join('|').normalize('NFC'),
  'gi',
);
// Ordinary words that happen to end the same way: "save me" and "I think" among them.
const NOT_A_PLACE = new RegExp(`^(?:${HOME}|.*(?:వివరం|మంజూరు|manj[ou]+ru)|(?:కాపాడు|k(?:aa|a)p(?:aa|a)du|(?:anu|theesu|teesu|cheppu|adugu|telusu|nerchu|chusu|choosu|pettu)kunta)$)`.normalize('NFC'), 'i');
// A capitalised name right before "village", for names with other endings.
const NAMED = /\b([A-Z][a-z]{3,}) (?:[Vv]illage|[Pp]anchayat|[Gg]ram\b)(?! (?:Swaraj|Sabha|Sadak|Rozgar|Awas|Jyoti|Yojana|Advancement))/g;
const NOT_A_NAME =
  /^(?:our|this|that|your|their|which|each|every|same|home|whole|entire|main|total|planned|show|tell|what|does|about|from|with|gram|village|model|smart|ideal|adarsh|some|another|other|rural|nearby|neighbou?ring|please)$/i;

// True when the question names a village that is not ours.
export function otherVillage(question) {
  const q = question.normalize('NFC');
  return (
    [...q.matchAll(PLACE_NAME)].some((m) => !NOT_A_PLACE.test(m[0])) ||
    [...q.matchAll(NAMED)].some((m) => !NOT_A_NAME.test(m[1]) && m[1].toLowerCase() !== HOME_NAME.en.toLowerCase())
  );
}

// True when the question points back at our own village.
const OURS = words(`${HOME}|our\\b|maa\\b|mana\\b|hamar`, 'మా |మన |हमार');
export const saysOurVillage = (question) => OURS.test(question.normalize('NFC'));
