// Spending checked against eGramSwaraj on 29 December 2026, for these activities only.
// A new figure is not labelled until it is added here.
export const CHECKED_WORK_IDS = ['122298067', '122275277', '122297756', '122298769', '122394232', '122297274'];

// True when there is recorded spending and all of it belongs to a checked activity.
export const spendingChecked = (works: { id: string; spent: number | null }[]) => {
  const spent = works.filter((w) => w.spent !== null);
  return spent.length > 0 && spent.every((w) => CHECKED_WORK_IDS.includes(w.id.replace('work-', '')));
};

// The chat gets no activity ids. Its amounts only come from eGramSwaraj works, and
// test/checked.test.js keeps every one with spending in the list above.
export const fromEgramSwaraj = (sources?: { url: string }[]) =>
  !!sources?.some((source) => source.url.startsWith('https://egramswaraj.gov.in/'));
