// What Jana Vaani says about money, audits, schemes and words from reports. Tenglish uses the Telugu
// text. The Telugu and Hindi are drafts: have someone read them.
import { PLACE } from '../place.js';

const { village } = PLACE;
export const sayIn = (language) => (language === 'tenglish' ? 'te' : language);
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);

export const UNIT = { en: 'crore', te: 'కోట్లు', hi: 'करोड़' };
export const STAGE = {
  budget: { en: 'planned in the budget', te: 'బడ్జెట్‌లో కేటాయించినది', hi: 'बजट में रखा गया' },
  revised: { en: 'revised estimate, not final', te: 'సవరించిన అంచనా, తుది కాదు', hi: 'संशोधित अनुमान, अंतिम नहीं' },
  actual: { en: 'really spent, final accounts', te: 'నిజంగా ఖర్చు చేసినది, తుది లెక్కలు', hi: 'सच में खर्च, अंतिम लेखे' },
  released: { en: 'released to the office', te: 'కార్యాలయానికి విడుదల చేసినది', hi: 'कार्यालय को जारी' },
  paid: { en: 'paid out to people', te: 'ప్రజలకు చెల్లించినది', hi: 'लोगों को दिया गया' },
  lent: { en: 'lent by banks', te: 'బ్యాంకులు ఇచ్చిన రుణం', hi: 'बैंकों ने कर्ज़ दिया' },
};

