// What the citizen wants to know or get done, from the words of the message: the meaning of a word,
// money planned, released or spent, a change over time, an audit finding, a scheme, a page, an office.
// Plain code in four ways of writing. It names a goal only; it never decides a fact.
import { oneSlip } from './router/lexicon.js';
import { words } from './words.js';

const has = (pattern, text) => pattern.test(text.normalize('NFC'));

const PLANNED = words('allo+cat\\w*|alocat\\w*|allot\\w*|set aside|earmark\\w*|sanction\\w*|budget(?:ed)?\\b|proposed|provision(?:ed)?\\b|ketayi\\w*|manjuru?\\w*|aavant\\w*', 'కేటాయి|మంజూరు|బడ్జెట్|आवंट|आबंट|मंज़?ूर|स्वीकृत|बजट');
const RELEASED = words('releas\\w*|disburs\\w*|vidudala\\w*', 'విడుదల|जारी');
const SPENT = words('spen[dt]\\w*|expenditure|(?:actually|really|fully|was|were|been) used|kharch\\w*', 'ఖర్చు|వ్యయం|खर्च|ख़र्च|व्यय');
const MONEY = words('money|funds?\\b|crores?\\b|lakhs?\\b|rupees|dabbu\\w*|nidhulu|paisa|paise', 'డబ్బు|నిధు|కోట్ల|రూపాయ|पैस|राशि|निधि|करोड़|रुपय');
const HOW_MUCH = words('how much|total (?:spent|spending|released|allocated|sanctioned|money|amount)|what (?:is|was) the (?:amount|allocation|budget|spending|expenditure)|entha\\b|enta\\b|kitn\\w+', 'ఎంత|कितन');
// "How much did my village get": a place receives public money.
const PLACE_GOT = words('how much (?:did|has|have) (?:my|our|the) (?:village|panchayat|district|town|mandal|area)\\w* (?:get|got|receive\\w*|been given)|how much .{0,40}(?:given|got|came|received|lent) .{0,40}district|how much .{0,30}district .{0,20}(?:get|got|receive\\w*)', '(?:గ్రామ|ఊరి|జిల్లా|పట్టణ)[^ ]* (?:ఎంత|ఎన్ని) (?:వచ్చ|ఇచ్చ|అంద)|(?:गाँव|गांव|ज़?िले|शहर) को कितना (?:मिला|दिया)');
const CHANGED = words('chang(?:e|ed|es)\\b|(?:cut|slash)(?:s|ed|ting)? (?:the |down )?(?:money|funds?|budget|spending)|increas\\w*|decreas\\w*|reduc(?:e|ed|tion)\\b|(?:go|went|gone) (?:up|down)|compar\\w*|bigger|smaller|higher|lower|more than last|less than last|perigi\\w*|taggi\\w*|maarin\\w*|badla\\b|badha\\b|ghata\\b', 'పెరిగ|తగ్గ|మారి|మార్పు|పోల్చ|बदल|बढ़|घट|तुलना');
const SINCE = words('since|last year|previous year|over time|over the years|gata|kritam|pichh?le', 'గత |క్రితం|పోయిన సంవత్సర|पिछले|पिछली|साल से');
// Fees, prices and one person's own money are not public spending.
const PERSONAL = words('fees?\\b|charges?\\b|price|salary|wages?\\b|my (?:pension|loan|bill|subsidy|scholarship|payment|salary)|(?:can|will|do|does|should) (?:i|we|he|she|they|farmers|women|students|widows|people|workers) (?:get|pay|receive|spend|need)|at home\\b|my (?:house|home)|ghar (?:mein|me|ka|ki)\\b|intlo|tax(?:es)?\\b|bill\\b', 'ఫీజు|రుసుము|ధర |జీతం|పన్ను|బిల్లు|నాకు ఎంత|ఇంట్లో|घर (?:में|का|की)|शुल्क|फीस|फ़ीस|कीमत|वेतन|मुझे कितन|टैक्स|बिल ');

