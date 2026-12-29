// Sector and money questions are answered from the records by code, with no AI call.
// Anything this file does not clearly match goes to the AI.
import { rupees } from './text.js';

// Hindi and Telugu letters can be typed in two ways, so both sides are normalised.
// An English word must start at a word boundary: "road" must not match "abroad".
export const words = (latin, local) => {
  const parts = [latin && `(?<![a-z])(?:${latin})`, local].filter(Boolean);
  return new RegExp(parts.join('|').normalize('NFC'), 'i');
};

// Complaints, rules, contacts, personal papers, politics, news and things we hold no record of.
const LEAVE_TO_AI = words(
  'rti|fees?\\b|cards?\\b|pension|vote|election|party|mla\\b|sarpanch|corrupt|bridge|vantena|news|updates?\\b|kotha|' +
    'contact|complain|whom|who\\b|officer|why\\b|how (?:to|do|can|long)|apply|eligib|rules?\\b|right to|' +
    'not (?:done|complete|finished|working)|incomplete|stopped|broken|damaged|bad\\b|poor\\b|what (?:should|to do)|' +
    'ayipoledu|avvaledu|kaledu|che(?:ya|yya)li|evari|firyadu|enduku|paadai|' +
    'kab\\b|kyon|kaise|shikayat',
  'సమాచార హక్కు|ఫీజు|కార్డ|పెన్షన్|ఓటు|ఎన్నిక|పార్టీ|అవినీతి|వంతెన|బ్రిడ్జ్|వార్త|అప్డేట్|కొత్త అప్|' +
    'అవ్వలేదు|కాలేదు|ఆగి|పాడై|చేయాలి|చెయ్యాలి|ఎవరి|ఫిర్యాదు|సంప్రదిం|దరఖాస్తు|ఎలా|ఎందుకు|అధికారి|' +
    'सूचना का अधिकार|शुल्क|फीस|कार्ड|पेंशन|वोट|चुनाव|पार्टी|भ्रष्ट|पुल|ख़बर|खबर|समाचार|अपडेट|' +
    'नहीं हुआ|नहीं हुई|अधूर|खराब|ख़राब|टूट|क्या करें|किससे|किसे|किसको|शिकायत|संपर्क|आवेदन|कैसे|क्यों|अधिकारी',
);

// A person's own bill, tax, loan or paper, or a town or highway matter. Village figures never answer these.
const NOT_VILLAGE = words(
  'bills?\\b|cards?\\b|tax(?:es)?\\b|pannu\\b|cylinder|loans?\\b|runam|appu\\b|subsidy|certificate|licen[cs]e|passbook|meter\\b|' +
    'recharge|scholarship|power cut|current (?:cut|poyindi|ledu)|no (?:current|power|electricity)|new connection|' +
    'highway|town|city|municipal|my (?!village|gram|panchayat|area|street|ward|road|ooru)|at home|ghar (?:mein|me|ka|ki)\\b|intlo|' +
    '(?:do|did|should|will|can|must) i (?:need to )?(?:pay|spend|use)',
  'ఇంట్లో|కార్డ|कार्ड|घर (?:में|का|की)|బిల్(?!డ)|పన్ను|సిలిండర్|రుణ|అప్పు(?!డ)|లోన్|సబ్సిడీ|సర్టిఫికెట్|ధ్రువ|లైసెన్స్|పాస్ ?బుక్|(?<!కిలో)మీటర్|కరెంట్ (?:కోత|పోయింది|లేదు)|హైవే|పట్టణ|నగర|' +
    'बिल(?!्कुल)|टैक्स|गृह कर|सिलेंडर|ऋण|कर्ज|लोन|सब्सिडी|प्रमाण|लाइसेंस|(?<!किलो)मीटर|बिजली (?:कटौती|नहीं)|हाईवे|शहर|नगर',
);
export const notVillage = (question) => NOT_VILLAGE.test(question.normalize('NFC'));

// Words that show the question is about village works or public spending.
const VILLAGE = words(
  'village|gram\\b|panchayat|thotlapalem|chebrole|oo?ru\\b|oorlo|gaon|gaav|spen[dt]|budget|funds?\\b|sanction|planned|' +
    'kharch|nidhu|(?<!not )(?<!n.t )works?\\b|projects?\\b|activit|panulu|kaam\\b',
  'ఊరి|ఊరు|ఊర్లో|గ్రామ|తోట్లపాలెం|పంచాయ|ఖర్చు|నిధు|మంజూరు|బడ్జెట్|ఫండ్|పనులు|పని(?! ?చే)|వర్క్|' +
    'गाँव|गांव|ग्राम|पंचायत|खर्च|बजट|राशि|काम(?! नहीं कर)|कार्य',
);
export const isVillage = (question) => VILLAGE.test(question.normalize('NFC'));