export const MONEY = {
  budget: {
    en: 'The {year} state budget sets aside {amount} for {name}. This is money planned for the whole state, not money already spent.',
    te: '{year} రాష్ట్ర బడ్జెట్‌లో {name} కోసం {amount} కేటాయించారు. ఇది మొత్తం రాష్ట్రానికి వేసిన ప్రణాళిక, ఇప్పటికే ఖర్చు చేసిన డబ్బు కాదు.',
    hi: '{year} के राज्य बजट में {name} के लिए {amount} रखे गए हैं। यह पूरे राज्य के लिए योजना है, खर्च हो चुका पैसा नहीं।',
  },
  budgetMeasure: {
    en: 'In the {year} budget, {name} is expected to be {amount}. This is an estimate for the whole state.',
    te: '{year} బడ్జెట్ ప్రకారం {name} {amount} ఉంటుందని అంచనా. ఇది మొత్తం రాష్ట్రానికి వేసిన అంచనా.',
    hi: '{year} के बजट में {name} {amount} रहने का अनुमान है। यह पूरे राज्य का अनुमान है।',
  },
  actual: {
    en: 'In {year}, {amount} was really spent on {name} across the whole state. This is from the final accounts.',
    te: '{year}లో మొత్తం రాష్ట్రంలో {name} మీద నిజంగా ఖర్చు చేసింది {amount}. ఇది తుది లెక్కల నుండి.',
    hi: '{year} में पूरे राज्य में {name} पर सच में {amount} खर्च हुए। यह अंतिम लेखों से है।',
  },
  actualMeasure: {
    en: 'In {year}, {name} was {amount}, from the final accounts of the whole state.',
    te: '{year}లో {name} {amount}. ఇది మొత్తం రాష్ట్రం తుది లెక్కల నుండి.',
    hi: '{year} में {name} {amount} था। यह पूरे राज्य के अंतिम लेखों से है।',
  },
  negative: {
    en: 'The {year} accounts show minus {amount} for {name}, because more money came back than was spent.',
    te: '{year} లెక్కల్లో {name}కి మైనస్ {amount} ఉంది, ఎందుకంటే ఖర్చు కంటే తిరిగి వచ్చిన డబ్బు ఎక్కువ.',
    hi: '{year} के लेखों में {name} का आँकड़ा माइनस {amount} है, क्योंकि खर्च से ज़्यादा पैसा वापस आया।',
  },
  revised: {
    en: 'For {year} there is only a revised estimate: {amount}. That is a corrected guess, not final spending.',
    te: '{year}కి సవరించిన అంచనా మాత్రమే ఉంది: {amount}. అది సరిచేసిన అంచనా, తుది ఖర్చు కాదు.',
    hi: '{year} का सिर्फ़ संशोधित अनुमान है: {amount}। यह सुधारा गया अनुमान है, अंतिम खर्च नहीं।',
  },
  noAccounts: {
    en: 'There are no final accounts for {year} yet in the papers I hold.',
    te: 'నా దగ్గర ఉన్న పత్రాల్లో {year}కి తుది లెక్కలు ఇంకా లేవు.',
    hi: 'मेरे पास के कागज़ों में {year} के अंतिम लेखे अभी नहीं हैं।',
  },
  noYear: {
    en: 'I do not hold that figure for {year}.',
    te: '{year}కి ఆ లెక్క నా దగ్గర లేదు.',
    hi: '{year} का वह आँकड़ा मेरे पास नहीं है।',
  },
  noRelease: {
    en: 'I do not have a record of how much was released for {name}. A release is money sent to the office, after approval and before spending. The nearest figures I can show are these.',
    te: '{name} కోసం ఎంత విడుదల చేశారో నా దగ్గర రికార్డు లేదు. విడుదల అంటే మంజూరు తర్వాత, ఖర్చుకు ముందు కార్యాలయానికి పంపిన డబ్బు. నేను చూపగల దగ్గరి లెక్కలు ఇవి.',
    hi: '{name} के लिए कितना पैसा जारी हुआ, इसका रिकॉर्ड मेरे पास नहीं है। जारी पैसा वह है जो मंज़ूरी के बाद और खर्च से पहले कार्यालय को भेजा जाता है। सबसे नज़दीकी आँकड़े ये हैं।',
  },
  change: {
    en: 'Budget against budget, {name} went from {before} in {from} to {after} in {to}. That is {direction} {difference} ({percent}%). The budget paper does not say why.',
    te: 'బడ్జెట్‌ను బడ్జెట్‌తో పోల్చితే, {name}: {from}లో {before}, {to}లో {after}. అంటే {difference} ({percent}%) {direction}. కారణం బడ్జెట్ పత్రంలో లేదు.',
    hi: 'बजट से बजट की तुलना में, {name}: {from} में {before}, {to} में {after}। यानी {difference} ({percent}%) {direction}। बजट के कागज़ में कारण नहीं दिया गया।',
  },
  changeSpent: {
    en: 'By the final accounts, spending on {name} went from {before} in {from} to {after} in {to}. That is {direction} {difference} ({percent}%). The accounts do not say why.',
    te: 'తుది లెక్కల ప్రకారం {name} మీద ఖర్చు: {from}లో {before}, {to}లో {after}. అంటే {difference} ({percent}%) {direction}. కారణం లెక్కల్లో లేదు.',
    hi: 'अंतिम लेखों के अनुसार {name} पर खर्च: {from} में {before}, {to} में {after}। यानी {difference} ({percent}%) {direction}। लेखों में कारण नहीं दिया गया।',
  },
  more: { en: 'more by', te: 'పెరిగింది', hi: 'बढ़ा' },
  less: { en: 'less by', te: 'తగ్గింది', hi: 'घटा' },
};