// 'released', 'actual' or 'budget': which money is asked about. Spending is said in many ways, and
// "how much of the budget was spent" is about spending.
export function stageOf(q) {
  if (has(RELEASED, q)) return 'released';
  if (has(SPENT, q)) return 'actual';
  return has(PLANNED, q) ? 'budget' : null;
}

// Words that name no subject. Anything left over in a message does: "the bridge", "a new meter".
const PLAIN = /^(?:how|much|money|funds?|rupees|crores?|lakhs?|was|were|is|are|did|do|does|has|have|had|been|they|it|the|a|an|in|on|for|of|to|by|from|and|so|then|now|my|our|we|us|i|you|can|will|actually|really|total|totally|all|altogether|spen[dt]|expenditure|allo+cat\w*|allot\w*|sanction\w*|releas\w*|budget|planned|amount|last|this|previous|year|years|since|what|which|chang\w*|increas\w*|decreas\w*|compar\w*|with|over|time|government|govt|state|andhra|pradesh|ap|tell|me|please|show|got|get|receiv\w*|given|who|whom|should|contact|ask|meet|go|approach|visit|department|office|officer|right|correct|entha|enta|dabbu|kharch\w*|chesaru|ayindi|vachindi|gata|ee|ye|samvatsaram|evarini|adagali|vellali|vellaali|kalavali|kitna|kitne|kharcha|hua|hui|kiya|pichle|saal|is|ka|ki|ke|ne|ko|kis|vibhag|kare[nm]?|ఎంత|డబ్బు|నిధులు|ఖర్చు|చేశారు|చేసారు|అయింది|అయ్యింది|కేటాయించారు|మంజూరు|విడుదల|వచ్చింది|వచ్చాయి|ఇచ్చారు|గత|ఈ|పోయిన|సంవత్సరం|సంవత్సరంలో|ఏడాది|మొత్తం|నిజంగా|వారు|వాళ్ళు|ప్రభుత్వం|రాష్ట్రం|రాష్ట్ర|ఏం|ఏమి|మారింది|మార్పు|నుండి|నుంచి|బడ్జెట్|లో|మా|నా|నేను|మన|ఏ|ఎవరిని|శాఖను|శాఖ|కార్యాలయం|సంప్రదించాలి|అడగాలి|వెళ్ళాలి|వెళ్లాలి|కలవాలి|कितना|कितने|कितनी|पैसा|पैसे|राशि|खर्च|ख़र्च|हुआ|हुए|हुई|किया|किए|आवंटित|मंज़ूर|जारी|मिला|पिछले|इस|साल|वर्ष|से|में|का|की|के|ने|को|कुल|उन्होंने|सरकार|राज्य|बजट|क्या|बदला|बदलाव|असल|सच|वास्तव|है|था|मेरे|हमारे|मुझे|किस|किससे|विभाग|कार्यालय|संपर्क|करूँ|करूं|करें|करना|चाहिए|मिलूँ|जाऊँ)$/i;
export const namesNothing = (q) => (q.normalize('NFC').match(/[a-z]+|[\u0900-\u0d7f]+/gi) ?? []).every((w) => PLAIN.test(w));

export const asksHowMuch = (q) => has(HOW_MUCH, q) && !has(PERSONAL, q);

// { stage, compare } of a question about public money, or null.
export function moneyIntent(q) {
  if (has(PERSONAL, q)) return null;
  const stage = stageOf(q);
  const compare = has(CHANGED, q) && (has(SINCE, q) || !!stage || has(MONEY, q));
  if (compare) return { goal: 'comparison', stage: stage === 'actual' ? 'actual' : 'budget', compare };
  if (has(PLACE_GOT, q)) return { goal: 'allocation', stage: stage ?? 'budget', compare: false };
  if (!has(HOW_MUCH, q) && !(stage && has(MONEY, q))) return null;
  if (!stage && !has(MONEY, q)) return null;
  const goal = { released: 'release', actual: 'spending' }[stage] ?? 'allocation';
  return { goal, stage: stage ?? 'budget', compare: false };
}

