import fs from 'node:fs/promises';
import { registry, analyse } from './engine.mjs';
const read = async name => JSON.parse(await fs.readFile(new URL(name, import.meta.url), 'utf8'));
const plan = await read('./plan.json');
const dictionary = registry(await read('./lexicon.json'), await read('./lexicon-extra.json'));
const result = analyse(plan, dictionary);
if (result.errors.length) {
  console.error(result.errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`OK: ${result.lessons.length} lessons; ${plan.lessons.reduce((n,l)=>n+l.examples.length,0)} diagnostic examples; unique introductions and literal dictionary forms checked.`);
}
