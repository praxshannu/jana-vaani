// Reads money out of the tables of official reports. No AI: each kind of table has its own reader,
// which knows from the column headings what a figure is (planned, revised, really spent, released or
// paid out), its year and its unit. A row or table that does not add up is left out, never repaired.
import { districtOf } from '../router/area.js';

/**
 * @typedef {object} Figure
 * @property {string} doc id of the document
 * @property {number} page
 * @property {string} line the name of the row, as the report writes it
 * @property {'budget' | 'revised' | 'actual' | 'released' | 'paid' | 'lent'} stage
 * @property {string} year financial year, "2026-27"
 * @property {number} crore
 * @property {string} raw the figure as printed
 * @property {string} [district]
 * @property {number} [people]
 * @property {string} [until] last day the figure covers, as printed
 */

const YEAR = '(\\d{4}-\\d{2})';
const LAKHS = '(?:-?\\d+(?:,\\d\\d)?\\.\\d\\d|\\.\\.)'; // "3629,61.10" is 3,629 crore and 61.10 lakh
const CRORE = '-?[\\d,]+\\.\\d\\d';
const number = (s) => Number(s.replace(/,/g, ''));
const round = (n) => Math.round(n * 100) / 100;
const flat = (text) => text.replace(/\s+/g, ' ');

// Department volumes: "Net Total DEMAND XXXII" and each head of department, for four columns.
const VOLUME = new RegExp(`Accounts ${YEAR}.{0,20}?Budget Estimate ${YEAR}.{0,20}?Revised Estimate ${YEAR}.{0,20}?Budget Estimate ${YEAR}`);
const TOTAL = new RegExp(`(Net |Gross )?Total (DEMAND [XVIL]+|[A-Z][A-Z ,&()'./-]{4,140}?)((?: ${LAKHS}){4})(?= |$)`, 'g');
function fromVolume(text) {
  const years = text.match(VOLUME);
  if (!years || !/SUMMARY/.test(text) || !/Rupees in Lakhs/i.test(text)) return [];
  const stages = ['actual', 'budget', 'revised', 'budget'];
  return [...text.matchAll(TOTAL)]
    .filter(([, kind]) => kind !== 'Gross ') // before money that came back is taken away
    .flatMap(([, , line, values]) =>
      values.trim().split(' ').flatMap((raw, i) => (raw === '..' ? [] : [{ line: line.trim(), stage: stages[i], year: years[i + 1], crore: round(number(raw) / 100), raw }])));
}

// Budget in Brief, sector table: revenue, capital and total for two columns.
const COLUMN = { Accts: 'actual', BE: 'budget', RE: 'revised' };
const SECTORS = new RegExp(`SECTOR (Accts|BE|RE)\\.? ${YEAR} (Accts|BE|RE)\\.? ${YEAR}`);
const SECTOR_ROW = new RegExp(`(?:^| )(?:\\d{1,2} |[A-C] |)([A-Z][A-Za-z&,. ]{3,40}?) (${CRORE}) (${CRORE}) (${CRORE}) (${CRORE}) (${CRORE}) (${CRORE})(?= |$)`, 'g');
function fromSectors(text) {
  const head = text.match(SECTORS);
  if (!head) return [];
  return [...text.matchAll(SECTOR_ROW)].filter((m) => !/to Total/.test(m[1])).flatMap((m) =>
    [0, 1].flatMap((i) => {
      const [revenue, capital, total] = m.slice(2 + i * 3, 5 + i * 3).map(number);
      if (Math.abs(revenue + capital - total) > 0.021) return [];
      return [{ line: m[1].replace(/\.$/, '').trim(), stage: COLUMN[head[1 + i * 2]], year: head[2 + i * 2], crore: total, raw: m[4 + i * 3] }];
    }));
}

// Budget in Brief, "at a glance": lines for the whole state in four columns.
const GLANCE = new RegExp(`Particulars Accounts ${YEAR} B\\.E ${YEAR} R\\.E ${YEAR} B\\.E ${YEAR}`);
const WHOLE = ['Revenue Receipts', 'Tax Revenue', 'Total Expenditure', 'Revenue Expenditure', 'Capital Expenditure', 'Revenue Deficit', 'Fiscal Deficit'];
function fromGlance(text) {
  const years = text.match(GLANCE);
  if (!years) return [];
  const stages = ['actual', 'budget', 'revised', 'budget'];
  return WHOLE.flatMap((line) => {
    const row = text.match(new RegExp(`(?:^| )(?:[IVX]+|\\d+) ${line}(?: \\([^)]*\\))?((?: ${CRORE}){4})(?= )`));
    return row ? row[1].trim().split(' ').map((raw, i) => ({ line, stage: stages[i], year: years[i + 1], crore: number(raw), raw })) : [];
  });
}