// Words about public money with one letter wrong, put right. Ordinary words close to them are left alone.
const KNOWN = 'much money spend spent budget health school schools hospital hospitals education allocated allocation allotted sanctioned released expenditure district districts village pension pensions farmers farmer housing irrigation electricity scheme schemes agriculture industries department changed increased police tourism forest transport'.split(' ');
const LEAVE = new Set('send sent went seen spelt month monkey mouth such mush budge heath hosted loused scene scenes farmed armers house houses police policy'.split(' '));
export const spelled = (q) => q.replace(/\bhow mch\b/gi, 'how much').replace(/[a-z]{4,}/gi, (w) => {
  const low = w.toLowerCase();
  return KNOWN.includes(low) || LEAVE.has(low) ? w : KNOWN.find((k) => k[0] === low[0] && Math.max(k.length, low.length) >= 5 && oneSlip(low, k)) ?? w;
});

// "Budget for police 2026-27?", "money for tribal welfare": a money question of a few words, about a
// subject the caller has already found in it.
const WANTS_STEPS = words('how (?:to|do|can)|where|who\\b|whom|why|apply|ela\\b|kaise', 'ఎలా|ఎక్కడ|ఎవరు|ఎందుకు|कैसे|कहाँ|कौन|क्यों');
export function shortMoneyIntent(q) {
  if (q.trim().split(/\s+/).length > 12 || has(PERSONAL, q) || has(WANTS_STEPS, q) || has(TROUBLE, q)) return null;
  const stage = stageOf(q);
  if (!stage && !has(MONEY, q)) return null;
  return { goal: { released: 'release', actual: 'spending' }[stage] ?? 'allocation', stage: stage ?? 'budget', compare: false };
}

const financialYear = (from) => `${from}-${String((from + 1) % 100).padStart(2, '0')}`;
// The financial year runs from April to March.
export const currentYear = (now = new Date()) => financialYear(now.getUTCMonth() >= 3 ? now.getUTCFullYear() : now.getUTCFullYear() - 1);
export const yearBefore = (year) => financialYear(Number(year.slice(0, 4)) - 1);

const THIS_YEAR = words('this year|current year|this financial year|ee (?:year|samvatsaram|edadi)|is (?:saal|varsh)', 'ఈ (?:సంవత్సర|ఏడాది|ఏడు)|इस (?:साल|वर्ष)');
const LAST_YEAR = words('last year|previous year|last financial year|gata (?:samvatsaram|year|edadi)|poyina (?:samvatsaram|year)|pich(?:h)?le (?:saal|varsh)', '(?:గత|పోయిన|క్రితం) (?:సంవత్సర|ఏడాది|ఏడు)|पिछले (?:साल|वर्ष)');
// The year named in the message, as "2025-26", or null.
export function periodAsked(q, now) {
  const m = q.match(/(?<!\d)(20\d{2})\s?[-–/]\s?(?:20)?(\d{2})(?!\d)/);
  if (m && Number(m[2]) === (Number(m[1]) + 1) % 100) return `${m[1]}-${m[2]}`;
  if (has(LAST_YEAR, q)) return yearBefore(currentYear(now));
  return has(THIS_YEAR, q) ? currentYear(now) : null;
}

export const AUDIT = words('audit\\w*|\\bcag\\b|comptroller', 'ఆడిట్|కాగ్ |ऑडिट|लेखा ?परीक्षा|कैग');
const STOLEN = words('steal|stole|stolen|theft|thie(?:f|ves)|corrupt\\w*|scam|fraud|loot\\w*|cheat\\w*|dongi?lin\\w*|dochuk\\w*|tinnar\\w*|chori|ghotala', 'దొంగ|దోచ|అవినీతి|కాజేశ|తినేశ|మోసం|चोरी|चुरा|भ्रष्ट|घोटाल|गबन|खा गए');
export const asksIfStolen = (q) => has(STOLEN, q);

