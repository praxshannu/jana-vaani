// Turns the examples in big.md into test cases: 35 departments, 6 personas, a simple and a detailed
// question each. Run it again when big.md changes.
//   node scripts/casesFromSpec.mjs ../big.md ../big_complex.md
import { readFileSync, writeFileSync } from 'node:fs';

const cases = [];
let code = null;
let persona = null;
for (const line of readFileSync(process.argv[2], 'utf8').split('\n')) {
  const section = line.match(/^## \d+\. (.*)$/);
  if (section) code = section[1].match(/\(([A-Z]{3})\)$/)?.[1] ?? null;
  const person = line.match(/^### (.+)$/);
  if (person) persona = person[1].trim();
  const query = line.match(/^- (Simple|Detailed) query: “(.+)”$/);
  if (query && code) cases.push({ code, persona, form: query[1].toLowerCase(), query: query[2] });
}
writeFileSync(new URL('../test/cases/personas.json', import.meta.url), `[\n${cases.map((c) => JSON.stringify(c)).join(',\n')}\n]\n`);
// big_complex.md: a simple, detailed, local and report question for each department.
if (process.argv[3]) {
  const more = [];
  let department = null;
  for (const line of readFileSync(process.argv[3], 'utf8').split('\n')) {
    if (/^#/.test(line)) department = line.match(/^### .*\(([A-Z]{3})\)$/)?.[1] ?? null;
    const query = line.match(/^- (Simple|Detailed|Local|Report) question — “(.+)”$/);
    if (query && department) more.push({ code: department, form: query[1].toLowerCase(), query: query[2] });
  }
  writeFileSync(new URL('../test/cases/complex.json', import.meta.url), `[\n${more.map((c) => JSON.stringify(c)).join(',\n')}\n]\n`);
  console.log(`${more.length} cases from the second file`);
}
console.log(`${cases.length} cases, ${new Set(cases.map((c) => c.code)).size} departments`);