// Roads, street lights and ponds are village works even when the village is not named.
const aboutVillage = (topic, question) => !notVillage(question) && (topic.isWork || isVillage(question));

// Something is wrong, or the citizen asks whom to go to. The office is offered for these.
const COMPLAINT = words(
  'contact|complain|whom\\b|not (?:done|complete|finished|working)|incomplete|stopped|broken|damaged|bad\\b|poor\\b|' +
    'what (?:should|to do)|ayipoledu|avvaledu|kaledu|che(?:ya|yya)li|firyadu|paadai|shikayat',
  'అవ్వలేదు|కాలేదు|ఆగి|పాడై|చేయాలి|చెయ్యాలి|ఫిర్యాదు|సంప్రదిం|' +
    'नहीं हुआ|नहीं हुई|अधूर|खराब|ख़राब|टूट|क्या करें|किससे|शिकायत|संपर्क',
);
export const isComplaint = (question) => COMPLAINT.test(question.normalize('NFC'));

// The only village we hold records for.
export const HOME = 'thotlapalem|తోట్లపాలెం|थोटलापलेम';
export const HOME_NAME = { te: 'తోట్లపాలెం', en: 'Thotlapalem', hi: 'थोटलापलेम', tenglish: 'Thotlapalem' };

// Andhra village names mostly end in a few ways, typed with or without the word "village".
const PLACE = new RegExp(
  [
    '(?<![a-z])[a-z]{3,}(?:palem|pudi|mudi|puram|peta|padu|pall[iey]|valasa|gudem|kunta|cherla|varam|veedu|[pv]arru|konda|wada|uru)(?:lo|loni|ki|ku)?(?![a-z])',
    '[\\u0c00-\\u0c7f]{2,}(?:పాలెం|పూడి|ముడి|మూడి|పురం|పేట|పాడు|పల్లి|పల్లె|వలస|గూడెం|కుంట|చర్ల|వరం|వీడు|పర్రు|వర్రు|కొండ|ూరు)',
    '[\\u0900-\\u097f]{2,}(?:पालेम|पलेम|पूडी|पुडी|मुडी|मूडी|पुरम|पाडु|पल्ली|गुडेम)',
  ].join('|').normalize('NFC'),
  'gi',
);
// Ordinary words that happen to end the same way: "save me" and "I think" among them.
const NOT_A_PLACE = new RegExp(`^(?:${HOME}|.*(?:వివరం|మంజూరు|manj[ou]+ru|కాపాడు|k(?:aa|a)p(?:aa|a)du|ukunta))`.normalize('NFC'), 'i');
// A capitalised name right before "village", for names with other endings.
const NAMED = /\b([A-Z][a-z]{3,}) (?:[Vv]illage|[Pp]anchayat|[Gg]ram\b)(?! (?:Swaraj|Sabha|Sadak|Rozgar|Awas|Jyoti|Yojana|Advancement))/g;
const NOT_A_NAME =
  /^(?:our|this|that|your|their|which|each|every|same|home|whole|entire|main|total|planned|show|tell|what|does|about|from|with|gram|village|thotlapalem|model|smart|ideal|adarsh|some|another|other|rural|nearby|neighbou?ring|please)$/i;

// True when the question names a village that is not ours.
export function otherVillage(question) {
  const q = question.normalize('NFC');
  return (
    [...q.matchAll(PLACE)].some((m) => !NOT_A_PLACE.test(m[0])) ||
    [...q.matchAll(NAMED)].some((m) => !NOT_A_NAME.test(m[1]))
  );
}

// True when the question points back at our own village.
const OURS = words(`${HOME}|our\\b|maa\\b|mana\\b|hamar`, 'మా |మన |हमार');
export const saysOurVillage = (question) => OURS.test(question.normalize('NFC'));

