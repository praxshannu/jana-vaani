// What code decides before any AI call: danger, sick animals, politics, unclear messages
// and a person's own case. Secrets (OTP, Aadhaar) are found by redact() in text.js.
import { words } from './words.js';

const test = (pattern, text) => pattern.test(text.normalize('NFC'));

const SELF_HARM = words(
  'suicide|kill myself|want to die|end my life|chanipovali|chachipovali',
  'ఆత్మహత్య|చనిపోవాలని|చచ్చిపోవాలని|आत्महत्या|मरना चाहत',
);
const DANGER = words(
  'on fire\\b|caught fire|fire (?:accident|broke out)|there(?:\'s| is) (?:a )?fire|(?:met with|been in) an accident|' +
    'accident (?:happened|ayindi|jarigindi|ho gaya)|there(?:\'s| is| has been) an accident|' +
    '(?:is|are) (?:attacking|beating|threatening|chasing) (?:me|us|my)|(?:kill|killing) (?:me|us)\\b|drowning|gas (?:is )?leak|' +
    'mantalu|agni pramadam|champesta|champutha|kodutunn|aag lag|maar rah|' +
    '(?:house|home|shop|hut|building|school|temple|crops?|field|car|bus)s? (?:is|are) burning(?! (?:too|more|a lot))|smoke and (?:fire|flames)|flames (?:in|from|inside)|' +
    '(?:is|are) hurting (?:me|us)\\b|save me\\b(?! (?:money|time|some|the|a\\b|from (?:paying|filing)))|' +
    '(?:nannu|mammalni) (?:kaapaadu|kaapadu|kapadu|kaapada|kapada|kaapaada|rakshinch)|(?:illu|intlo|gudise|shop|panta) (?:kaalipot|kalipot)|tagalabad',
  'అగ్గి అంటుక|(?:ఇల్లు|ఇంట్లో|గుడిసె|షాపు|పంట|పొలం) (?:కాలిపోతో|కాలిపోతు)|తగలబడ|(?:నన్ను|మమ్మల్ని) (?:కాపాడ|రక్షించ)|घर जल रहा|मकान जल रहा|(?:मुझे|हमें) बचाओ|మంటలు|అగ్ని ప్రమాదం|నిప్పు అంటుక|ప్రమాదం (?:జరిగింది|అయింది)|యాక్సిడెంట్ (?:అయింది|జరిగింది)|చంపేస్తా|చంపుతా|చంపుతున్న|కొడుతున్న|మునిగిపోతు|గ్యాస్ లీక్|' +
    'आग लग|(?:एक्सीडेंट|दुर्घटना) हो ?ग|जान से मार|मुझे मार(?!्)|डूब रह|गैस लीक',
);
// Harm to a body. When the body is an animal's, the vet is called instead.
const HURT = words(
  'bleeding|unconscious|not breathing|can(?:no|\')t breathe|heart attack|snake ?bit|bitten by a snake|electric shock|electrocuted|' +
    'poisoned|drank poison|paamu (?:karich|kaatu)|current shock|shock kott|behosh|saanp ne',
  'రక్తం కారు|రక్తస్రావం|స్పృహ (?:లేదు|తప్పి)|ఊపిరి ఆడ|గుండె ?పోటు|పాము (?:కరిచ|కాటు)|కరెంట్ షాక్|విషం తాగ|' +
    'खून बह|बेहोश|साँप ने|सांप ने|दिल का दौरा|करंट लग|सांस नहीं|साँस नहीं',
);
// Asking about a scheme or paper after the event is not an emergency.
const ABOUT_A_SCHEME = words(
  'insurance|compensation|scheme|claim|certificate|yojana|pathakam',
  'బీమా|పరిహారం|పథకం|సర్టిఫికెట్|बीमा(?!र)|मुआव|योजना|प्रमाण',
);

const ANIMAL = words(
  'cows?\\b|buffalo|bulls?\\b|ox\\b|oxen|calf\\b|goats?\\b|sheep|cattle|hens?\\b|poultry|livestock|pashu|pasuvu|aavu\\b|gede\\b|gedhe|barre\\b|meka\\b|gorre|gaay\\b|bhains|bakri',
  'పశువు|ఆవు|గేదె|బర్రె|ఎద్దు|దూడ|మేక|గొర్రె|కోళ్ళ|కోళ్ల|కోడి|गाय(?!ब)|भैंस|बैल(?!ें)|बछड़|बकरी|भेड़|मुर्गी|पशु',
);
const SICK = words(
  'sick|ill\\b|unwell|fever|not eating|not feeling well|injured|hurt|disease|dying|jabbu|jwaram|bimar|beemar|bemar',
  'జబ్బు|జ్వరం|తినడం లేదు|తినట్లేదు|గాయ|రోగం|అనారోగ్య|బాగాలేదు|బాగోలేదు|దెబ్బ|పడిపోయ|बीमार|बुखार|घायल|चोट|रोग|खा नहीं',
);

