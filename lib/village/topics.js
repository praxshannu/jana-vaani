// The subjects answered from records by code: how each is asked for, and which records it covers.
import { words } from '../words.js';

const sector = (name) => (r) => r.sector === name;
const titled = (pattern) => (r) => pattern.test(r.title.en);

// First match wins, so the narrow topics come before the wide ones.
export const TOPICS = [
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
    match: words('electricity|power supply|current\\b(?! (?:official|rules?|guid|scheme|law|fees?|list|price|rate|status|year|month|version|address))|vidyut|bijli', 'విద్యుత్|కరెంట్|बिजली'),
    has: sector('Rural electrification'),
    name: { te: 'గ్రామీణ విద్యుత్', en: 'Rural electrification', hi: 'ग्रामीण विद्युतीकरण', tenglish: 'Electricity' },
  },
];

export const EVERYTHING = {
  has: () => true,
  name: { te: 'మొత్తం పనులు', en: 'All works', hi: 'सभी काम', tenglish: 'All works' },
};

// Things people ask about that may have no record at all. The AI tends to pick some other
// work for these, so code checks the titles itself.
export const THINGS = [
  [words('bridges?\\b|vantena', 'వంతెన|బ్రిడ్జ|पुल(?!ि)'), /bridge/i],
  [words('culverts?\\b', 'కల్వర్ట్|पुलिया'), /culvert/i],
  [words('bus (?:stop|stand|shelter)', 'బస్ ?స్టాప్|బస్ ?స్టాండ్|बस स्टैंड'), /bus (stop|stand|shelter)/i],
  [words('library|librar', 'గ్రంథాలయ|లైబ్రరీ|पुस्तकालय'), /library/i],
  [words('parks?\\b|play ?ground|stadium', 'పార్క్|ఆట స్థలం|क्रीड़ांगन|खेल का मैदान'), /park|play ?ground|stadium/i],
];
