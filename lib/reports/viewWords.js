// The wording of the report view, by sort of report. The Telugu and Hindi are drafts: have someone
// read them. Nothing here is a fact about one report; those come from the paper itself.
const t = (en, te, hi) => ({ en, te, hi });

export const FAMILY = {
  budget: {
    name: t('Budget', 'బడ్జెట్', 'बजट'),
    says: t('This state budget paper for {period} shows money planned, and money really spent in an earlier year.', '{period} రాష్ట్ర బడ్జెట్ పత్రం ఇది. కేటాయించిన డబ్బు, ముందటి సంవత్సరంలో నిజంగా ఖర్చు చేసిన డబ్బు ఇందులో ఉన్నాయి.', '{period} का यह राज्य बजट का कागज़ है। इसमें रखा गया पैसा और पिछले किसी साल में सच में खर्च हुआ पैसा है।'),
    matters: t('Roads, schools, hospitals and pensions near you are paid from this money. The paper does not show the share of your village or district, so ask the office for it.', 'మీ దగ్గరి రోడ్లు, బడులు, ఆసుపత్రులు, పెన్షన్లకు ఈ డబ్బే వాడతారు. మీ గ్రామం లేదా జిల్లా వాటా ఇందులో లేదు, కాబట్టి కార్యాలయంలో అడగండి.', 'आपके पास की सड़क, स्कूल, अस्पताल और पेंशन का खर्च इसी पैसे से होता है। इसमें आपके गाँव या ज़िले का हिस्सा नहीं है, इसलिए कार्यालय से पूछें।'),
  },
  audit: {
    name: t('Audit report', 'ఆడిట్ రిపోర్ట్', 'ऑडिट रिपोर्ट'),
    says: t('Government auditors (CAG) checked this: {about}. An audit finding is a point the department must answer. It is not proof of wrongdoing.', 'ప్రభుత్వ ఆడిటర్లు (CAG) తనిఖీ చేసిన విషయం: {about}. ఆడిట్ పరిశీలనకు శాఖ జవాబు ఇవ్వాలి. అది తప్పు జరిగిందని రుజువు కాదు.', 'सरकारी ऑडिटरों (CAG) ने इसकी जाँच की: {about}। ऑडिट टिप्पणी का जवाब विभाग को देना होता है। यह गड़बड़ी का सबूत नहीं है।'),
    matters: t('If this work or service is near you, the report shows what to ask about: whether it was finished, whether money was left unspent, and what the department answered.', 'ఈ పని లేదా సేవ మీ దగ్గర ఉంటే ఏం అడగాలో ఈ రిపోర్ట్ చెబుతుంది: పని పూర్తయిందా, డబ్బు ఖర్చు కాకుండా మిగిలిందా, శాఖ ఏం జవాబు ఇచ్చింది.', 'यह काम या सेवा आपके पास हो तो रिपोर्ट बताती है कि क्या पूछना है: काम पूरा हुआ या नहीं, पैसा बचा या नहीं, और विभाग ने क्या जवाब दिया।'),
  },
  survey: {
    name: t('State survey', 'రాష్ట్ర సర్వే', 'राज्य सर्वे'),
    says: t('This yearly survey for {period} tells how the state is doing in farming, income, schools, health and other work. Many of its figures are estimates.', '{period} వార్షిక సర్వే ఇది. వ్యవసాయం, ఆదాయం, బడులు, ఆరోగ్యం వంటి వాటిలో రాష్ట్రం ఎలా ఉందో చెబుతుంది. చాలా లెక్కలు అంచనాలు.', '{period} का यह सालाना सर्वे बताता है कि खेती, आय, स्कूल, स्वास्थ्य में राज्य कैसा कर रहा है। इसके कई आँकड़े अनुमान हैं।'),
    matters: t('Some tables are by district, so you can see yours. A district figure still does not tell about one village or one family.', 'కొన్ని పట్టికలు జిల్లాల వారీగా ఉన్నాయి, మీ జిల్లా చూడవచ్చు. అయినా జిల్లా లెక్క ఒక గ్రామం లేదా ఒక కుటుంబం గురించి చెప్పదు.', 'कुछ तालिकाएँ ज़िलेवार हैं, इसलिए अपना ज़िला देख सकते हैं। फिर भी ज़िले का आँकड़ा एक गाँव या एक परिवार के बारे में नहीं बताता।'),
  },
  statistics: {
    name: t('Statistics', 'గణాంకాలు', 'आँकड़े'),
    says: t('This official statistics paper{forPeriod} gives counted or estimated figures about the state.', 'రాష్ట్రం గురించి లెక్కించిన లేదా అంచనా వేసిన అంకెలు ఉన్న అధికారిక పత్రం ఇది{forPeriod}.', 'यह सरकारी आँकड़ों का कागज़ है{forPeriod}, जिसमें राज्य के गिने हुए या अनुमानित आँकड़े हैं।'),
    matters: t('It shows whether prices, crops, jobs or rain went up or down. It is about the whole state, not your own village.', 'ధరలు, పంటలు, ఉద్యోగాలు, వర్షం పెరిగాయా తగ్గాయా చెబుతుంది. ఇది మొత్తం రాష్ట్రం గురించి, మీ ఒక్క గ్రామం గురించి కాదు.', 'इससे पता चलता है कि दाम, फसल, नौकरी या बारिश बढ़ी या घटी। यह पूरे राज्य के बारे में है, सिर्फ़ आपके गाँव के बारे में नहीं।'),
  },
  annual: {
    name: t('Annual report', 'వార్షిక నివేదిక', 'वार्षिक रिपोर्ट'),
    says: t('In this yearly report for {period} an office tells what work it did. A target in it is what the office wanted to do, not what was done.', '{period}లో చేసిన పని గురించి ఒక కార్యాలయం ఇచ్చిన వార్షిక నివేదిక ఇది. ఇందులో లక్ష్యం అంటే చేయాలనుకున్నది, చేసినది కాదు.', '{period} की इस सालाना रिपोर्ट में कार्यालय बताता है कि उसने क्या काम किया। इसमें लक्ष्य का मतलब है जो करना था, न कि जो हुआ।'),
    matters: t('You can compare what the office says with what you see near you, and ask about any gap.', 'కార్యాలయం చెప్పినదాన్ని మీ దగ్గర కనిపిస్తున్న దానితో పోల్చి, తేడా ఉంటే అడగవచ్చు.', 'कार्यालय जो कहता है उसे अपने आसपास से मिलाकर देखें, और फ़र्क हो तो पूछें।'),
  },
  order: {
    name: t('Government order or circular', 'ప్రభుత్వ ఉత్తర్వు లేదా సర్క్యులర్', 'सरकारी आदेश या परिपत्र'),
    says: t('This is a written instruction from the government to its offices: "{title}". Its own words are shown below.', 'ప్రభుత్వం తన కార్యాలయాలకు ఇచ్చిన రాతపూర్వక ఆదేశం ఇది: "{title}". దాని మాటలు కింద ఉన్నాయి.', 'यह सरकार का अपने कार्यालयों को लिखित निर्देश है: "{title}"। इसके अपने शब्द नीचे हैं।'),
    matters: t('An office must follow the order that is in force. Give its number or date when you ask. A later order can change it.', 'అమలులో ఉన్న ఉత్తర్వును కార్యాలయం పాటించాలి. అడిగేటప్పుడు దాని నంబర్ లేదా తేదీ చెప్పండి. తర్వాతి ఉత్తర్వు దీన్ని మార్చవచ్చు.', 'कार्यालय को लागू आदेश मानना होता है। पूछते समय उसका नंबर या तारीख़ बताएँ। बाद का आदेश इसे बदल सकता है।'),
  },
  law: {
    name: t('Law or rules', 'చట్టం లేదా నియమాలు', 'कानून या नियम'),
    says: t('This is the text of a law or of rules: "{title}". It says what people can ask for and what an office must do.', 'ఇది ఒక చట్టం లేదా నియమాల పాఠం: "{title}". ప్రజలు ఏం అడగవచ్చో, కార్యాలయం ఏం చేయాలో ఇది చెబుతుంది.', 'यह कानून या नियम का पाठ है: "{title}"। यह बताता है कि लोग क्या माँग सकते हैं और कार्यालय को क्या करना है।'),
    matters: t('It applies to everyone it names, in your village or town too. You can quote its section when an office says no.', 'ఇది పేర్కొన్న అందరికీ, మీ గ్రామం లేదా పట్టణంలో కూడా వర్తిస్తుంది. కార్యాలయం కాదంటే దాని సెక్షన్ చెప్పవచ్చు.', 'यह जिन लोगों का नाम लेता है, उन सब पर लागू है, आपके गाँव या शहर में भी। कार्यालय मना करे तो इसकी धारा बता सकते हैं।'),
  },
  charter: {
    name: t('Citizen charter', 'పౌర సేవా పత్రం', 'नागरिक अधिकार पत्र'),
    says: t('This is a promise from an office about its services: what it gives, and often in how many days. It is "{title}".', 'తన సేవల గురించి ఒక కార్యాలయం ఇచ్చిన హామీ ఇది: ఏమి ఇస్తుంది, చాలాసార్లు ఎన్ని రోజుల్లో ఇస్తుంది. పత్రం: "{title}".', 'यह सेवाओं के बारे में कार्यालय का वादा है: क्या देगा, और अक्सर कितने दिन में। कागज़: "{title}"।'),
    matters: t('If your work takes longer than the days given, show the charter and ask for the reason.', 'ఇందులో ఉన్న రోజుల కంటే మీ పని ఆలస్యమైతే, ఈ పత్రం చూపి కారణం అడగండి.', 'आपका काम दिए गए दिनों से ज़्यादा समय ले तो यह पत्र दिखाकर कारण पूछें।'),
  },
  scheme: {
    name: t('Scheme or guideline', 'పథకం లేదా మార్గదర్శకం', 'योजना या दिशानिर्देश'),
    says: t('This official page is about a scheme or its rules: "{title}". Its own words are shown below.', 'ఈ అధికారిక పేజీ ఒక పథకం లేదా దాని నియమాల గురించి: "{title}". దాని మాటలు కింద ఉన్నాయి.', 'यह सरकारी पेज किसी योजना या उसके नियमों के बारे में है: "{title}"। इसके अपने शब्द नीचे हैं।'),
    matters: t('Someone at home may fit it. Only the office can decide that, so ask at your village or ward secretariat.', 'మీ ఇంట్లో ఎవరికైనా ఇది వర్తించవచ్చు. అది కార్యాలయం మాత్రమే నిర్ణయిస్తుంది, కాబట్టి మీ గ్రామ లేదా వార్డు సచివాలయంలో అడగండి.', 'आपके घर में किसी को यह मिल सकता है। यह सिर्फ़ कार्यालय तय कर सकता है, इसलिए अपने ग्राम या वार्ड सचिवालय में पूछें।'),
  },
  service: {
    name: t('How to get a service', 'సేవ ఎలా పొందాలి', 'सेवा कैसे लें'),
    says: t('This official page tells how to get a service, or what it costs: "{title}". Its own words are shown below.', 'ఒక సేవ ఎలా పొందాలో లేదా దాని రుసుము ఎంతో ఈ అధికారిక పేజీ చెబుతుంది: "{title}". దాని మాటలు కింద ఉన్నాయి.', 'यह सरकारी पेज बताता है कि कोई सेवा कैसे लें या उसका शुल्क क्या है: "{title}"। इसके अपने शब्द नीचे हैं।'),
    matters: t('Read the papers and fees before you go, so you do not have to go twice. Pay only what the page or the receipt says.', 'వెళ్ళే ముందు ఏ పత్రాలు, ఎంత రుసుము చూసుకోండి, రెండుసార్లు తిరగక్కర్లేదు. పేజీలో లేదా రసీదులో ఉన్నంతే కట్టండి.', 'जाने से पहले कागज़ और शुल्क देख लें, ताकि दो बार न जाना पड़े। उतना ही दें जितना पेज या रसीद में लिखा है।'),
  },
  office: {
    name: t('What an office does', 'కార్యాలయం చేసే పని', 'कार्यालय क्या करता है'),
    says: t('This official page tells what an office does: "{title}". Its own words are shown below.', 'ఒక కార్యాలయం ఏం చేస్తుందో ఈ అధికారిక పేజీ చెబుతుంది: "{title}". దాని మాటలు కింద ఉన్నాయి.', 'यह सरकारी पेज बताता है कि कार्यालय क्या करता है: "{title}"। इसके अपने शब्द नीचे हैं।'),
    matters: t('It helps you go to the right office the first time. A scheme on it may be old, so ask whether it still runs.', 'మొదటిసారే సరైన కార్యాలయానికి వెళ్ళడానికి ఇది సహాయపడుతుంది. ఇందులోని పథకం పాతది కావచ్చు, ఇంకా నడుస్తోందా అడగండి.', 'इससे पहली बार में सही कार्यालय पहुँच सकते हैं। इस पर लिखी योजना पुरानी हो सकती है, इसलिए पूछें कि वह चल रही है या नहीं।'),
  },
};