const MONEY = words(
  'money|spen[dt]|cost|budget|funds?\\b|amount|rupees?|sanction|planned|how much|kharch|entha\\b|enta\\b|dabbu|nidhu|paisa|paise|kitn',
  'ఖర్చు|ఎంత|డబ్బు|నిధు|రూపాయ|మంజూరు|బడ్జెట్|ఫండ్|खर्च|कितन|पैस|बजट|राशि|रुपय',
);
const WORKS = words(
  'works?\\b|projects?|activit|status|panulu|kaam\\b',
  'పని|పనులు|వర్క్|స్థితి|काम|कार्य|स्थिति',
);
const TOTAL = words('total|altogether|overall|all (?:the )?(?:works|money)|mott?h?am', 'మొత్తం|కुల|कुल');

const sector = (name) => (r) => r.sector === name;
const titled = (pattern) => (r) => pattern.test(r.title.en);

// First match wins, so the narrow topics come before the wide ones.
const TOPICS = [
  {
    match: words('street ?lights?|vee?dhi ?(?:deepa|light)', 'వీధి దీప|వీధి లైట్|స్ట్రీట్ లైట్|स्ट्रीट लाइट|सड़क बत्ती'),
    has: titled(/street light/i),
    isWork: true,
    name: { te: 'వీధి దీపాలు', en: 'Street lights', hi: 'स्ट्रीट लाइट', tenglish: 'Street lights' },
  },
  {
    match: words('roads?(?!band)|rod+u\\b|rasta|sadak', 'రోడ్|రహదారి|सड़क|रास्त'),
    has: titled(/\broad/i),
    isWork: true,
    name: { te: 'రోడ్లు', en: 'Roads', hi: 'सड़कें', tenglish: 'Roads' },
  },
  {
    match: words('water conservation|drip|irrigation', 'నీటి సంరక్షణ|బిందు సేద్యం|సాగునీ|जल संरक्षण|सिंचाई'),
    has: sector('Water Conservation'),
    name: { te: 'నీటి సంరక్షణ', en: 'Water conservation', hi: 'जल संरक्षण', tenglish: 'Water conservation' },
  },
  {
    match: words('ponds?\\b|cheruvu', 'చెరువు|तालाब'),
    has: titled(/\bpond/i),
    isWork: true,
    name: { te: 'చెరువులు', en: 'Ponds', hi: 'तालाब', tenglish: 'Ponds' },
  },
  {
    match: words('drinking water|water|ta+gu ?nee|manchi ?nee|neellu|peene|peyjal', 'తాగు ?నీ|త్రాగు ?నీ|మంచి ?నీ|నీళ్ళ|నీళ్ల|వాటర్|पानी|पेयजल|जल आपूर्ति'),
    has: sector('Drinking water'),
    name: { te: 'తాగునీరు', en: 'Drinking water', hi: 'पीने का पानी', tenglish: 'Drinking water' },
  },
  {
    match: words('sanitation|toilets?|waste|garbage|drainage|pari?shudh|chetta|marugu ?dodd|safai|swachh', 'పారిశుధ్య|పరిశుభ్ర|చెత్త|మరుగుదొడ్|టాయిలెట్|స్వచ్ఛ|शौचालय|टॉयलेट|स्वच्छ|सफाई|कचरा'),
    has: sector('Sanitation'),
    name: { te: 'పారిశుధ్యం', en: 'Sanitation', hi: 'स्वच्छता', tenglish: 'Sanitation' },
  },
  {
    match: words('health|hospital|aarogya|arogya|aspatri', 'ఆరోగ్య|ఆసుపత్రి|హాస్పిటల్|स्वास्थ्य|अस्पताल'),
    has: sector('Health'),
    name: { te: 'ఆరోగ్యం', en: 'Health', hi: 'स्वास्थ्य', tenglish: 'Health' },
  },
  {
    match: words('school|education|chaduvu|badi\\b', 'పాఠశాల|బడి|స్కూల్|విద్య(?!ుత్)|स्कूल|विद्यालय|शिक्षा'),
    has: sector('Education'),
    name: { te: 'విద్య', en: 'Education', hi: 'शिक्षा', tenglish: 'Education' },
  },
  {
    match: words('agricultur|farm|vyavasay|raithu|kisan|kheti', 'వ్యవసాయ|రైతు|कृषि|किसान|खेती'),
    has: sector('Agriculture'),
    name: { te: 'వ్యవసాయం', en: 'Agriculture', hi: 'कृषि', tenglish: 'Agriculture' },
  },
  {
    match: words('housing|houses?\\b|pmay|illu\\b|indlu|makaan|awas', 'ఇళ్ళ|ఇళ్ల|ఇల్లు|గృహ|आवास|मकान'),
    has: sector('Rural housing'),
    name: { te: 'గృహ నిర్మాణం', en: 'Rural housing', hi: 'ग्रामीण आवास', tenglish: 'Housing' },
  },
  {
    match: words('women|child|nutrition|anganwadi|mahila', 'మహిళ|శిశు|పిల్లల|అంగన్వాడీ|महिला|बाल विकास|आंगनवाड़ी'),
    has: sector('Women and child development'),
    name: { te: 'మహిళా శిశు సంక్షేమం', en: 'Women and child development', hi: 'महिला एवं बाल विकास', tenglish: 'Women and child' },
  },
  {
    match: words('salar|wages?\\b|honorarium|staff|jeeth|vetan', 'జీత|వేతన|సిబ్బంది|वेतन|मानदेय|कर्मचारी'),
    has: sector('Administrative & Technical Support'),
    name: { te: 'సిబ్బంది వేతనాలు', en: 'Staff wages', hi: 'कर्मचारी वेतन', tenglish: 'Staff wages' },
  },
  {
    match: words('ration|pds\\b', 'రేషన్|राशन'),
    has: sector('Public distribution system'),
    name: { te: 'రేషన్ పంపిణీ', en: 'Public distribution system', hi: 'राशन वितरण', tenglish: 'PDS' },
  },
  {
    match: words('poverty|shg|self.help|pedarik', 'పేదరిక|స్వయం సహాయక|పొదుపు సంఘ|गरीबी|स्वयं सहायता'),
    has: sector('Poverty allevation programme'),
    name: { te: 'పేదరిక నిర్మూలన', en: 'Poverty alleviation', hi: 'गरीबी उन्मूलन', tenglish: 'Poverty alleviation' },
  },
  {
    match: words('animal|veterinar|cattle|pashu', 'పశు|पशु'),
    has: sector('Animal husbandry'),
    name: { te: 'పశు సంవర్ధనం', en: 'Animal husbandry', hi: 'पशुपालन', tenglish: 'Animal husbandry' },
  },
  {
    match: words('gas\\b|ujjwala', 'గ్యాస్|గాస్|गैस|उज्ज्वला'),
    has: sector('Fuel and fodder'),
    name: { te: 'గ్యాస్ కనెక్షన్లు', en: 'Gas connections', hi: 'गैस कनेक्शन', tenglish: 'Gas connections' },
  },
  {
    match: words('electricity|power supply|current\\b|vidyut|bijli', 'విద్యుత్|కరెంట్|बिजली'),
    has: sector('Rural electrification'),
    name: { te: 'గ్రామీణ విద్యుత్', en: 'Rural electrification', hi: 'ग्रामीण विद्युतीकरण', tenglish: 'Electricity' },
  },
];