export const DISTRICT = {
  notSplit: {
    en: 'The state budget papers I hold are not split by district or village, so I cannot give a district share.',
    te: 'నా దగ్గర ఉన్న రాష్ట్ర బడ్జెట్ పత్రాల్లో జిల్లా లేదా గ్రామం వారీ లెక్క లేదు, కాబట్టి జిల్లా వాటా చెప్పలేను.',
    hi: 'मेरे पास के राज्य बजट के कागज़ ज़िले या गाँव के हिसाब से नहीं बँटे हैं, इसलिए ज़िले का हिस्सा नहीं बता सकती।',
  },
  have: { en: 'What I do have for {district} district:', te: '{district} జిల్లాకు నా దగ్గర ఉన్నవి:', hi: '{district} ज़िले के लिए मेरे पास ये आँकड़े हैं:' },
  pension: {
    en: 'NTR Bharosa pensions in {year}, up to {until}: released {released}, paid out {paid}.',
    te: 'ఎన్టీఆర్ భరోసా పెన్షన్లు, {year}లో {until} వరకు: విడుదలైనది {released}, చెల్లించినది {paid}.',
    hi: '{year} में {until} तक एनटीआर भरोसा पेंशन: जारी {released}, बाँटे गए {paid}।',
  },
  gas: { en: 'Deepam-2 gas subsidy, {year} survey: {paid} paid to {people} homes.', te: 'దీపం-2 గ్యాస్ సబ్సిడీ, {year} సర్వే: {people} ఇళ్లకు {paid} చెల్లించారు.', hi: 'दीपम-2 गैस सब्सिडी, {year} सर्वे: {people} घरों को {paid}।' },
  farmLoans: { en: 'Farm loans in {year}: banks lent {lent}. That is a loan, not government spending.', te: '{year}లో వ్యవసాయ రుణాలు: బ్యాంకులు {lent} ఇచ్చాయి. అది రుణం, ప్రభుత్వ ఖర్చు కాదు.', hi: '{year} में खेती का कर्ज़: बैंकों ने {lent} दिए। यह कर्ज़ है, सरकारी खर्च नहीं।' },
  ask: { en: 'Which district is yours?', te: 'మీది ఏ జిల్లా?', hi: 'आपका ज़िला कौन सा है?' },
  memo: {
    en: 'On 11 March 2026 the Finance Department asked every department for its district-wise share of the 2026-27 budget, so ask for that list.',
    te: '2026-27 బడ్జెట్‌లో జిల్లాల వారీ వాటా ఇవ్వాలని ఆర్థిక శాఖ 2026 మార్చి 11న ప్రతి శాఖను కోరింది, కాబట్టి ఆ జాబితా అడగండి.',
    hi: '11 मार्च 2026 को वित्त विभाग ने हर विभाग से 2026-27 के बजट का ज़िलेवार हिस्सा माँगा था, इसलिए वही सूची माँगें।',
  },
};
export const CARRY = {
  en: ['the figure, its year and the page of the report'],
  te: ['అంకె, దాని సంవత్సరం, రిపోర్ట్ పేజీ నంబర్'],
  hi: ['आँकड़ा, उसका साल और रिपोर्ट का पेज नंबर'],
};
export const DISTRICT_MEMO = 'file-3a12949f54';

