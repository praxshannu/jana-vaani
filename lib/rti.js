// A draft RTI request (Section 6) for plan works that have not started. Code writes it from the
// records; the citizen signs it and gives it in. It carries no rupee figure, as those are not checked.
import { PLACE } from './place.js';

const EN = {
  head: 'RTI application (Right to Information Act 2005, Section 6)',
  to: `To: The Public Information Officer, ${PLACE.village.en} Gram Panchayat, ${PLACE.mandal.en}`,
  subject: 'Subject: Information about plan works that have not started',
  intro: 'eGramSwaraj records these works as not started:',
  work: 'activity',
  ask: 'For each work, please give me:',
  items: ['Technical and administrative approval: status and dates', 'The recorded reason it has not started', 'Money released and spent', 'Expected start date'],
  sign: ['Name:', 'Address:', 'Date:', 'Signature:'],
  note: 'This is a draft. Jana Vaani has not sent this letter. Sign it and give it to the office yourself.',
};
const TE = {
  head: 'RTI దరఖాస్తు (సమాచార హక్కు చట్టం 2005, సెక్షన్ 6)',
  to: `స్వీకర్త: ప్రజా సమాచార అధికారి, ${PLACE.village.te} గ్రామ పంచాయతీ, ${PLACE.mandal.te}`,
  subject: 'విషయం: ఇంకా మొదలవని ప్రణాళిక పనుల సమాచారం',
  intro: 'eGramSwaraj లో ఈ పనులు ఇంకా మొదలవలేదని ఉంది:',
  work: 'పని సంఖ్య',
  ask: 'ప్రతి పనికి దయచేసి ఈ సమాచారం ఇవ్వండి:',
  items: ['సాంకేతిక, పరిపాలనా ఆమోదం స్థితి, తేదీలు', 'పని మొదలవకపోవడానికి నమోదైన కారణం', 'విడుదలైన, ఖర్చు చేసిన మొత్తం', 'పని మొదలయ్యే అంచనా తేదీ'],
  sign: ['పేరు:', 'చిరునామా:', 'తేదీ:', 'సంతకం:'],
  note: 'ఇది ముసాయిదా మాత్రమే. జనవాణి ఈ లేఖను ఎవరికీ పంపలేదు. మీరే సంతకం చేసి కార్యాలయంలో ఇవ్వండి.',
};
const HI = {
  head: 'RTI आवेदन (सूचना का अधिकार अधिनियम 2005, धारा 6)',
  to: `सेवा में: लोक सूचना अधिकारी, ${PLACE.village.hi} ग्राम पंचायत, ${PLACE.mandal.hi}`,
  subject: 'विषय: शुरू न हुए योजना कार्यों की जानकारी',
  intro: 'eGramSwaraj में ये काम अभी शुरू नहीं हुए दर्ज हैं:',
  work: 'कार्य संख्या',
  ask: 'कृपया हर काम के लिए यह जानकारी दें:',
  items: ['तकनीकी और प्रशासनिक मंजूरी की स्थिति और तारीख', 'काम शुरू न होने का दर्ज कारण', 'जारी और खर्च की गई राशि', 'काम शुरू होने की अनुमानित तारीख'],
  sign: ['नाम:', 'पता:', 'तारीख:', 'हस्ताक्षर:'],
  note: 'यह सिर्फ़ मसौदा है। जन वाणी ने यह पत्र किसी को नहीं भेजा है। खुद हस्ताक्षर करके कार्यालय में दें।',
};
// An office letter from a Tenglish speaker goes in Telugu.
const LETTERS = { te: TE, tenglish: TE, en: EN, hi: HI };

// The 3 biggest works that have not started, or null when there is none.
export function rtiLetter(works, language) {
  const waiting = works.filter((r) => r.status === 'notStarted').sort((a, b) => (b.planned ?? 0) - (a.planned ?? 0)).slice(0, 3);
  if (!waiting.length) return null;
  const L = LETTERS[language];
  const title = (r) => (L === TE && r.title.te) || r.title.en;
  return [
    L.note,
    '',
    L.head,
    L.to,
    L.subject,
    L.intro,
    ...waiting.map((r) => `- ${L.work} ${r.id.match(/\d+$/)[0]}: ${title(r)}`),
    L.ask,
    ...L.items.map((item, i) => `${i + 1}. ${item}`),
    ...L.sign,
  ].join('\n');
}

const ASK = {
  te: { to: 'స్వీకర్త: ప్రజా సమాచార అధికారి, {office}', subject: 'విషయం: సమాచారం కోసం అభ్యర్థన', ask: 'ఈ విషయానికి సంబంధించిన రికార్డుల కాపీలు దయచేసి ఇవ్వండి:' },
  en: { to: 'To: The Public Information Officer, {office}', subject: 'Subject: Request for information', ask: 'Please give me copies of the records about this matter:' },
  hi: { to: 'सेवा में: लोक सूचना अधिकारी, {office}', subject: 'विषय: सूचना के लिए अनुरोध', ask: 'कृपया इस विषय से जुड़े रिकॉर्ड की प्रतियाँ दें:' },
};
ASK.tenglish = ASK.te;

// The same draft for a matter with no record here: it asks the office for the records.
export function rtiRequest(question, office, language) {
  const L = LETTERS[language];
  const A = ASK[language];
  return [L.note, '', L.head, A.to.replace('{office}', office), A.subject, A.ask, `- ${question}`, ...L.sign].join('\n');
}