const EVERYTHING = {
  has: () => true,
  name: { te: 'మొత్తం పనులు', en: 'All works', hi: 'सभी काम', tenglish: 'All works' },
};

// Things people ask about that may have no record at all. The AI tends to pick some other
// work for these, so code checks the titles itself.
const THINGS = [
  [words('bridges?\\b|vantena', 'వంతెన|బ్రిడ్జ|पुल(?!ि)'), /bridge/i],
  [words('culverts?\\b', 'కల్వర్ట్|पुलिया'), /culvert/i],
  [words('bus (?:stop|stand|shelter)', 'బస్ ?స్టాప్|బస్ ?స్టాండ్|बस स्टैंड'), /bus (stop|stand|shelter)/i],
  [words('library|librar', 'గ్రంథాలయ|లైబ్రరీ|पुस्तकालय'), /library/i],
  [words('parks?\\b|play ?ground|stadium', 'పార్క్|ఆట స్థలం|क्रीड़ांगन|खेल का मैदान'), /park|play ?ground|stadium/i],
];
const POLITICS = words('vote|election|party', 'ఓటు|ఎన్నిక|वोट|चुनाव');

const PAPERWORK = words('rti|fees?\\b|right to', 'సమాచార హక్కు|ఫీజు|सूचना का अधिकार|शुल्क|फीस');