export const ASK = {
  subject: {
    en: 'Which one do you want: a department such as health or schools, a scheme, or a village work?',
    te: 'ఏది కావాలి: ఆరోగ్యం, పాఠశాలలు వంటి శాఖా, ఒక పథకమా, లేక గ్రామ పనా?',
    hi: 'आपको किसका चाहिए: स्वास्थ्य या स्कूल जैसा विभाग, कोई योजना, या गाँव का काम?',
  },
  village: {
    en: `Which village is it, and for which work or scheme? I hold the work plan of ${village.en} for ${PLACE.year}.`,
    te: `ఏ గ్రామం, ఏ పని లేదా పథకం? నా దగ్గర ${village.te} గ్రామ ${PLACE.year} పనుల ప్రణాళిక ఉంది.`,
    hi: `कौन सा गाँव, और कौन सा काम या योजना? मेरे पास ${village.hi} की ${PLACE.year} की कार्य योजना है।`,
  },
  pension: {
    en: 'Which pension is it: the monthly NTR Bharosa pension for old, widowed or disabled people, or the pension of a retired government employee?',
    te: 'ఇది ఏ పెన్షన్: వృద్ధులు, వితంతువులు, దివ్యాంగులకు ఇచ్చే ఎన్టీఆర్ భరోసా పెన్షనా, లేక రిటైరైన ప్రభుత్వ ఉద్యోగి పెన్షనా?',
    hi: 'यह कौन सी पेंशन है: बुज़ुर्ग, विधवा या दिव्यांग लोगों की मासिक एनटीआर भरोसा पेंशन, या सेवानिवृत्त सरकारी कर्मचारी की पेंशन?',
  },
  audit: { en: 'Which audit report or work is it about?', te: 'ఇది ఏ ఆడిట్ రిపోర్ట్ లేదా ఏ పని గురించి?', hi: 'यह किस ऑडिट रिपोर्ट या काम के बारे में है?' },
  need: {
    en: 'What do you need help with: farming, study, a pension, a house, your own work, health, a disability, or legal help?',
    te: 'మీకు దేనికి సహాయం కావాలి: వ్యవసాయం, చదువు, పెన్షన్, ఇల్లు, సొంత పని, ఆరోగ్యం, వైకల్యం, లేక న్యాయ సహాయం?',
    hi: 'आपको किस काम में मदद चाहिए: खेती, पढ़ाई, पेंशन, घर, अपना काम, स्वास्थ्य, दिव्यांगता, या कानूनी मदद?',
  },
  report: { en: 'Which report or figure do you mean?', te: 'మీరు ఏ రిపోర్ట్ లేదా ఏ లెక్క గురించి అడుగుతున్నారు?', hi: 'आप किस रिपोर्ट या आँकड़े की बात कर रहे हैं?' },
  orders: { en: 'What are the numbers or dates of the two orders?', te: 'ఆ రెండు ఉత్తర్వుల నంబర్లు లేదా తేదీలు ఏమిటి?', hi: 'उन दोनों आदेशों के नंबर या तारीख़ क्या हैं?' },
  apply: { en: 'What do you want to apply for?', te: 'దేనికి దరఖాస్తు చేయాలి?', hi: 'आप किस चीज़ के लिए आवेदन करना चाहते हैं?' },
  matter: { en: 'What is the problem or work about?', te: 'సమస్య లేదా పని దేని గురించి?', hi: 'समस्या या काम किस बारे में है?' },
  waterPlace: { en: 'Do you live in a village or a town?', te: 'మీరు ఉండేది గ్రామమా, పట్టణమా?', hi: 'आप गाँव में रहते हैं या शहर में?' },
};
// What is missing while each question is open, for the structured decision.
export const OPEN = {
  subject: ['department, scheme or work'], village: ['village', 'scheme or work'], pension: ['pension type'], audit: ['audit report'], need: ['kind of help'],
  report: ['report'], orders: ['order numbers or dates'], apply: ['what to apply for'], matter: ['matter'], waterPlace: ['village or town'], district: ['district'],
};

