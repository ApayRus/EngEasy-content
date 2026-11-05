import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from '../../check.mjs';
import { allowedForms, normalize } from '../../morphology.mjs';

const folder = dirname(fileURLToPath(import.meta.url));
const draft = resolve(folder, '../..');
const root = resolve(draft, '../../..');
const json = async path => JSON.parse(await readFile(path, 'utf8'));
const course = await json(resolve(draft, 'course.json'));
const editorial = await json(resolve(folder, 'editorial.json'));
const bank = await json(resolve(draft, 'word-bank.json'));
assert.deepEqual(editorial.lessons.map(l => l.number), course.lessons.map(l => l.number));
const sample = structuredClone(course);
const originalAnchors = new Set(course.lessons.flatMap(l => l.anchors));
for (const [index, lesson] of sample.lessons.entries()) {
  lesson.anchors = editorial.lessons[index].probes;
  assert.equal(lesson.anchors.length, 2);
  for (const probe of lesson.anchors) assert.ok(!originalAnchors.has(probe), `Reused original anchor: ${probe}`);
}
const original = await check(course);
const diagnostic = await check(sample);
assert.deepEqual(original.errors, []);
assert.deepEqual(diagnostic.errors, []);

const lexicon = new Map(), knowledge = new Set(), explicit = new Set();
const earliest = new Map(), unlocks = [], unsupported = [];
const classes = new Set((await readdir(resolve(root, 'content/lexemes'), { withFileTypes: true }))
  .filter(d => d.isDirectory()).map(d => d.name));
const add = (headword, partOfSpeech) => {
  const key = normalize(headword);
  if (!lexicon.has(key)) lexicon.set(key, new Set());
  lexicon.get(key).add(partOfSpeech);
};
for (const lesson of course.lessons) {
  const before = new Set(knowledge);
  for (const label of [...lesson.knowledge.grammar, ...lesson.knowledge.morphology]) knowledge.add(label);
  if (['past-irregular', 'past-participle'].includes(lesson.id)) {
    const forms = [];
    for (const [headword, parts] of lexicon) {
      if (!parts.has('verb') && !parts.has('verbBe')) continue;
      const one = new Map([[headword, parts]]);
      const prior = allowedForms(one, before, new Set());
      const newlyAvailable = [...allowedForms(one, knowledge, new Set())].filter(f => !prior.has(f));
      if (newlyAvailable.length) forms.push({ headword, forms: newlyAvailable });
    }
    unlocks.push({ number: lesson.number, id: lesson.id, previouslyIntroducedVerbs: forms });
  }
  for (const word of lesson.words) {
    add(word.headword, word.partOfSpeech);
    if (!classes.has(word.partOfSpeech)) unsupported.push({ number: lesson.number, ...word });
  }
  for (const sense of lesson.newSenses || []) add(sense.headword, sense.partOfSpeech);
  for (const forms of Object.values(lesson.forms || {})) for (const form of forms) {
    const tokens = form.match(/[A-Za-z]+(?:'[A-Za-z]+)*'?/g) || [];
    for (const token of tokens) explicit.add(normalize(token));
  }
  for (const contraction of lesson.contractions || []) explicit.add(normalize(contraction.short));
  for (const form of allowedForms(lexicon, knowledge, explicit)) if (!earliest.has(form)) earliest.set(form, lesson.number);
}
const available = allowedForms(lexicon, knowledge, explicit);
const reserveOverlaps = bank.words.filter(w => available.has(normalize(w.headword)))
  .map(w => ({ ...w, firstAvailableSpelling: earliest.get(normalize(w.headword)) }));
const sourceHashes = {};
for (const name of ['course.json', 'word-bank.json', 'course.html']) {
  sourceHashes[name] = createHash('sha256').update(await readFile(resolve(draft, name))).digest('hex');
}
console.log(JSON.stringify({
  sourceHashes,
  original: { errors: original.errors, anchors: original.anchorCount, words: original.wordCount },
  diagnostic: { errors: diagnostic.errors, probes: diagnostic.anchorCount },
  earliestAvailableSpelling: Object.fromEntries([...earliest].sort(([a], [b]) => a.localeCompare(b))),
  reserveOverlaps,
  unsupportedPrimaryWordCategories: unsupported,
  irregularFormUnlocks: unlocks,
  limitation: 'Checks licensed spellings and the draft checker constraints, not arbitrary syntax, semantic functions, pronunciation or sufficient exercise variety.'
}, null, 2));