export const isSickAnimal = (q) => test(ANIMAL, q) && (test(SICK, q) || test(HURT, q)) && !test(ABOUT_A_SCHEME, q);

export function isDanger(q) {
  if (test(SELF_HARM, q)) return true;
  if (test(ABOUT_A_SCHEME, q)) return false;
  return test(DANGER, q) || (test(HURT, q) && !test(ANIMAL, q));
}

// Opinions about parties and whom to vote for. Registering, voter cards and polling stations are government services.
const POLITICS = words(
  'who(?:m)? (?:should|to|do|shall) (?:i |we )?vote|who will win|which party|best party|politic|tdp\\b|ysrcp|ysr congress|janasena|bjp\\b|congress party|' +
    'evari(?:ki)? (?:vote|ote|otu)|(?:vote|ote|otu) evari(?:ki)?|kise vote|kisko vote',
  'ఎవరికి (?:ఓటు|ఓటెయ్)|(?:ఓటు|ఓట్) ఎవరికి|ఎవరు గెలుస్త|రాజకీయ|ఏ పార్టీ|టీడీపీ|వైసీపీ|జనసేన|బీజేపీ|किस(?:े|को) वोट|वोट किस(?:े|को)|कौन जीतेगा|राजनीति|कौन सी पार्टी|किस पार्टी|टीडीपी|बीजेपी|भाजपा|कांग्रेस',
);
export const isPolitics = (q) => test(POLITICS, q);

// The whole message only says that something is wrong or wanted.
const VAGUE = [
  '(?:i (?:need|want) )?(?:some )?help(?: me)?(?: please)?|please help(?: me)?|(?:i have|there is) (?:a )?(?:problem|issue|doubt|question)|problem',
  '(?:(?:naaku|naku|oka) )?(?:help|sahayam) (?:kavali|cheyandi)|(?:oka )?(?:samasya|problem|doubt) (?:undi|vundi)',
  '(?:mujhe )?madad (?:chahiye|karo|kijiye)|(?:ek )?(?:samasya|problem) hai',
  '(?:నాకు )?(?:సహాయం|హెల్ప్) (?:కావాలి|చేయండి|చెయ్యండి)|(?:నాకు )?(?:ఒక )?(?:సమస్య|డౌట్|ప్రాబ్లం) ఉంది',
  '(?:मुझे )?मदद (?:चाहिए|कीजिए|करो)|(?:एक )?(?:समस्या|दिक्कत) है',
].join('|');
const ONLY_VAGUE = new RegExp(`^(?:${VAGUE})$`.normalize('NFC'), 'i');
export const isVague = (q) => test(ONLY_VAGUE, q.replace(/[.,!?।]/g, '').trim());

const UNNAMED_VILLAGE = words(
  '(?:another|other|a different|neighbou?ring|next) village|(?:vere|pakka|inko) (?:ooru|uru|oori|village)|dus(?:re|ri) gaa?(?:on|v)',
  '(?:వేరే|పక్క|ఇంకో) (?:ఊరు|ఊరి|ఊర్లో|గ్రామ)|(?:दूसरे|पड़ोस के|पड़ोसी) (?:गाँव|गांव)',
);
export const unnamedVillage = (q) => test(UNNAMED_VILLAGE, q);

// The citizen's own money, card, bill or application: no record can answer it.
const OWN_CASE = words(
  '(?:my|naa|na|mera|meri|mere) (?:[a-z]+ )?(?:pension|ration|card|application|bill|loan|payment|certificate|passbook|subsidy|scholarship|salary|status)',
  '(?<![\\u0c00-\\u0c7f])నా (?:[\\u0c00-\\u0c7f]+ )?(?:పెన్షన్|పింఛన్|రేషన్|కార్డు|దరఖాస్తు|బిల్లు|రుణం|లోన్|సర్టిఫికెట్|సబ్సిడీ|స్కాలర్)|' +
    '(?<![\\u0900-\\u097f])मेर(?:ा|ी|े) (?:[\\u0900-\\u097f]+ )?(?:पेंशन|राशन|कार्ड|आवेदन|बिल|लोन|ऋण|प्रमाण|सब्सिडी)',
);
export const isOwnCase = (q) => test(OWN_CASE, q);

// Wants to be put through to a person, or wants the message to send.
const CONNECT = words(
  'connect (?:me|to|cheyandi|cheyyandi|chey)|(?:put|patch) me through|transfer (?:my|the|this|me)\\b.*(?:call|to)|(?:talk|speak) (?:to|with) (?:an?|the|some|someone|somebody|any)\\b.*|' +
    '(?:officer|office|department) ?(?:tho|to) (?:matladali|connect)|baat kar(?:ni|na|wa)|jod dijiye',
  'కనెక్ట్ చే|కలపండి|కలుపు|(?:తో|తోటి) మాట్లాడాలి|(?:से )?बात कर(?:नी|ना|वा)|जोड़ (?:दीजिए|दो|दें)|कनेक्ट कर',
);
export const wantsConnection = (q) => test(CONNECT, q);