const WHERE_WENT = words("where (?:did|has|have|is) (?:it|the money|that money|all the money|this money|the funds?|they)?.{0,12}(?:go|gone|went|going)|where is (?:it|the money|that money)|ekkadiki (?:po|vel)\\w*|emayy?indi|kahan? (?:gaya|gayi|gaye)", 'ఎక్కడికి (?:పోయ|వెళ్|వెళ్ళ)|ఏమైంది|ఏమయ్యింది|ఏమయింది|कहाँ (?:गया|गए|गई)|कहां (?:गया|गए|गई)');
export const asksWhereMoneyWent = (q) => has(WHERE_WENT, q) && (has(PLANNED, q) || has(MONEY, q) || has(RELEASED, q));

const PENSION = words('pensions?\\b|pinchan\\w*|penshan\\w*|penchan\\w*', 'పెన్షన్|పింఛన్|పింఛను|पेंशन');
const TROUBLE = words("stop(?:ped)?\\b|not (?:come|received|credited|getting|given)|(?:did ?n.?t|has ?n.?t|have ?n.?t) (?:come|get|receive)|cancel\\w*|removed|cut\\b|aagi\\w*|raledu|rale\\b|raavatledu|band\\b|nahi(?:n)? (?:aa|mil)\\w*|ruk", 'ఆగి|ఆగింది|ఆపేశ|రాలేదు|రావట్లేదు|రావడం లేదు|పడలేదు|తీసేశ|రద్దు|बंद|नहीं (?:आ|मिल)|रुक|कट ग|रद्द');
const WELFARE_PENSION = words('old ?age|widow\\w*|disab\\w*|single wom[ae]n|weaver|fisher\\w*|toddy|dappu|transgender|dialysis|ntr bharosa|bharosa|welfare|social|monthly 4000|vruddh\\w*|vitantu\\w*|vidhwa|viklang|divyang\\w*|secretariat', 'వృద్ధ|వితంతు|దివ్యాంగ|వికలాంగ|ఒంటరి|చేనేత|మత్స్య|భరోసా|సామాజిక|ముసలి|वृद्ध|विधवा|दिव्यांग|विकलांग|भरोसा|सामाजिक|बुज़?ुर्ग');
const JOB_PENSION = words('retire\\w*|government (?:job|employee|servant|service|teacher)|govt|ex-?service|family pension|treasury|udyog\\w*|sarkari naukri', 'రిటైర|పదవీ ?విరమణ|ప్రభుత్వ ఉద్యోగ|విశ్రాంత|ట్రెజరీ|सेवानिवृत्त|रिटायर|सरकारी (?:नौकरी|कर्मचारी)');
export const pensionTrouble = (q) => has(PENSION, q) && has(TROUBLE, q);
export const pensionKind = (q) => (has(JOB_PENSION, q) ? 'job' : has(WELFARE_PENSION, q) ? 'welfare' : null);

const DIRTY_WATER = [words('water\\b|neellu|nillu|neeru|paani|pani\\b|tap\\b', 'నీళ్|నీరు|నీటి|పంపు|पानी|नल '), words('dirty|muddy|smell\\w*|colou?r\\w*|yellow|contaminat\\w*|unclean|worms?\\b|not clean|murik\\w*|ganda|gandha', 'మురికి|వాసన|రంగు|పురుగు|కలుషిత|శుభ్రంగా లే|गंदा|गन्दा|बदबू|मैला|कीड़|दूषित')];
export const dirtyWater = (q) => DIRTY_WATER.every((p) => has(p, q));
const BILL = words('bills?\\b|billu', 'బిల్లు|बिल');
export const mentionsBill = (q) => has(BILL, q);
const POWER = words('electric\\w*|power|current\\b|energy|bijli|vidyut', 'కరెంట్|విద్యుత్|बिजली');
export const mentionsPower = (q) => has(POWER, q);