// What is set aside for a community across all departments.
const COMPONENT = new RegExp(`((?:BACKWARD CLASSES|MINORITIES|SCHEDULED CASTES?|SCHEDULED TRIBES?|SC|ST)) (?:SUB.?PLAN )?COMPONENT ?: ?${YEAR}`, 'i');
const componentOf = (text) => text.match(COMPONENT);
function fromComponent(text) {
  const head = componentOf(text);
  const total = text.match(new RegExp(`Grand Total (${LAKHS})(?= |$)`));
  if (!total) return [];
  const year = head?.[2] ?? text.match(new RegExp(`Department BE ${YEAR}`))?.[1];
  return year && /Rupees in Lakhs/i.test(text) ? [{ line: head ? `${head[1].toUpperCase()} COMPONENT` : null, stage: 'budget', year, crore: round(number(total[1]) / 100), raw: total[1] }] : [];
}

// District tables: how many numbers a row has, and which of them is money.
const DISTRICT_TABLES = [
  { line: 'NTR Bharosa Pension', caption: new RegExp(`District wise Releases and Disbursement under NTR Bharosa Pension Scheme for the FY ${YEAR} upto ([\\d.]+)`, 'i'), numbers: 4, money: [{ at: 1, stage: 'released', people: 0 }, { at: 3, stage: 'paid', people: 2 }], unit: 1e7 },
  { line: 'Deepam-2 gas subsidy', caption: /District Wise beneficiaries data of the Deepam-2 Scheme/i, numbers: 2, money: [{ at: 1, stage: 'paid', people: 0 }], unit: 1e7 },
  { line: 'Farm loans', caption: new RegExp(`Disbursement of Agriculture Credit loan during ${YEAR}`, 'i'), numbers: 3, money: [{ at: 2, stage: 'lent' }], unit: 1 },
];
function fromDistricts(text, period) {
  return DISTRICT_TABLES.flatMap(({ line, caption, numbers, money, unit }) => {
    const said = text.match(caption);
    if (!said) return [];
    const table = text.slice(said.index + said[0].length);
    const rows = [...table.matchAll(new RegExp(`(?:^| )\\d{1,2} ([A-Za-z][A-Za-z. ]+?)((?: \\d+){${numbers}})(?= \\d{1,2} [A-Za-z]| Total )`, 'g'))].map((m) => ({ name: m[1], values: m[2].trim().split(' ').map(Number) }));
    const total = table.match(new RegExp(` Total((?: \\d+){${numbers}})(?= |$)`))?.[1].trim().split(' ').map(Number);
    const addsUp = total && rows.length > 1 && money.every(({ at }) => rows.reduce((n, r) => n + r.values[at], 0) === total[at]);
    const year = said[1] ?? period;
    if (!addsUp || !year) return [];
    const read = (values, where) => money.map(({ at, stage, people }) => ({ line, stage, year, ...where, crore: round(values[at] / unit), raw: String(values[at]), ...(people !== undefined && { people: values[people] }), ...(said[2] && { until: said[2] }) }));
    return [...read(total, {}), ...rows.flatMap(({ name, values }) => {
      const district = districtNamed(name);
      return district ? read(values, { district }) : [];
    })];
  });
}

// "Dr.B.R. Ambedkar Konaseema", "YSR.Kadapa" and "Ananthapuramu" are districts we know by a shorter name.
const districtNamed = (name) => districtOf(name.replace(/\./g, ' ').replace(/Ananth?apur\w*/i, 'Anantapur').replace(/Sitarama ?Raju|SitharamaRaju/i, 'Sitharama Raju').replace(/^ ?Alluri ?Sitha/i, 'Alluri Sitha').replace(/Nandyala/i, 'Nandyal').replace(/SathyaSai|Satya ?Sai/i, 'Sathya Sai').replace(/\s+/g, ' ').trim());

const LINE_IN_TITLE = [[/backward/i, 'BACKWARD CLASSES COMPONENT'], [/minorit/i, 'MINORITIES COMPONENT'], [/scheduled castes/i, 'SCHEDULED CASTES COMPONENT'], [/scheduled tribes/i, 'SCHEDULED TRIBES COMPONENT']];

/** @returns {Figure[]} */
export function moneyFigures(doc) {
  // The grand total may stand pages after the heading that says whose it is.
  const heading = doc.pages.map(({ text }) => componentOf(flat(text))).find(Boolean);
  const inTitle = heading ? `${heading[1].toUpperCase()} COMPONENT` : LINE_IN_TITLE.find(([p]) => p.test(doc.title))?.[1];
  const seen = new Set();
  return doc.pages.flatMap(({ page, text }) => {
    const all = flat(text);
    return [...fromVolume(all), ...fromSectors(all), ...fromGlance(all), ...fromComponent(all), ...fromDistricts(all, doc.period ?? doc.title.match(/\d{4}-\d{2}/)?.[0])]
      .map((f) => ({ doc: doc.id, page, ...f, line: f.line ?? inTitle }))
      .filter((f) => {
        const key = [f.line, f.stage, f.year, f.district].join('|');
        return f.line && !seen.has(key) && seen.add(key);
      });
  });
}
