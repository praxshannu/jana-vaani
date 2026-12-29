// The figures read out of official tables: right stage, right year, right unit, or not at all.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moneyFigures } from '../lib/reports/figures.js';

const doc = (text, over = {}) => ({ id: 'd1', title: 'Budget 2026-27', url: 'https://x.gov.in/a.pdf', pages: [{ page: 7, text }], ...over });
const SUMMARY = `XXXII DEMAND
RURAL DEVELOPMENT
SUMMARY ( Rupees in Lakhs)
HEAD OF ACCOUNT
Accounts
2024-25
Budget
Estimate
2025-26
Revised
Estimate
2025-26
Budget
Estimate
2026-27
Gross Total RURAL
DEVELOPMENT
DEPARTMENT
3736,10.27 8026,68.04 5060,69.71 11210,27.59
Deduct - Recoveries -124,13.46 .. .. ..
Net Total RURAL
DEVELOPMENT
DEPARTMENT
3611,96.81 8026,68.04 5060,69.71 11210,27.59
Gross Total DEMAND XXXII 3753,74.56 8033,03.16 5073,00.12 11217,51.51
Net Total DEMAND XXXII 3629,61.10 8033,03.16 5073,00.12 11217,51.51
62`;

test('a budget volume: spending, budget and revised estimate are told apart, in crore', () => {
  const f = moneyFigures(doc(SUMMARY));
  const of = (line, stage, year) => f.find((x) => x.line === line && x.stage === stage && x.year === year);
  assert.equal(of('DEMAND XXXII', 'actual', '2024-25').crore, 3629.61);
  assert.equal(of('DEMAND XXXII', 'budget', '2025-26').crore, 8033.03);
  assert.equal(of('DEMAND XXXII', 'revised', '2025-26').crore, 5073);
  assert.equal(of('DEMAND XXXII', 'budget', '2026-27').crore, 11217.52);
  assert.equal(of('RURAL DEVELOPMENT DEPARTMENT', 'actual', '2024-25').crore, 3611.97, 'the net figure, not the gross one');
  assert.deepEqual([of('DEMAND XXXII', 'actual', '2024-25').page, of('DEMAND XXXII', 'actual', '2024-25').raw], [7, '3629,61.10']);
});

test('".." is no figure, not zero', () => {
  const f = moneyFigures(doc(SUMMARY.replace('3629,61.10 8033', '.. 8033')));
  assert.equal(f.some((x) => x.line === 'DEMAND XXXII' && x.stage === 'actual'), false);
});

test('Budget in Brief: sector totals, checked against revenue plus capital', () => {
  const text = `Sector-wise allocation (Revenue & Capital)
SL. No SECTOR Accts. 2024-25 BE 2025-26
Revenue Capital Total Revenue Capital Total
13 Medical 13,760.49 1,114.97 14,875.46 16,558.97 2,705.96 19,264.93
%to Total 6.04 2.52 5.46 6.59 3.80 5.98
14 Water Supply, Sanitation 547.69 900.74 9,999.99 916.24 2,800.51 3,716.75
\` In Crore`;
  const f = moneyFigures(doc(text));
  assert.deepEqual(f.filter((x) => x.line === 'Medical').map((x) => [x.stage, x.year, x.crore]), [['actual', '2024-25', 14875.46], ['budget', '2025-26', 19264.93]]);
  assert.deepEqual(f.filter((x) => /Water/.test(x.line)).map((x) => x.year), ['2025-26'], 'a row that does not add up is left out');
});

test('Budget at a glance: whole-state lines', () => {
  const f = moneyFigures(doc('Budget at a GlanceParticulars Accounts\n2024-25\nB.E\n2025-26\nR.E\n2025-26\nB.E\n2026-27\n1 2 3 4 5\nIX Total Expenditure 2,72,286.08 3,22,359.34 3,00,534.67 3,32,205.33\nXIII Fiscal Deficit (XII - VI - VII + 10) -81,362.44 -79,926.90 -80,567.47 -75,868.09\n` In Crore'));
  assert.deepEqual(f.filter((x) => x.line === 'Total Expenditure').map((x) => x.crore), [272286.08, 322359.34, 300534.67, 332205.33]);
  assert.equal(f.find((x) => x.line === 'Fiscal Deficit' && x.stage === 'budget' && x.year === '2026-27').crore, -75868.09);
});

test('community budgets: the grand total, in crore', () => {
  const f = moneyFigures(doc('Chapter - 2\nBACKWARD CLASSES COMPONENT: 2026-27\nS.No Department BE 2026-27\n(Rupees in Lakhs)\n1 Agriculture Department 1976,37.95\nGrand Total 51020,56.09\n5'));
  assert.deepEqual(f.filter((x) => x.line === 'BACKWARD CLASSES COMPONENT').map((x) => [x.stage, x.year, x.crore]), [['budget', '2026-27', 51020.56]]);
});

test('district table: released and paid out are two figures, and the rows must add up', () => {
  const table = (total) => `Annexure 8.16: District wise Releases and Disbursement under NTR Bharosa Pension Scheme for the FY
2024-25 upto 31.12.2024
S.No District
Releases Disbursed
1 Guntur 262807 9720283500 261253 9646992500
2 Dr.B.R. Ambedkar Konaseema 245977 8790283000 244493 8714706500
Total 508784 ${total} 505746 18361699000
Source: SERP`;
  const f = moneyFigures(doc(table('18510566500'), { title: 'Socio Economic Survey 2024-25' }));
  assert.deepEqual(f.filter((x) => x.district === 'Guntur').map((x) => [x.line, x.stage, x.year, x.crore, x.people]), [['NTR Bharosa Pension', 'released', '2024-25', 972.03, 262807], ['NTR Bharosa Pension', 'paid', '2024-25', 964.7, 261253]]);
  assert.ok(f.some((x) => x.district === 'Konaseema'), 'the district is known by its own name');
  assert.deepEqual(f.filter((x) => !x.district).map((x) => [x.stage, x.crore]), [['released', 1851.06], ['paid', 1836.17]], 'and the total for the state');
  assert.ok(moneyFigures(doc(table('18510566500').replace('Guntur', 'Nandyala'), { title: 'Survey 2024-25' })).some((x) => x.district === 'Nandyal'));
  assert.equal(moneyFigures(doc(table('99999999999'), { title: 'Socio Economic Survey 2024-25' })).length, 0, 'a table that does not add up is not used');
});

test('text with no such table gives nothing', () => {
  assert.deepEqual(moneyFigures(doc('The Accounts for 2024-25 were presented. Total 12 works.')), []);
});

test('a grand total on a later page takes its name from the heading of the paper', () => {
  const pages = [{ page: 5, text: 'Chapter - 1\nSCHEDULED CASTES COMPONENT: 2026-27\nIntroduction' }, { page: 8, text: 'S.No Department BE 2026-27\n(Rupees in Lakhs)\n2 Sports Authority 9,00.00\nGrand Total 20643,57.13\n4' }];
  assert.deepEqual(moneyFigures(doc('', { title: 'Volume VII', pages })).map((x) => [x.line, x.crore, x.page]), [['SCHEDULED CASTES COMPONENT', 20643.57, 8]]);
});