const OUTPUT = words('crops? (?:was|were|is|are|came) (?:very )?good|good crops?|output|production|produc(?:ed|tion)|yield|harvest|utpatti|digubadi|paidavar', 'ఉత్పత్తి|దిగుబడి|उत्पादन|पैदावार|उपज');
const UP = words('good\\b|rose|risen|rise|increas\\w*|grew|grown|went up|more\\b|higher|perigi\\w*|badh\\w*', 'పెరిగ|ఎక్కువ|बढ़|ज़्यादा|ज्यादा');
const FARMERS = words('farmers?\\b|raithu\\w*|rythu\\w*|kisan\\w*', 'రైతు|किसान');
const LESS = words('less\\b|low(?:er)?\\b|nothing|loss\\w*|did ?n.?t get|not get|poor(?:er)?\\b|takkuv\\w*|kam\\b|nuksan', 'తక్కువ|నష్ట|రాలేదు|कम |कम$|नुकसान|घाटा');
export const outputButLess = (q) => [OUTPUT, UP, FARMERS, LESS].every((p) => has(p, q));

const WHICH_SCHEMES = words("(?:which|what|any|whether any) (?:\\w+ ){0,3}schemes?\\b.*(?:me\\b|us\\b|my|our|i\\b|we\\b|apply|eligible|available)|schemes? (?:for|that suit|i can|can i|do i|am i)|(?:ye|emi|em|e) (?:schemes?|pathakalu)|kaun ?si yojana\\w*", '(?:ఏ|ఏయే|ఎలాంటి|ఏమేమి) (?:ప్రభుత్వ )?(?:పథకా|స్కీ)|పథకాలు (?:వర్తిస్తా|ఉన్నా|వస్తా)|(?:कौन|कौन-कौन) ?(?:सी|से)? ?(?:सरकारी )?योजना|योजनाएँ? (?:लागू|मिल)');
export const asksWhichSchemes = (q) => has(WHICH_SCHEMES, q);

const MISSING = words("(?:what|which) (?:information|data|details?|records?|figures?) (?:is|are) (?:missing|not (?:available|there|given))|what (?:is|are) (?:missing|not (?:known|available))|what (?:do|don.?t) (?:you|we) (?:not )?(?:know|have)|em(?:i)? (?:samacharam|information) ledu|kya (?:jankari|jaankari) nahi", '(?:ఏ|ఏమి|ఏం) (?:సమాచారం|వివరాలు|రికార్డులు) (?:లేదు|లేవు|లేని)|ఏం తెలియదు|(?:कौन ?सी|क्या) जानकारी (?:नहीं|गायब|कम)|क्या पता नहीं');
export const asksWhatIsMissing = (q) => has(MISSING, q);

const WHICH_OFFICE = words("(?:which|what) (?:department|office|officer)\\b.{0,30}(?:contact|go|ask|meet|approach|handle|responsible)|(?:whom|who) (?:should|do|can) i (?:contact|ask|meet|approach)|(?:ye|e) (?:department|office|shakha)|kaun ?sa (?:vibhag|department|office)|kis (?:vibhag|office)", '(?:ఏ|ఎవరి) (?:శాఖ|కార్యాలయ|ఆఫీస్|అధికారి)[^ ]* ?(?:ని |ను |కి |కు )?(?:సంప్రదిం|అడగ|వెళ్|కలవ)|ఎవరిని (?:సంప్రదిం|అడగ|కలవ)|(?:किस|कौन ?से) (?:विभाग|कार्यालय|दफ़?्तर|अधिकारी)|किससे (?:संपर्क|मिल)');
export const asksWhichOffice = (q) => has(WHICH_OFFICE, q);