// True when the question asks about works or public money, so it needs the village's records.
export function asksWorks(question) {
  const q = question.normalize('NFC');
  if (notVillage(q) || PAPERWORK.test(q) || POLITICS.test(q)) return false;
  return MONEY.test(q) || WORKS.test(q) || TOPICS.some((t) => t.match.test(q));
}

// True when the question is about something that no record title mentions.
export function noRecordFor(question, records) {
  const q = question.normalize('NFC');
  if (POLITICS.test(q)) return false;
  if (notVillage(q) || !isVillage(q)) return false;
  return THINGS.some(([asked, title]) => asked.test(q) && !records.some((r) => title.test(r.title.en)));
}

// The topic the question is clearly about, or null to let the AI decide.
export function matchTopic(question) {
  const q = question.normalize('NFC');
  if (LEAVE_TO_AI.test(q)) return null;
  const asks = MONEY.test(q) || WORKS.test(q) || q.trim().split(/\s+/).length <= 3;
  const topic = TOPICS.find((t) => t.match.test(q));
  if (topic) return asks && aboutVillage(topic, q) ? topic : null;
  return TOTAL.test(q) && (MONEY.test(q) || WORKS.test(q)) && aboutVillage(EVERYTHING, q) ? EVERYTHING : null;
}

const STATUS = {
  te: { inProgress: 'జరుగుతోంది', notStarted: 'ఇంకా మొదలవలేదు', completed: 'పూర్తయింది', null: 'స్థితి నమోదు లేదు' },
  en: { inProgress: 'in progress', notStarted: 'not started', completed: 'completed', null: 'status not recorded' },
  hi: { inProgress: 'काम जारी है', notStarted: 'अभी शुरू नहीं हुआ', completed: 'पूरा हो गया', null: 'स्थिति दर्ज नहीं' },
  tenglish: { inProgress: 'work జరుగుతోంది', notStarted: 'ఇంకా start కాలేదు', completed: 'complete అయింది', null: 'status record లేదు' },
};

// {p} = planned total, {s} = recorded spending, {k} = works with recorded spending, {a} = biggest planned amount.
const PHRASES = {
  te: {
    sample: ' (నమూనా సమాచారం)', count: (n) => `${n} ${n === 1 ? 'పని' : 'పనులు'}`, planned: 'మంజూరు {p} రూపాయలు', noPlanned: 'మంజూరు మొత్తం నమోదు లేదు',
    spent: 'ఖర్చు {s} రూపాయలు', onlyFor: ' ({k} పనులకు మాత్రమే నమోదు)', noSpent: 'ఖర్చు నమోదు కాలేదు',
    biggest: 'పెద్ద పని: {title}, {a} రూపాయలు, {status}.', first: 'పని: {title}, {status}.',
  },
  en: {
    sample: ' (sample data)', count: (n) => `${n} ${n === 1 ? 'work' : 'works'}`, planned: 'planned {p} rupees', noPlanned: 'no planned amount recorded',
    spent: 'spent {s} rupees', onlyFor: ' (recorded for {k})', noSpent: 'spending not recorded',
    biggest: 'Biggest work: {title}, {a} rupees, {status}.', first: 'Work: {title}, {status}.',
  },
  hi: {
    sample: ' (नमूना डेटा)', count: (n) => `${n} काम`, planned: 'स्वीकृत {p} रुपये', noPlanned: 'स्वीकृत राशि दर्ज नहीं',
    spent: 'खर्च {s} रुपये', onlyFor: ' (सिर्फ {k} काम में दर्ज)', noSpent: 'खर्च दर्ज नहीं',
    biggest: 'सबसे बड़ा काम: {title}, {a} रुपये, {status}।', first: 'काम: {title}, {status}।',
  },
  tenglish: {
    sample: ' (sample data)', count: (n) => `${n} works`, planned: 'planned {p} రూపాయలు', noPlanned: 'planned amount record లేదు',
    spent: 'spent {s} రూపాయలు', onlyFor: ' ({k} work(s) కి మాత్రమే record అయింది)', noSpent: 'spending not recorded',
    biggest: 'పెద్ద work: {title}, {a} రూపాయలు, {status}.', first: 'Work: {title}, {status}.',
  },
};

const fill = (template, values) => template.replace(/\{(\w+)\}/g, (_, key) => values[key]);

