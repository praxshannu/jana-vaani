// The sentences code builds village money answers from.
export const STATUS = {
  te: { inProgress: 'జరుగుతోంది', notStarted: 'ఇంకా మొదలవలేదు', completed: 'పూర్తయింది', null: 'స్థితి నమోదు లేదు' },
  en: { inProgress: 'in progress', notStarted: 'not started', completed: 'completed', null: 'status not recorded' },
  hi: { inProgress: 'काम जारी है', notStarted: 'अभी शुरू नहीं हुआ', completed: 'पूरा हो गया', null: 'स्थिति दर्ज नहीं' },
  tenglish: { inProgress: 'work జరుగుతోంది', notStarted: 'ఇంకా start కాలేదు', completed: 'complete అయింది', null: 'status record లేదు' },
};

// {p} = planned total, {s} = recorded spending, {k} = works with recorded spending, {a} = biggest planned amount.
export const PHRASES = {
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

export const fill = (template, values) => template.replace(/\{(\w+)\}/g, (_, key) => values[key]);

// {k} of {n} works. Both approvals missing on every work is said in one sentence.
export const NOTES = {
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
