// Turns the examples in big.md into test cases: 35 departments, 6 personas, a simple and a detailed
// question each. Run it again when big.md changes.
//   node scripts/casesFromSpec.mjs ../big.md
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
console.log(`${cases.length} cases, ${new Set(cases.map((c) => c.code)).size} departments`);