// {k} of {n} works. Both approvals missing on every work is said in one sentence.
const NOTES = {
  te: {
    both: 'సాంకేతిక, పరిపాలనా ఆమోదం పూర్తి కాలేదు', technical: 'సాంకేతిక ఆమోదం పూర్తి కాలేదు',
    administrative: 'పరిపాలనా ఆమోదం పూర్తి కాలేదు', spending: 'ఖర్చు నమోదు కాలేదు', some: ' ({n} పనుల్లో {k})', stop: '.',
  },
  en: {
    both: 'Technical and administrative approval not done', technical: 'Technical approval not done',
    administrative: 'Administrative approval not done', spending: 'Spending not recorded', some: ' for {k} of {n} works', stop: '.',
  },
  hi: {
    both: 'तकनीकी और प्रशासनिक मंजूरी नहीं हुई है', technical: 'तकनीकी मंजूरी नहीं हुई है',
    administrative: 'प्रशासनिक मंजूरी नहीं हुई है', spending: 'खर्च दर्ज नहीं', some: ' ({n} में से {k} काम)', stop: '।',
  },
  tenglish: {
    both: 'Technical, administrative approval not done', technical: 'Technical approval not done',
    administrative: 'Administrative approval not done', spending: 'Spending not recorded', some: ' ({n} works లో {k})', stop: '.',
  },
};

const note = (language, key, k, n) => NOTES[language][key] + (k < n ? fill(NOTES[language].some, { k, n }) : '') + NOTES[language].stop;

// Which approvals the plan file marks "not done".
export function approvalNote(works, language) {
  const n = works.length;
  const t = works.filter((r) => /Technical approval: not done/.test(r.text)).length;
  const a = works.filter((r) => /Administrative approval: not done/.test(r.text)).length;
  if (t === n && a === n && n) return note(language, 'both', n, n);
  return [t && note(language, 'technical', t, n), a && note(language, 'administrative', a, n)].filter(Boolean).join(' ');
}

export function spendingNote(works, language) {
  const k = works.filter((r) => r.spent === null).length;
  return k ? note(language, 'spending', k, works.length) : '';
}

const sum = (records, key) => {
  const known = records.map((r) => r[key]).filter(Number.isFinite);
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
};

// A complaint that names a topic: that topic, unless it is about something else we leave alone.
function complaintTopic(question) {
  const q = question.normalize('NFC');
  if (!isComplaint(q) || POLITICS.test(q)) return null;
  const topic = TOPICS.find((t) => t.match.test(q));
  return topic && aboutVillage(topic, q) ? topic : null;
}

// { reply, total, amounts, sources, works } for a sector question, a money question or a complaint, or null.
export function sectorAnswer(question, language, records) {
  const topic = complaintTopic(question) ?? matchTopic(question);
  const works = topic ? records.filter((r) => r.type === 'work' && topic.has(r)) : [];
  if (!works.length) return null;

  const P = PHRASES[language];
  const planned = sum(works, 'planned');
  const spent = sum(works, 'spent');
  const recorded = works.filter((r) => Number.isFinite(r.spent)).length;
  const biggest = works.reduce((best, r) => ((r.planned ?? 0) > (best.planned ?? 0) ? r : best));

  const money = [
    planned === null ? P.noPlanned : fill(P.planned, { p: rupees(planned) }),
    spent === null
      ? P.noSpent
      : fill(P.spent, { s: rupees(spent) }) + (recorded < works.length ? fill(P.onlyFor, { k: recorded }) : ''),
  ].join(', ');
  const sample = works.some((r) => r.source.isDemo) ? P.sample : '';
  const second = fill(biggest.planned ? P.biggest : P.first, {
    title: (language === 'te' && biggest.title.te) || biggest.title.en,
    a: biggest.planned ? rupees(biggest.planned) : '',
    status: STATUS[language][biggest.status],
  });

  // One entry for the whole report, not one per activity.
  const { source } = biggest;
  const stop = language === 'hi' ? '।' : '.';
  const total = `${HOME_NAME[language]}, ${topic.name[language]}${sample}: ${P.count(works.length)}, ${money}${stop}`;
  return {
    total,
    reply: [`${total} ${second}`, approvalNote(works, language)].filter(Boolean).join(' '),
    amounts: planned !== null && spent !== null ? { planned, spent, balance: planned - spent } : null,
    works,
    sources: [{ ...source, title: source.title.replace(/, activity \d+$/, ''), isDemo: works.some((r) => r.source.isDemo) }],
  };
}
