import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const source = new URL('./plan.json', import.meta.url);
const output = new URL('./overview.md', import.meta.url);
const normalize = value => value.normalize('NFKC').replace(/[\u2018\u2019\u02bc]/g, "'").trim().replace(/\s+/g, ' ').toLowerCase();

export function validate(plan) {
  const errors = [];
  const words = new Map();
  const ids = new Set();
  const grammar = new Set();
  const morphology = new Set();
  if (!plan || !Array.isArray(plan.lessons) || !plan.lessons.length) return ['Expected a nonempty lessons array'];
  if (plan.targetLessonCount !== null) errors.push('This plan must not have a target lesson count');
  if (!Number.isInteger(plan.maxExplanationSeconds) || plan.maxExplanationSeconds < 1 || plan.maxExplanationSeconds > 120) errors.push('Explanation limit must be 1..120 seconds');
  if (!Number.isInteger(plan.targetNewWordsPerLesson) || plan.targetNewWordsPerLesson < 1) errors.push('Invalid vocabulary target');
  for (const [index, lesson] of plan.lessons.entries()) {
    const label = `Lesson ${index + 1}`;
    if (!lesson || typeof lesson !== 'object') { errors.push(`${label}: invalid object`); continue; }
    if (lesson.number !== index + 1) errors.push(`${label}: numbering mismatch`);
    if (typeof lesson.id !== 'string' || !lesson.id || ids.has(lesson.id)) errors.push(`${label}: missing or duplicate id`);
    if (!['new-pattern', 'practice'].includes(lesson.kind)) errors.push(`${label}: invalid kind`);
    for (const field of ['title', 'rule']) if (typeof lesson[field] !== 'string' || !lesson[field].trim()) errors.push(`${label}: missing ${field}`);
    const list = field => {
      if (!Array.isArray(lesson[field])) { errors.push(`${label}: ${field} must be an array`); return []; }
      return lesson[field];
    };
    for (const dep of list('dependsOn')) if (!ids.has(dep)) errors.push(`${label}: dependency ${dep} must come earlier`);
    for (const word of list('reviewWords')) if (typeof word !== 'string' || !words.has(normalize(word))) errors.push(`${label}: unknown review word ${word}`);
    for (const category of ['grammar', 'morphology']) {
      const introduced = category === 'grammar' ? grammar : morphology;
      const labels = list(category);
      if (category === 'grammar' && lesson.kind === 'new-pattern' && !labels.length) errors.push(`${label}: no new grammar focus`);
      for (const item of labels) {
        if (typeof item !== 'string' || !item || introduced.has(item)) errors.push(`${label}: invalid or repeated ${category} ${item}`);
        introduced.add(item);
      }
    }
    const newWords = list('words');
    if (!newWords.length) errors.push(`${label}: empty vocabulary`);
    if (newWords.length !== plan.targetNewWordsPerLesson && !lesson.wordCountReason?.trim()) errors.push(`${label}: unexplained word count ${newWords.length}`);
    for (const word of newWords) {
      if (!word || typeof word.headword !== 'string' || !word.headword.trim() || typeof word.partOfSpeech !== 'string' || !word.partOfSpeech.trim()) {
        errors.push(`${label}: invalid word`); continue;
      }
      const key = normalize(word.headword);
      if (words.has(key)) errors.push(`${label}: duplicate word ${word.headword}, first in ${words.get(key)}`);
      else words.set(key, index + 1);
    }
    if (lesson.timeWords !== undefined && !Array.isArray(lesson.timeWords)) errors.push(`${label}: timeWords must be an array`);
    else for (const word of lesson.timeWords || []) if (typeof word !== 'string' || !words.has(normalize(word))) errors.push(`${label}: unknown time word ${word}`);
    ids.add(lesson.id);
  }
  return errors;
}

