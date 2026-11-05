import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import matter from 'gray-matter';
import { collectLessonEntries, buildLessonKnowledge } from '../../../../src/lib/buildLessonKnowledgeMap.js';
import { loadLexemeData, buildLessonVocabulary } from '../../../../src/lib/buildLessonVocabularyMap.js';
import { getNewWordDeclarations } from '../../../../src/lib/newWordDeclaration.js';
import { tokenizeText, findUnknownWords } from '../../../../src/lib/checkLessonVocabulary.js';
import { analyse, registry } from '../engine.mjs';
import { buildReview } from './review.mjs';

const root = fileURLToPath(new URL('./', import.meta.url));
const project = fileURLToPath(new URL('../../../../', import.meta.url));
const planRoot = path.dirname(root.replace(/\/$/, ''));
const read = name => JSON.parse(fs.readFileSync(path.join(planRoot, name), 'utf8'));
const run = (file, args = []) => {
  const result = spawnSync(process.execPath, [path.join(project, file), ...args], { cwd: project, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${file} failed: ${result.status ?? result.signal}`);
};
const args = process.argv.slice(2);
assert.ok(args.every(a => a === '--build') && args.length <= 1, 'Only --build is supported');
if (args.includes('--build')) {
  run('src/lib/translit/lexemes.js', ['--folder', 'content/lexemes', '--inputFile', 'en-transl.md', '--outputFile', 'ru-transl.md', '--translCode', 'ru']);
}
run('scripts/check-course.mjs', ['--english-only', '--sources-only']);

const plan = read('plan.json');
const expected = plan.lessons.slice(0, 56);
const reference = analyse({ ...plan, lessons: expected }, registry(read('lexicon.json'), read('lexicon-extra.json')));
assert.deepEqual(reference.errors, [], 'Plan is not internally consistent');
const course = path.join(project, 'content/pages/1-course');
const lessons = collectLessonEntries(course);
assert.equal(lessons.length, expected.length, 'This draft must contain exactly the first fifty-six lessons');
const knowledge = buildLessonKnowledge(lessons);
const lexemes = loadLexemeData(path.join(project, 'content/lexemes'));
const tokens = values => [...new Set(values.flatMap(tokenizeText).map(s => s.toLowerCase()))].sort();
const review = [];

for (const [i, lesson] of lessons.entries()) {
  const source = fs.readFileSync(path.join(course, lesson.slug, 'en.md'), 'utf8');
  const { data, content } = matter(source);
  assert.equal(lesson.lesson, i + 1);
  assert.equal(data.planId, expected[i].id, `Lesson ${i + 1}: wrong planId`);
  const { declarations, errors } = getNewWordDeclarations(content, data.newWords);
  assert.deepEqual(errors, []);
  const introducedForms = new Set((expected[i].forms || []).map(([id,,surface]) => `${id.slice(0,id.indexOf(':'))}:${surface}`));
  const words = declarations.filter(d => d.partOfSpeech !== 'contraction')
    .map(d => `${d.partOfSpeech}:${d.headword}`)
    .filter(id => !introducedForms.has(id) || (expected[i].words || []).includes(id));
  const contractions = declarations.filter(d => d.partOfSpeech === 'contraction').map(d => d.line.split(',').map(s => s.trim()));
  assert.deepEqual(words, expected[i].words || [], `Lesson ${i + 1}: new words or their order differ from plan`);
  assert.deepEqual(contractions, expected[i].contractions || [], `Lesson ${i + 1}: contraction pairs differ from plan`);
  let inNew = false;
  const displayRows = content.split('\n').filter(line => {
    if (line.trim().startsWith('#')) { inNew = /\{new(?:\||})/.test(line); return false; }
    return inNew && line.trim();
  });
  const displayed = new Set(displayRows.flatMap(line => line.split(',').flatMap(s => [s.trim(), ...tokenizeText(s)])));
  for (const [,,form] of expected[i].forms || []) assert.ok(displayed.has(form), `Missing displayed form ${form}`);
  for (const [,form] of expected[i].derived || []) assert.ok(displayed.has(form), `Missing displayed derived form ${form}`);
  for (const [id] of expected[i].senses || []) {
    const [partOfSpeech, headword] = id.split(':');
    assert.ok((data.newSenses || []).some(s => s.headword === headword && s.partOfSpeech === partOfSpeech), `Missing new sense ${id}`);
  }
  if (expected[i].id === 'comparison-exceptions') for (const headword of ['more', 'most']) {
    assert.ok((data.newSenses || []).some(s => s.headword === headword && s.partOfSpeech === 'quantifier'), `Missing quantitative role ${headword}`);
  }
  assert.ok(typeof data.description === 'string' && data.description.trim(), 'Description must describe the lesson');

  const vocabulary = buildLessonVocabulary(knowledge[i], lexemes);
  // Compare dated verb slots, not just spelling: had/read/made can occupy different roles.
  const datedSlots = (part, slot) => part === 'verb' ? ['past', 'participle.past'].includes(slot) : part === 'verbBe' && slot === 'participle.past';
  const actualSlots = Object.entries(vocabulary.byPartOfSpeech).flatMap(([part, group]) =>
    group.entries.flatMap(entry => entry.forms.filter(form => datedSlots(part, form.formId)).flatMap(form =>
      form.variants.map(surface => `${part}:${entry.source[0].replace(/^!/, '')}|${form.formId}|${surface.toLowerCase()}`))));
  const expectedSlots = reference.lessons[i].vocabulary.cumulative.filter(form => datedSlots(form.lexeme.split(':')[0], form.slot))
    .map(form => `${form.lexeme}|${form.slot}|${form.surface.toLowerCase()}`);
  assert.deepEqual([...new Set(actualSlots)].sort(), [...new Set(expectedSlots)].sort(), `Lesson ${i + 1}: past/participle roles differ from plan`);
  if (expected[i].id === 'ordinals') {
    const numeral = lexemes.find(lexeme => lexeme.partOfSpeech === 'numeral');
    const ordinalIndex = numeral.formIds.indexOf('ordinal');
    for (const id of expected[i].words.filter(id => id.startsWith('numeral:'))) {
      const surface = id.split(':')[1];
      const rows = numeral.entries.filter(entry => entry.columns.some(cell => cell.replace(/^!/, '').trim() === surface));
      assert.equal(rows.length, 1, `Ordinal ${surface} must not duplicate an existing lexeme`);
      assert.ok(rows[0].lesson < i + 1 && rows[0].columns[ordinalIndex].replace(/^!/, '').trim() === surface, `Ordinal ${surface} must open its existing ordinal slot`);
    }
  }
  if (expected[i].id === 'relative') {
    const pronoun = lexemes.find(lexeme => lexeme.partOfSpeech === 'pronoun');
    const relativeIndex = pronoun.formIds.indexOf('relative');
    const rows = pronoun.entries.filter(entry => entry.columns.some(cell => cell.trim() === 'that'));
    assert.equal(rows.length, 1, 'Relative that must have exactly one pronoun entry');
    assert.ok(relativeIndex >= 0 && rows[0].lesson === i + 1 && rows[0].columns.every((cell, index) => cell.trim() === (index === relativeIndex ? 'that' : '')), 'Relative that must use only its dedicated form');
  }
  // Personal possessives/reflexives stay in the original pronoun rows.
  const personalSlots = new Set(['possessivePronoun', 'reflexive']);
  const actualPersonal = (vocabulary.byPartOfSpeech.pronoun?.entries || []).flatMap(entry => entry.forms.filter(form => personalSlots.has(form.formId)).flatMap(form => form.variants.map(surface => `pronoun:${entry.source[0]}|${form.formId}|${surface}`)));
  const expectedPersonal = reference.lessons[i].vocabulary.cumulative.filter(form => form.lexeme.startsWith('pronoun:') && personalSlots.has(form.slot)).map(form => `${form.lexeme}|${form.slot}|${form.surface}`);
  assert.deepEqual([...new Set(actualPersonal)].sort(), [...new Set(expectedPersonal)].sort(), `Lesson ${i + 1}: personal pronoun slots differ from plan`);
  if (expected[i].id === 'one-substitute') {
    const pronoun = lexemes.find(lexeme => lexeme.partOfSpeech === 'pronoun');
    const substituteIndex = pronoun.formIds.indexOf('substitute');
    const rows = pronoun.entries.filter(entry => entry.columns.some(cell => cell.trim() === 'one'));
    assert.equal(rows.length, 1, 'Substitute one must have exactly one pronoun entry');
    assert.ok(substituteIndex >= 0 && rows[0].lesson === i + 1 && rows[0].columns.every((cell, index) => cell.trim() === (index === substituteIndex ? 'one' : '')), 'Substitute one must use only its dedicated form');
    const numeral = lexemes.find(lexeme => lexeme.partOfSpeech === 'numeral');
    const onesIndex = numeral.formIds.indexOf('substitute');
    const originals = numeral.entries.filter(entry => entry.columns[0].trim() === 'one');
    assert.equal(originals.length, 1, 'Numeral one must not be duplicated');
    assert.ok(originals[0].lesson < i + 1 && originals[0].columns[onesIndex].trim() === 'ones', 'Ones must open a form of the original numeral');
  }
  const singleForms = forms => forms.filter(form => tokenizeText(form).length === 1);
  assert.deepEqual(tokens(singleForms(vocabulary.knownForms)), tokens(singleForms(reference.lessons[i].vocabulary.cumulative.map(f => f.surface))), `Lesson ${i + 1}: available vocabulary differs from plan`);
  const title = content.split('\n').find(line => /^# /.test(line))?.replace(/^# /, '') || '';
  assert.deepEqual(findUnknownWords(title, vocabulary.knownForms), [], 'Unknown words in lesson title');
  assert.ok(findUnknownWords('She has taken it.', vocabulary.knownForms).length > 0, 'Future-word guard is not active');
  const count = content.split('\n').filter(line => line.trim() && !line.trim().startsWith('#')).length;
  review.push({ number: i + 1, title, rows: count, content, file: path.relative(root, path.join(course, lesson.slug, 'en.md')) });
  console.log(`Plan match ${i + 1}: ${words.length} words, ${contractions.length} contractions, ${count} numbered rows.`);
}

if (args.includes('--build')) {
  fs.writeFileSync(path.join(root, 'review.html'), buildReview(review));
  run('src/lib/buildLessonKnowledgeMap.js');
  run('src/lib/buildLessonVocabularyMap.js');
}
assert.equal(fs.readFileSync(path.join(root, 'review.html'), 'utf8'), buildReview(review), 'Review HTML is stale; run check.mjs --build');
run('scripts/check-course.mjs', ['--english-only']);
run('src/lib/checkLessonVocabulary.js');
for (const lesson of lessons) run('src/lib/countLines.js', ['--folder', path.join(course, lesson.slug), '--body-only']);