export const FOR_PERIOD = t(' for {period}', ' ({period})', ' ({period})');
export const DEPARTMENT_SAYS = t('For {name}: {amount} is planned in {year}.', '{name}: {year}లో కేటాయించినది {amount}.', '{name}: {year} में {amount} रखे गए हैं।');
export const SHARE = t('Out of every ₹100 the state plans to use in {year}, about ₹{share} is for this.', '{year}లో రాష్ట్రం వాడాలనుకున్న ప్రతి ₹100లో దీనికి సుమారు ₹{share}.', '{year} में राज्य जो भी ₹100 लगाना चाहता है, उसमें से लगभग ₹{share} इसके लिए हैं।');
export const MEANING = {
  budget: t('Planned before the year began. Not yet spending.', 'సంవత్సరం మొదలవక ముందే వేసిన ప్రణాళిక. ఇంకా ఖర్చు కాదు.', 'साल शुरू होने से पहले की योजना। अभी खर्च नहीं।'),
  revised: t('A corrected guess during the year. Not the final figure.', 'సంవత్సరం మధ్యలో సరిచేసిన అంచనా. తుది లెక్క కాదు.', 'साल के बीच सुधारा गया अनुमान। अंतिम आँकड़ा नहीं।'),
  actual: t('Money really spent, from the final accounts.', 'నిజంగా ఖర్చు చేసిన డబ్బు, తుది లెక్కల నుండి.', 'सच में खर्च हुआ पैसा, अंतिम लेखों से।'),
  released: t('Money sent to the office to pay people.', 'ప్రజలకు ఇవ్వడానికి కార్యాలయానికి పంపిన డబ్బు.', 'लोगों को देने के लिए कार्यालय को भेजा गया पैसा।'),
  paid: t('Money that reached people.', 'ప్రజలకు అందిన డబ్బు.', 'लोगों तक पहुँचा पैसा।'),
  lent: t('A bank loan that farmers must pay back. Not government spending.', 'రైతులు తిరిగి కట్టాల్సిన బ్యాంకు రుణం. ప్రభుత్వ ఖర్చు కాదు.', 'बैंक का कर्ज़, जो किसानों को लौटाना है। सरकारी खर्च नहीं।'),
  printed: t('As printed in the paper.', 'పత్రంలో ఉన్నట్టే.', 'जैसा कागज़ में छपा है।'),
};