export const SAY = {
  trace: {
    en: '"Sanctioned" means the amount was approved. It does not show that the money was paid. Three records tell what happened: the sanction order, the release, and the spending. I do not have the release or the spending record for this. Ask the office that sanctioned it for the expenditure statement of that work. A missing record alone does not show that anyone took the money.',
    te: '"మంజూరు" అంటే ఆ మొత్తాన్ని ఆమోదించారు అని మాత్రమే. డబ్బు చెల్లించారని కాదు. ఏం జరిగిందో మూడు రికార్డులు చెబుతాయి: మంజూరు ఉత్తర్వు, విడుదల, ఖర్చు. దీని విడుదల, ఖర్చు రికార్డులు నా దగ్గర లేవు. మంజూరు చేసిన కార్యాలయంలో ఆ పని ఖర్చుల వివరం (expenditure statement) అడగండి. రికార్డు లేనంత మాత్రాన ఎవరో డబ్బు తీసుకున్నారని కాదు.',
    hi: '"मंज़ूर" का मतलब है उस राशि को मंज़ूरी मिली। इससे यह पता नहीं चलता कि पैसा दिया गया। तीन रिकॉर्ड बताते हैं कि क्या हुआ: मंज़ूरी आदेश, जारी राशि और खर्च। इसके जारी और खर्च के रिकॉर्ड मेरे पास नहीं हैं। जिस कार्यालय ने मंज़ूरी दी, उससे उस काम का खर्च विवरण (expenditure statement) माँगें। रिकॉर्ड न होने भर से यह साबित नहीं होता कि किसी ने पैसा लिया।',
  },
  sanctioningOffice: { en: 'the office that sanctioned the work', te: 'పనిని మంజూరు చేసిన కార్యాలయం', hi: 'काम मंज़ूर करने वाला कार्यालय' },
  pensionPersonal: {
    en: 'I cannot see one person\'s own record, so I will not guess why it stopped. Ask the office for three things: whether the name is still on the list, the last month that was paid, and which paper is missing.',
    te: 'ఒక వ్యక్తి సొంత రికార్డు నేను చూడలేను, కాబట్టి ఎందుకు ఆగిందో ఊహించి చెప్పను. కార్యాలయంలో మూడు విషయాలు అడగండి: పేరు జాబితాలో ఇంకా ఉందా, చివరిగా చెల్లించిన నెల ఏది, ఏ పత్రం తక్కువగా ఉంది.',
    hi: 'I_HI',
  },
  pensionOffice: { en: 'The office for this pension is {office}.', te: 'ఈ పెన్షన్‌కు కార్యాలయం: {office}.', hi: 'इस पेंशन का कार्यालय: {office}।' },
  auditMeaning: {
    en: 'An audit finding is something auditors noticed in the records, such as a missing paper, a delay or accounts that do not match. The department must answer it. It is not proof that anyone stole.',
    te: 'ఆడిట్ పరిశీలన అంటే రికార్డుల్లో ఆడిటర్లు గమనించిన విషయం: లేని పత్రం, ఆలస్యం, సరిపోలని లెక్కలు వంటివి. దానికి శాఖ జవాబు ఇవ్వాలి. ఎవరో దొంగిలించారని అది రుజువు కాదు.',
    hi: 'ऑडिट टिप्पणी वह बात है जो ऑडिटरों ने रिकॉर्ड में देखी: कोई कागज़ नहीं, देरी, या हिसाब का न मिलना। विभाग को इसका जवाब देना होता है। यह किसी की चोरी का सबूत नहीं है।',
  },
  auditCourt: {
    en: 'Only an inquiry or a court can decide that.',
    te: 'దొంగతనం జరిగిందా అన్నది విచారణ లేదా కోర్టు మాత్రమే తేల్చగలదు.',
    hi: 'चोरी हुई या नहीं, यह सिर्फ़ जाँच या अदालत तय कर सकती है।',
  },
  auditReport: {
    en: '{report} is about {about}. It was placed before the legislature on {date}.',
    te: '{report}: ఇది చూసిన విషయం (ఇంగ్లీషులో): {about}. శాసనసభ ముందు ఉంచిన తేదీ: {date}.',
    hi: '{report}: इसका विषय (अंग्रेज़ी में): {about}। विधानमंडल में रखने की तारीख़: {date}।',
  },
  auditScope: {
    en: 'I hold the page that says what the report covers, not each finding. The full report is on the same page.',
    te: 'రిపోర్ట్ దేని గురించో చెప్పే పేజీ మాత్రమే నా దగ్గర ఉంది, ఒక్కో పరిశీలన కాదు. పూర్తి రిపోర్ట్ అదే పేజీలో ఉంది.',
    hi: 'मेरे पास वह पेज है जो बताता है कि रिपोर्ट किस बारे में है, हर टिप्पणी नहीं। पूरी रिपोर्ट उसी पेज पर है।',
  },
  output: {
    en: 'Both can be true. Output is how much was grown. What a farmer gets also depends on the price, the cost and that farm\'s own crop. The state survey says food grain output rose 12.94% to 161.86 lakh tonnes in 2024-25, an estimate. It does not show what farmers earned.',
    te: 'రెండూ నిజం కావచ్చు. ఉత్పత్తి అంటే ఎంత పండింది అని. రైతుకు వచ్చేది ధర, ఖర్చు, ఆ పొలం పంట మీద కూడా ఆధారపడుతుంది. 2024-25లో ఆహార ధాన్యాల ఉత్పత్తి 12.94% పెరిగి 161.86 లక్షల టన్నులకు చేరిందని రాష్ట్ర సర్వే అంచనా. రైతులు ఎంత సంపాదించారో అందులో లేదు.',
    hi: 'दोनों बातें सच हो सकती हैं। उत्पादन यानी कितना उगा। किसान को क्या मिला, यह दाम, लागत और उसके खेत की फसल पर भी निर्भर है। राज्य सर्वे के अनुमान में 2024-25 में अनाज उत्पादन 12.94% बढ़कर 161.86 लाख टन हुआ। किसानों ने कितना कमाया, यह उसमें नहीं है।',
  },
  outputAsk: { en: 'For prices at your market yard, ask {office}.', te: 'మీ మార్కెట్ యార్డు ధరల కోసం వీరిని అడగండి: {office}.', hi: 'अपनी मंडी के दाम के लिए इनसे पूछें: {office}।' },
  schemes: {
    en: 'For {need}, official papers name these: {list}. Only the office can decide who qualifies.',
    te: '{need} కోసం అధికారిక పత్రాల్లో ఉన్నవి: {list}. ఎవరికి వర్తిస్తుందో కార్యాలయం మాత్రమే నిర్ణయిస్తుంది.',
    hi: '{need} के लिए सरकारी कागज़ों में ये हैं: {list}। कौन पात्र है, यह सिर्फ़ कार्यालय तय करता है।',
  },
  noScheme: {
    en: 'I do not hold an official page on a scheme for that.',
    te: 'దానికి సంబంధించిన పథకం అధికారిక పేజీ నా దగ్గర లేదు.',
    hi: 'उस काम की किसी योजना का सरकारी पेज मेरे पास नहीं है।',
  },
  missing: {
    en: `This is what I do not have. Villages: I hold works and money only for ${village.en}, ${PLACE.year}. Districts: only pensions, gas subsidy and farm loans, in 2024-25. Final accounts: nothing after {actual}. Money released to each department: none. Audit reports: what each one covers, not each finding.`,
    te: `నా దగ్గర లేనివి ఇవి. గ్రామాలు: ${village.te}, ${PLACE.year} పనులు, డబ్బు మాత్రమే ఉన్నాయి. జిల్లాలు: 2024-25లో పెన్షన్లు, గ్యాస్ సబ్సిడీ, వ్యవసాయ రుణాలు మాత్రమే. తుది లెక్కలు: {actual} తర్వాతవి లేవు. శాఖలకు విడుదలైన డబ్బు: లేదు. ఆడిట్ రిపోర్టులు: ఏ విషయం గురించో ఉంది, ఒక్కో పరిశీలన లేదు.`,
    hi: `मेरे पास यह नहीं है। गाँव: सिर्फ़ ${village.hi}, ${PLACE.year} के काम और पैसे हैं। ज़िले: 2024-25 की पेंशन, गैस सब्सिडी और खेती के कर्ज़ ही हैं। अंतिम लेखे: {actual} के बाद के नहीं। विभागों को जारी पैसा: नहीं। ऑडिट रिपोर्ट: किस बारे में है यह है, हर टिप्पणी नहीं।`,
  },
  missingFor: {
    en: 'For {name}, these are missing: final accounts after {actual}, any split by district or village, how much was released, and the list of works.',
    te: '{name} విషయంలో లేనివి: {actual} తర్వాత తుది లెక్కలు, జిల్లా లేదా గ్రామం వారీ లెక్క, ఎంత విడుదల చేశారు, పనుల జాబితా.',
    hi: '{name} के बारे में ये नहीं हैं: {actual} के बाद के अंतिम लेखे, ज़िले या गाँव का हिसाब, कितना जारी हुआ, और कामों की सूची।',
  },
  nothingFound: { en: 'I did not find an official paper on that.', te: 'దాని గురించి అధికారిక పత్రం నాకు దొరకలేదు.', hi: 'इस पर मुझे कोई सरकारी कागज़ नहीं मिला।' },
  notApplied: {
    en: 'I cannot apply for you, and no application has been submitted.',
    te: 'నేను మీ తరఫున దరఖాస్తు చేయలేను. ఎలాంటి దరఖాస్తు పంపలేదు.',
    hi: 'मैं आपकी ओर से आवेदन नहीं कर सकती। कोई आवेदन नहीं भेजा गया है।',
  },
  applyAt: { en: 'You can apply yourself through {office}.', te: 'మీరే ఇక్కడ దరఖాస్తు చేయవచ్చు: {office}.', hi: 'आप खुद यहाँ आवेदन कर सकते हैं: {office}।' },
  orders: {
    en: 'Usually the later order on the same matter and place applies, but only if it says it changes the old one.',
    te: 'సాధారణంగా అదే విషయం, అదే ప్రాంతం మీద తర్వాత వచ్చిన ఉత్తర్వు వర్తిస్తుంది. కానీ పాతదాన్ని మారుస్తున్నట్టు అందులో రాసి ఉండాలి.',
    hi: 'आम तौर पर उसी विषय और जगह का बाद वाला आदेश लागू होता है, पर तभी जब उसमें लिखा हो कि वह पुराने को बदलता है।',
  },
  orderHeld: { en: 'G.O. {number}: I hold a paper that quotes it, dated {date}.', te: 'జీవో {number}: దాన్ని పేర్కొన్న పత్రం నా దగ్గర ఉంది, తేదీ {date}.', hi: 'G.O. {number}: इसका ज़िक्र करने वाला कागज़ मेरे पास है, तारीख़ {date}।' },
  orderNotHeld: { en: 'G.O. {number}: I do not hold it.', te: 'జీవో {number}: అది నా దగ్గర లేదు.', hi: 'G.O. {number}: यह मेरे पास नहीं है।' },
  orderOffice: { en: 'To be sure which one applies, ask {office}.', te: 'ఏది వర్తిస్తుందో ఖచ్చితంగా తెలుసుకోవడానికి వీరిని అడగండి: {office}.', hi: 'कौन सा लागू है, यह पक्का करने के लिए इनसे पूछें: {office}।' },
  waterAndBill: {
    en: 'These are two matters. First, the dirty water: do not drink it until it is checked, and tell the local water office today. Second, the bill: {bill}',
    te: 'ఇవి రెండు వేర్వేరు విషయాలు. ఒకటి, మురికి నీళ్లు: పరీక్షించే వరకు తాగకండి, ఈరోజే స్థానిక నీటి కార్యాలయానికి చెప్పండి. రెండు, బిల్లు: {bill}',
    hi: 'ये दो अलग बातें हैं। पहली, गंदा पानी: जाँच होने तक न पिएँ, और आज ही स्थानीय जल कार्यालय को बताएँ। दूसरी, बिल: {bill}',
  },
  eitherBill: {
    en: 'a water bill goes to the same local office, but an electricity bill goes to the power company.',
    te: 'నీటి బిల్లు అయితే అదే స్థానిక కార్యాలయం, కరెంట్ బిల్లు అయితే విద్యుత్ సంస్థ చూస్తుంది.',
    hi: 'पानी का बिल हो तो वही स्थानीय कार्यालय, बिजली का बिल हो तो बिजली कंपनी देखती है।',
  },
  powerBill: { en: 'an electricity bill goes to the power company.', te: 'కరెంట్ బిల్లును విద్యుత్ సంస్థ చూస్తుంది.', hi: 'बिजली का बिल बिजली कंपनी देखती है।' },
  page: { en: 'The page is {title}. In simple words:', te: 'ఆ పేజీ: {title}. సులభంగా చెప్పాలంటే:', hi: 'वह पेज है: {title}। आसान शब्दों में:' },
  scholarship: {
    en: 'There are different scholarships: BC, SC, ST, minority and EWS, each with its own office and rules. I cannot say who qualifies.',
    te: 'స్కాలర్‌షిప్‌లు వేర్వేరుగా ఉంటాయి: BC, SC, ST, మైనారిటీ, EWS. ఒక్కోదానికి వేరే కార్యాలయం, నియమాలు ఉంటాయి. ఎవరికి వస్తుందో నేను చెప్పలేను.',
    hi: 'छात्रवृत्तियाँ अलग-अलग हैं: BC, SC, ST, अल्पसंख्यक और EWS। हर एक का अलग कार्यालय और नियम हैं। कौन पात्र है, यह मैं नहीं कह सकती।',
  },
};
SAY.pensionPersonal.hi = 'मैं किसी एक व्यक्ति का अपना रिकॉर्ड नहीं देख सकती, इसलिए बंद होने का कारण अंदाज़े से नहीं बताऊँगी। कार्यालय से तीन बातें पूछें: नाम सूची में है या नहीं, आख़िरी भुगतान किस महीने हुआ, और कौन सा कागज़ कम है।';