function overview(plan) {
  const total = plan.lessons.reduce((sum, lesson) => sum + lesson.words.length, 0);
  const numberById = new Map(plan.lessons.map(lesson => [lesson.id, lesson.number]));
  const lines = [
    `# ${plan.title}`, '',
    `Новый независимый план. Сейчас уроков: ${plan.lessons.length}; новых учебных единиц: ${total}. Количество не является целью. Старый план и действующий курс не изменены.`, '',
    'Приоритет: частые, сочетаемые слова и продуктивные модели речи. Парето здесь принцип отбора, не доказанное покрытие 80% языка.', '',
    'Две минуты - максимум объяснения, а не заданная длительность. Упражнений пока нет; при их создании допустимы только уже открытые слова, значения, формы и конструкции.', '',
    'Формы и сокращения не заполняют норму десяти новых слов. Проверка уникальности сопоставляет записи словаря, а не выполняет полную лемматизацию.', '',
    'Источник: [plan.json](plan.json). Корпусная опора: [peppa-evidence.json](peppa-evidence.json), 199 текстов с рассказчиком и диалогами, не полный разбор грамматики.', '',
    'Проверка: `node content/concepts/english-core/check.mjs --self-test`. Пересоздать обзор после изменения JSON: та же команда с `--write`.', '',
  ];
  for (const lesson of plan.lessons) {
    lines.push(`## ${lesson.number}. ${lesson.title}`, '', lesson.rule, '',
      `**Новые слова:** ${lesson.words.map(word => word.headword).join(', ')}.`, '');
    if (lesson.kind === 'practice') lines.push('**Закрепление:** нового грамматического правила нет.', '');
    if (lesson.timeWords?.length) lines.push(`**Слова времени рядом:** ${lesson.timeWords.join(', ')}.`, '');
    if (lesson.reviewWords.length) lines.push(`**Повторяем:** ${lesson.reviewWords.join(', ')}.`, '');
    if (lesson.dependsOn.length) lines.push(`**Опора:** уроки ${lesson.dependsOn.map(id => numberById.get(id)).join(', ')}.`, '');
    if (lesson.notes) lines.push(`**Важно:** ${lesson.notes}`, '');
    if (lesson.wordCountReason) lines.push(`**Объём словаря:** ${lesson.wordCountReason}`, '');
  }
  lines.push('## За пределами стартового ядра', '');
  for (const item of plan.deferred) lines.push(`- **${item.topic}.** ${item.why}`);
  return lines.join('\n') + '\n';
}

async function main() {
  const args = process.argv.slice(2);
  for (const arg of args) if (!['--write', '--self-test', '--check-generated'].includes(arg)) throw new Error(`Unknown argument: ${arg}`);
  if (args.includes('--write') && args.includes('--check-generated')) throw new Error('Choose --write or --check-generated');
  const plan = JSON.parse(await readFile(source, 'utf8'));
  const errors = validate(plan);
  if (errors.length) throw new Error(errors.join('\n'));
  const evidence = JSON.parse(await readFile(new URL('./peppa-evidence.json', import.meta.url), 'utf8'));
  for (const lesson of plan.lessons) for (const key of lesson.corpusEvidence || []) assert.ok(evidence.patterns[key], `Unknown corpus pattern: ${key}`);
  if (args.includes('--self-test')) {
    const mutations = [
      p => { p.lessons[1].words[0].headword = ' i '; },
      p => { p.lessons[1].id = p.lessons[0].id; },
      p => { p.lessons[0].dependsOn = [p.lessons[1].id]; },
      p => { p.lessons[0].reviewWords = ['tomorrow']; },
      p => { p.lessons[0].timeWords = ['tomorrow']; },
      p => { p.lessons[0].number = 3; },
      p => { p.lessons[0].words.pop(); },
      p => { p.lessons[1].morphology.push(p.lessons[0].morphology[0]); },
    ];
    for (const mutate of mutations) { const bad = structuredClone(plan); mutate(bad); assert.ok(validate(bad).length, 'Mutation was not detected'); }
    console.log('8 negative tests passed.');
  }
  const rendered = overview(plan);
  if (args.includes('--write')) await writeFile(output, rendered, 'utf8');
  if (args.includes('--check-generated')) assert.equal(await readFile(output, 'utf8'), rendered, 'overview.md is stale');
  console.log(`OK: ${plan.lessons.length} lessons; ${plan.lessons.reduce((sum, lesson) => sum + lesson.words.length, 0)} unique entries; dependencies and time words valid.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error.message); process.exitCode = 1; });
