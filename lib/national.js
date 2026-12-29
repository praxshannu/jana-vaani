// Central government matters. Jana Vaani answers them from its records only, and never sends a
// person to a central office: with no record it names the Andhra Pradesh department, if one fits.
export const LEVELS = ['state', 'national'];

export const NO_NATIONAL_RECORD = {
  te: 'ఇది కేంద్ర ప్రభుత్వ విషయం. దీనికి నా దగ్గర రికార్డు లేదు, కాబట్టి ఊహించి చెప్పను.',
  en: 'This is a central government matter. I do not have a record for it, so I will not guess.',
  hi: 'यह केंद्र सरकार का विषय है। इसका रिकॉर्ड मेरे पास नहीं है, इसलिए मैं अंदाज़ा नहीं लगाऊँगी।',
  tenglish: 'ఇది central government విషయం. దీనికి నా దగ్గర record లేదు, కాబట్టి guess చేయను.',
};

// Added when an Andhra Pradesh department handles the same subject.
export const STATE_DEPARTMENT = {
  te: 'ఆంధ్రప్రదేశ్‌లో దీన్ని చూసే శాఖ: {department}.',
  en: 'In Andhra Pradesh, the department for this is {department}.',
  hi: 'आंध्र प्रदेश में इसका विभाग: {department}।',
  tenglish: 'Andhra Pradesh లో దీన్ని చూసే department: {department}.',
};

export const isNational = (selection) => selection.level === 'national';

export function nationalNoRecord(language, department) {
  return [NO_NATIONAL_RECORD[language], department && STATE_DEPARTMENT[language].replace('{department}', department.short[language])].filter(Boolean).join(' ');
}
