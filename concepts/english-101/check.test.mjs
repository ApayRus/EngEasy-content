import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { generatedFiles, normalizeWord, validatePlan } from './check.mjs';

const checker = fileURLToPath(new URL('./check.mjs', import.meta.url));
const plan = JSON.parse(await readFile(new URL('./plan.json', import.meta.url), 'utf8'));

function fixture() {
  return {
    schemaVersion: 1, title: 'Test plan', expectedLessons: 2,
    targetWordsPerLesson: 2, maxExplanationSeconds: 120,
    lessons: [
      {
        number: 1, id: 'first', title: 'First', description: 'First rule',
        knowledge: { added: { grammar: ['be.statement'], morphology: ['noun.singular'] }, requires: { grammar: [], morphology: [] } },
        words: [{ headword: 'book', partOfSpeech: 'noun' }, { headword: 'colour', partOfSpeech: 'noun', variants: ['color'] }],
        reviewWords: [],
      },
      {
        number: 2, id: 'second', title: 'Second', description: 'Second rule',
        knowledge: { added: { grammar: ['be.question'], morphology: ['noun.plural'] }, requires: { grammar: ['be.statement'], morphology: ['noun.singular'] } },
        words: [{ headword: 'bag', partOfSpeech: 'noun' }, { headword: "isn't", partOfSpeech: 'contraction' }],
        reviewWords: ['book'],
      },
    ],
  };
}

test('the real plan has 101 lessons and 1010 unique teaching entries', () => {
  const result = validatePlan(plan);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
  assert.equal(result.summary.lessons, 101);
  assert.equal(result.summary.words, 1010);
  assert.equal(result.summary.uniqueHeadwords, 1010);
});

test('normalizes case, Unicode apostrophes and whitespace, not away apostrophes', () => {
  assert.equal(normalizeWord('  A   LOT\nOF '), 'a lot of');
  assert.equal(normalizeWord('I\u2019M'), "i'm");
  assert.notEqual(normalizeWord('its'), normalizeWord("it's"));
});

test('detects repeated words between and within lessons', () => {
  for (const [lesson, replacement] of [[1, 'BOOK'], [0, ' book ']]) {
    const data = fixture();
    data.lessons[lesson].words[1].headword = replacement;
    assert.match(validatePlan(data).errors.join('\n'), /duplicate word\/variant/);
  }
});

test('an explicitly registered spelling variant cannot become a new word', () => {
  const data = fixture();
  data.lessons[1].words[0].headword = 'Color';
  assert.match(validatePlan(data).errors.join('\n'), /duplicate word\/variant Color/);
});

test('a duplicate is caught even when the later variant points at an earlier headword', () => {
  const data = fixture();
  data.lessons[1].words[0].variants = ['book'];
  assert.match(validatePlan(data).errors.join('\n'), /duplicate word\/variant book/);
});

test('future and unknown knowledge cannot satisfy a dependency', () => {
  for (const category of ['grammar', 'morphology']) {
    const data = fixture();
    data.lessons[0].knowledge.requires[category] = data.lessons[1].knowledge.added[category];
    assert.match(validatePlan(data).errors.join('\n'), /not known before this lesson/);
    data.lessons[0].knowledge.requires[category] = ['missing.label'];
    assert.match(validatePlan(data).errors.join('\n'), /missing.label/);
  }
});

test('knowledge cannot be introduced for a second time', () => {
  const data = fixture();
  data.lessons[1].knowledge.added.morphology = ['noun.singular'];
  assert.match(validatePlan(data).errors.join('\n'), /already introduced in lesson 1/);
});

test('review words must be from earlier lessons, not even the current lesson', () => {
  const data = fixture();
  data.lessons[0].reviewWords = ['book'];
  assert.match(validatePlan(data).errors.join('\n'), /review word book is not known/);
  data.lessons[0].reviewWords = ['bag'];
  assert.match(validatePlan(data).errors.join('\n'), /review word bag is not known/);
});