export const CHANGES = {
  budget: t('Budget against budget, {name}: {before} in {from}, {after} in {to}. That is {percent}% {direction}. The paper does not give the reason.', 'బడ్జెట్‌ను బడ్జెట్‌తో పోల్చితే, {name}: {from}లో {before}, {to}లో {after}. అంటే {percent}% {direction}. కారణం పత్రంలో లేదు.', 'बजट से बजट की तुलना, {name}: {from} में {before}, {to} में {after}। यानी {percent}% {direction}। कारण कागज़ में नहीं है।'),
  short: t('In {year}, {planned} was planned for {name}, and the revised estimate is {revised}.', '{year}లో {name} కోసం {planned} కేటాయించారు, సవరించిన అంచనా {revised}.', '{year} में {name} के लिए {planned} रखे गए थे, संशोधित अनुमान {revised} है।'),
  more: t('more', 'ఎక్కువ', 'ज़्यादा'),
  less: t('less', 'తక్కువ', 'कम'),
  figures: t('The office changed this page on {date}, and a figure in it changed. The earlier text is kept.', 'కార్యాలయం ఈ పేజీని {date}న మార్చింది, అందులో ఒక అంకె మారింది. పాత పాఠం దాచి ఉంచాం.', 'कार्यालय ने यह पेज {date} को बदला, और इसमें एक आँकड़ा बदला। पुराना पाठ रखा है।'),
  words: t('The office changed the words of this page on {date}. The earlier text is kept.', 'కార్యాలయం ఈ పేజీ మాటలను {date}న మార్చింది. పాత పాఠం దాచి ఉంచాం.', 'कार्यालय ने {date} को इस पेज के शब्द बदले। पुराना पाठ रखा है।'),
  editions: t('I also hold the edition for {periods}. Compare the same line in both.', '{periods} సంచిక కూడా నా దగ్గర ఉంది. రెండింటిలో ఒకే వరుసను పోల్చండి.', 'मेरे पास {periods} का संस्करण भी है। दोनों में एक ही पंक्ति की तुलना करें।'),
  none: t('I have no earlier edition to compare with, so I cannot say what changed.', 'పోల్చడానికి పాత సంచిక నా దగ్గర లేదు, కాబట్టి ఏం మారిందో చెప్పలేను.', 'तुलना के लिए पुराना संस्करण मेरे पास नहीं है, इसलिए क्या बदला यह नहीं बता सकती।'),
};