// What an answer leaves open, in the citizen's language, for the decision and the screen.
export const UNSURE = {
  wholeState: { en: 'This is for the whole state. It is not split by district or village.', te: 'ఇది మొత్తం రాష్ట్రానికి. జిల్లా, గ్రామం వారీ లెక్క లేదు.', hi: 'यह पूरे राज्य का है। ज़िले या गाँव का हिसाब नहीं है।' },
  plan: { en: 'A budget is a plan. Real spending can be less or more.', te: 'బడ్జెట్ ఒక ప్రణాళిక. నిజమైన ఖర్చు తక్కువ లేదా ఎక్కువ కావచ్చు.', hi: 'बजट एक योजना है। असली खर्च कम या ज़्यादा हो सकता है।' },
  net: { en: 'The figure is after money that came back was taken away.', te: 'తిరిగి వచ్చిన డబ్బు తీసేసిన తర్వాత లెక్క ఇది.', hi: 'यह आँकड़ा वापस आए पैसे घटाने के बाद का है।' },
  partYear: { en: 'It covers only part of the year.', te: 'ఇది ఏడాదిలో కొంత భాగానికి మాత్రమే.', hi: 'यह साल के सिर्फ़ एक हिस्से का है।' },
  findings: { en: 'The full report has the findings. I hold only what it covers.', te: 'పరిశీలనలు పూర్తి రిపోర్ట్‌లో ఉన్నాయి. అది దేని గురించో మాత్రమే నా దగ్గర ఉంది.', hi: 'टिप्पणियाँ पूरी रिपोर्ट में हैं। मेरे पास सिर्फ़ यह है कि वह किस बारे में है।' },
  eligibility: { en: 'Rules can change. The office decides who qualifies.', te: 'నియమాలు మారవచ్చు. ఎవరికి వర్తిస్తుందో కార్యాలయం నిర్ణయిస్తుంది.', hi: 'नियम बदल सकते हैं। पात्रता कार्यालय तय करता है।' },
  estimate: { en: 'The survey figure is an estimate and may change.', te: 'సర్వే లెక్క ఒక అంచనా, మారవచ్చు.', hi: 'सर्वे का आँकड़ा अनुमान है, बदल सकता है।' },
};
export const NEXT = {
  source: { en: 'Open the source and check the page.', te: 'ఆధారం తెరిచి ఆ పేజీ చూడండి.', hi: 'स्रोत खोलकर वह पेज देखें।' },
  works: { en: 'Ask {office} for the list of works and the money released.', te: 'పనుల జాబితా, విడుదలైన డబ్బు వివరాలు వీరిని అడగండి: {office}.', hi: 'कामों की सूची और जारी राशि इनसे माँगें: {office}।' },
  rti: { en: 'If the office does not give it, ask in writing under the Right to Information Act.', te: 'కార్యాలయం ఇవ్వకపోతే సమాచార హక్కు చట్టం కింద రాసి అడగండి.', hi: 'कार्यालय न दे तो सूचना के अधिकार के तहत लिखकर माँगें।' },
  answer: { en: 'Answer the question above.', te: 'పై ప్రశ్నకు జవాబు ఇవ్వండి.', hi: 'ऊपर के सवाल का जवाब दें।' },
};