test('normalizes review words and accepts known spelling variants', () => {
  const data = fixture();
  data.lessons[1].reviewWords = ['BOOK', 'color'];
  assert.deepEqual(validatePlan(data).errors, []);
});

test('detects duplicate IDs, gaps and incorrect lesson totals', () => {
  const data = fixture();
  data.lessons[1].id = 'first';
  data.lessons[1].number = 3;
  data.expectedLessons = 3;
  const errors = validatePlan(data).errors.join('\n');
  assert.match(errors, /duplicate id/);
  assert.match(errors, /number must equal/);
  assert.match(errors, /Expected 3 lessons/);
});

test('word-count exceptions need a reason and remain visible as a warning', () => {
  const data = fixture();
  data.lessons[1].words.pop();
  assert.match(validatePlan(data).errors.join('\n'), /provide wordCountReason/);
  data.lessons[1].wordCountReason = 'A smaller coherent group';
  const result = validatePlan(data);
  assert.deepEqual(result.errors, []);
  assert.equal(result.warnings.length, 1);
});

test('does not crash on malformed structures', () => {
  for (const data of [null, [], {}, { ...fixture(), lessons: [null, { knowledge: null, words: [null], reviewWords: [null] }] }]) {
    assert.ok(validatePlan(data).errors.length > 0);
  }
  const data = fixture();
  data.lessons[0].words[0].variants = null;
  data.lessons[0].knowledge.added.grammar = 'not an array';
  assert.ok(validatePlan(data).errors.length > 0);
});

test('120 seconds is an upper bound, shorter is allowed', () => {
  const data = fixture();
  data.maxExplanationSeconds = 121;
  assert.match(validatePlan(data).errors.join('\n'), /maximum is 120/);
  data.maxExplanationSeconds = 30;
  assert.deepEqual(validatePlan(data).errors, []);
});

test('cumulative knowledge and dependencies are deterministic and do not mutate the plan', () => {
  const data = fixture();
  const before = JSON.stringify(data);
  const result = validatePlan(data);
  assert.deepEqual(result.lessons[1].knowledge.cumulative.grammar, ['be.statement', 'be.question']);
  assert.deepEqual(result.lessons[1].dependsOnLessons, [1]);
  assert.equal(result.lessons[1].words.cumulativeCount, 4);
  assert.equal(JSON.stringify(data), before);
  assert.deepEqual(generatedFiles(data, result), generatedFiles(data, validatePlan(data)));
  const renamed = generatedFiles(data, result, 'draft plan.json');
  assert.match(renamed['overview.md'], /draft%20plan.json/);
  assert.equal(JSON.parse(renamed['knowledge-map.json']).source, 'draft plan.json');
  data.lessons[1].words[0].headword = 'book';
  assert.throws(() => generatedFiles(data, validatePlan(data)), /invalid plan/);
});

test('CLI works outside the repo, generates only on request and rejects stale output', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'english-101-'));
  const run = args => spawnSync(process.execPath, [checker, ...args], { cwd: directory, encoding: 'utf8' });
  try {
    assert.equal(run([]).status, 0);
    await assert.rejects(readFile(join(directory, 'overview.md')));
    const filename = join(directory, 'plan.json');
    await writeFile(filename, JSON.stringify(fixture()));
    assert.equal(run(['--plan', filename, '--write']).status, 0);
    assert.equal(run(['--plan', filename, '--check-generated']).status, 0);
    await writeFile(join(directory, 'overview.md'), 'stale');
    const stale = run(['--plan', filename, '--check-generated']);
    assert.equal(stale.status, 1);
    assert.match(stale.stderr, /stale/);
    assert.equal(run(['--unknown']).status, 1);
    assert.equal(run(['--plan']).status, 1);
    const invalid = fixture();
    invalid.lessons[1].words[0].headword = 'book';
    await writeFile(filename, JSON.stringify(invalid));
    assert.equal(run(['--plan', filename, '--write']).status, 1);
    assert.equal(await readFile(join(directory, 'overview.md'), 'utf8'), 'stale');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