export const UNCERTAIN = {
  part: t('I hold {pages} of its {of} pages: the ones with the main figures.', 'దీని {of} పేజీల్లో ప్రధాన లెక్కలున్న {pages} పేజీలు మాత్రమే నా దగ్గర ఉన్నాయి.', 'इसके {of} में से {pages} पेज मेरे पास हैं: जिनमें मुख्य आँकड़े हैं।'),
  split: t('There is no split by district or village.', 'జిల్లా లేదా గ్రామం వారీ లెక్క లేదు.', 'ज़िले या गाँव का हिसाब नहीं है।'),
  accounts: t('Final accounts after {year} are not out in the papers I hold.', '{year} తర్వాత తుది లెక్కలు నా దగ్గరి పత్రాల్లో లేవు.', '{year} के बाद के अंतिम लेखे मेरे पास के कागज़ों में नहीं हैं।'),
  findings: t('This page gives what the report covers, not each finding or the reply of the department. Open the source for the full report.', 'ఈ పేజీలో రిపోర్ట్ దేని గురించో ఉంది, ఒక్కో పరిశీలన గానీ శాఖ జవాబు గానీ లేదు. పూర్తి రిపోర్ట్ కోసం ఆధారం తెరవండి.', 'इस पेज पर रिपोर्ट किस बारे में है यह है, हर टिप्पणी या विभाग का जवाब नहीं। पूरी रिपोर्ट के लिए स्रोत खोलें।'),
  estimate: t('Many figures are estimates and can change. They do not tell about one village.', 'చాలా లెక్కలు అంచనాలు, మారవచ్చు. అవి ఒక గ్రామం గురించి చెప్పవు.', 'कई आँकड़े अनुमान हैं और बदल सकते हैं। वे एक गाँव के बारे में नहीं बताते।'),
  noDate: t('The paper gives no date, so ask whether it still applies.', 'పత్రం మీద తేదీ లేదు, కాబట్టి ఇంకా వర్తిస్తుందా అని అడగండి.', 'कागज़ पर तारीख़ नहीं है, इसलिए पूछें कि यह अब भी लागू है या नहीं।'),
  old: t('It is from {year}, so a rule or fee may have changed since.', 'ఇది {year} నాటిది, కాబట్టి నియమం లేదా రుసుము మారి ఉండవచ్చు.', 'यह {year} का है, इसलिए नियम या शुल्क बदल गया हो सकता है।'),
  former: t('Part of it uses names of schemes that have since changed. That part is not used in answers.', 'దీనిలో కొంత భాగంలో ఇప్పుడు మారిన పథకాల పేర్లు ఉన్నాయి. ఆ భాగాన్ని జవాబుల్లో వాడం.', 'इसके कुछ हिस्से में उन योजनाओं के नाम हैं जो बदल चुकी हैं। वह हिस्सा जवाबों में इस्तेमाल नहीं होता।'),
  conflict: t('Another official paper, "{title}", gives a different figure ({figure}) for the same thing. Ask the office which one applies.', 'మరో అధికారిక పత్రం "{title}" అదే విషయానికి వేరే అంకె ({figure}) చెబుతోంది. ఏది వర్తిస్తుందో కార్యాలయంలో అడగండి.', 'एक और सरकारी कागज़ "{title}" में उसी बात का अलग आँकड़ा ({figure}) है। कौन सा लागू है, कार्यालय से पूछें।'),
  confirm: t('Rules can change after we read the page on {date}. Confirm before you go.', 'మేము {date}న చూసిన తర్వాత నియమాలు మారి ఉండవచ్చు. వెళ్ళే ముందు నిర్ధారించుకోండి.', 'हमने पेज {date} को देखा था, उसके बाद नियम बदल सकते हैं। जाने से पहले पुष्टि करें।'),
};