const SHOW_PAGE = words("(?:show|open|see|view|give)\\b.{0,20}(?:page|original|source|(?:the|this|that) (?:report|document))|(?:page|original|report|source) (?:chup\\w*|dikha\\w*)|explain (?:it|this|that)\\b", '(?:పేజీ|అసలు పత్రం|రిపోర్ట్|ఆధారం) ?(?:ని|ను)? ?చూపి|(?:ఇది|దీన్ని|అది) ?(?:నాకు )?(?:వివరిం|అర్థమయ్యేలా)|(?:पेज|पन्ना|मूल|रिपोर्ट|स्रोत) (?:दिखा|खोल)|(?:इसे|यह) (?:मुझे )?समझा');
export const asksForPage = (q) => has(SHOW_PAGE, q);

const APPLY_FOR_ME = words("(?:please )?(?:apply|submit|fill|register|file)\\b.{0,30}(?:for me|on my behalf|for us)|na(?:a)? tarafun\\w*|(?:meere|meeru) apply chey\\w*|mere liye (?:aavedan|apply)", '(?:నా|మా) (?:తరఫున|తరపున|కోసం) ?(?:మీరే )?(?:దరఖాస్తు|అప్లై|ఫిర్యాదు)|(?:మీరే|మీరు) (?:నాకు )?(?:దరఖాస్తు|అప్లై) చే|मेरे (?:लिए|बदले|तरफ़?) (?:से )?(?:आप )?(?:आवेदन|अप्लाई|शिकायत)|आप ही (?:आवेदन|अप्लाई)');
export const asksToApply = (q) => has(APPLY_FOR_ME, q);

const OLD_ORDER = words("(?:old|earlier|previous|new|other|another|two) (?:g\\.?o\\.?s?|orders?|rules?|circulars?|reports?|documents?)\\b.{0,60}(?:differ\\w*|says? (?:something|other)|conflict\\w*|not the same|contradict\\w*|which (?:one )?(?:is|applies))|which (?:order|g\\.?o\\.?) (?:applies|is (?:correct|valid|latest))|paata (?:go|order)", '(?:పాత|మునుపటి|ముందు|కొత్త|రెండు) (?:జీవో|జీఓ|ఉత్తర్వు|ఆర్డర్|నియమ|రిపోర్ట్)[^.?]*(?:వేరే|వేరుగా|తేడా|భిన్న)|(?:पुराना|पुराने|पहले का|नया|दो) (?:आदेश|जीओ|नियम|रिपोर्ट)[^.?।]*(?:अलग|कुछ और|फ़?र्क)');
export const asksAboutOldOrder = (q) => has(OLD_ORDER, q);
export const orderNumbers = (q) => [...q.matchAll(/(?:g\.? ?o\.?|జీవో|జీఓ|जीओ|order)[^\d]{0,14}(\d{1,4})(?!\d)/gi)].map((m) => m[1]);

// "in Telugu", "తెలుగులో", "हिंदी में": the language asked for, or null.
const LANGUAGE_ASKED = [
  ['te', words('in telugu\\b|telugu ?lo\\b|telugu mein', 'తెలుగులో|तेलुगु में|तेलुगू में')],
  ['hi', words('in hindi\\b|hindi ?(?:lo|mein|me)\\b', 'హిందీలో|हिंदी में|हिन्दी में')],
  ['en', words('in english\\b|english ?(?:lo|mein|me)\\b', 'ఇంగ్లీషులో|ఇంగ్లీష్‌?లో|ఆంగ్లంలో|अंग्रेज़?ी में|इंग्लिश में')],
];
const TELL = words('explain|tell|say|show|give|read|translate|answer|speak|chepp\\w*|vivar\\w*|bata\\w*|samjha\\w*', 'చెప్ప|వివరి|చూపి|అనువ|बता|समझा|दिखा|कह');
export const languageAsked = (q) => (has(TELL, q) ? LANGUAGE_ASKED.find(([, p]) => has(p, q))?.[0] ?? null : null);