export const STEPS = {
  share: t('Ask {office} for the share of your district and the list of works.', 'మీ జిల్లా వాటా, పనుల జాబితా వీరిని అడగండి: {office}.', 'अपने ज़िले का हिस्सा और कामों की सूची इनसे माँगें: {office}।'),
  auditAsk: t('Ask {office} what it answered to the audit.', 'ఆడిట్‌కు ఏం జవాబు ఇచ్చారో వీరిని అడగండి: {office}.', 'ऑडिट का क्या जवाब दिया, यह इनसे पूछें: {office}।'),
  secretariat: t('Ask at your village or ward secretariat, and take the papers named on the page.', 'మీ గ్రామ లేదా వార్డు సచివాలయంలో అడగండి, పేజీలో పేర్కొన్న పత్రాలు తీసుకెళ్ళండి.', 'अपने ग्राम या वार्ड सचिवालय में पूछें, और पेज पर बताए कागज़ ले जाएँ।'),
  office: t('Go to {office} for this.', 'దీనికి వెళ్ళాల్సింది: {office}.', 'इसके लिए यहाँ जाएँ: {office}।'),
  source: t('Open the official paper and check the page.', 'అధికారిక పత్రం తెరిచి పేజీ చూడండి.', 'सरकारी कागज़ खोलकर पेज देखें।'),
  site: t('Official website: {name}', 'అధికారిక వెబ్‌సైట్: {name}', 'आधिकारिक वेबसाइट: {name}'),
  rti: t('If the office does not answer, ask in writing under the Right to Information Act.', 'కార్యాలయం జవాబు ఇవ్వకపోతే సమాచార హక్కు చట్టం కింద రాసి అడగండి.', 'कार्यालय जवाब न दे तो सूचना के अधिकार के तहत लिखकर पूछें।'),
};
