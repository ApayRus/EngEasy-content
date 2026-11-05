import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { allowedForms, derivedNumerals, derivedWords, irregularVerbs, normalize } from './morphology.mjs';
import { vocabularyLoad, vocabularyLoadPolicy } from '../../../src/lib/vocabularyLoad.js';

const folder = dirname(fileURLToPath(import.meta.url));
const tokens = text => text.replace(/[\u2018\u2019\u02bc]/g, "'").match(/[A-Za-z]+(?:'[A-Za-z]+)*'?/g) || [];
const units = text => (text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}]+)*/gu) || []).length;
const beContractions = new Set(["I'm", "you're", "he's", "she's", "it's", "we're", "they're", "isn't", "aren't"].map(normalize));
const json = async path => JSON.parse(await readFile(resolve(folder, path), 'utf8'));
const numericLessonIds = ['cardinal-teens', 'cardinal-compounds'];
const tens = '(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)';
const cardinalCompound = new RegExp(`\\b${tens}-(?:one|two|three|four|five|six|seven|eight|nine)\\b`, 'i');
const ordinalCompound = new RegExp(`\\b${tens}-(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth)\\b`, 'i');
const lexemeCategories = new Set((await readdir(resolve(folder, '../../lexemes'), { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name));

export async function check(course) {
  const errors = [], stats = [];
  const owners = new Map(), derivedOwners = new Map(), lexicon = new Map(), ids = new Map();
  const knowledge = new Set(), explicit = new Set(), contractions = new Set(), senses = new Set();
  const inflections = new Set(), expressions = new Set();
  const options = { explicitIrregular: course?.vocabularyPolicy?.explicitIrregularForms === true };
  const available = () => allowedForms(lexicon, knowledge, explicit, options);
  if (!course || !Array.isArray(course.lessons) || !course.lessons.length) return { errors: ['Missing lessons'], stats };
  if (course.version !== 3 || course.theoryPolicy?.mode !== 'summary') errors.push('Expected a version 3 plan with short summaries');
  if (course.vocabularyPolicy?.count !== 'memorised-bases-and-lexical-exceptions') errors.push('Expected bases-and-exceptions counting policy');
  for (const [key, value] of Object.entries(vocabularyLoadPolicy)) {
    if (course.vocabularyPolicy?.load?.[key] !== value) errors.push(`Expected weighted vocabulary policy: ${key} = ${value}`);
  }
  if (!options.explicitIrregular) errors.push('Explicit irregular introductions are required');
  if (course.targetLessonCount !== null) errors.push('Lesson count must not be a target');
  if (course.maxTheorySeconds !== 120) errors.push('Expected a 120-second upper guideline');
  if (!Number.isInteger(course.targetNewWordsPerLesson) || course.targetNewWordsPerLesson < 1) errors.push('Invalid vocabulary target');
  const addClass = (word, part) => {
    const key = normalize(word);
    if (!lexicon.has(key)) lexicon.set(key, new Set());
    lexicon.get(key).add(part);
  };
  const knownTokens = text => {
    const allowed = available();
    return [...new Set(tokens(text).map(normalize))].filter(word => !allowed.has(word));
  };
  for (const [index, lesson] of course.lessons.entries()) {
    const label = `Lesson ${index + 1} (${lesson?.id})`;
    if (!lesson || typeof lesson !== 'object') { errors.push(`${label}: invalid lesson`); continue; }
    if (lesson.number !== index + 1) errors.push(`${label}: incorrect numbering`);
    if (typeof lesson.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(lesson.id) || ids.has(lesson.id)) errors.push(`${label}: invalid or duplicate id`);
    if (lesson.kind !== 'new-material' || !['syntax', 'morphology'].includes(lesson.focus)) errors.push(`${label}: invalid kind or focus`);
    for (const field of ['title', 'summary']) if (typeof lesson[field] !== 'string' || !lesson[field].trim()) errors.push(`${label}: missing ${field}`);
    if (typeof lesson.summary === 'string' && (/\n\s*\n/.test(lesson.summary) || units(lesson.summary) > 180)) errors.push(`${label}: summary must be one short paragraph`);
    if (!Array.isArray(lesson.requires)) errors.push(`${label}: requires must be an array`);
    else {
      if (new Set(lesson.requires).size !== lesson.requires.length) errors.push(`${label}: repeated prerequisite`);
      for (const id of lesson.requires) if (!ids.has(id)) errors.push(`${label}: prerequisite ${id} is not known`);
    }
    const added = [];
    for (const category of ['grammar', 'morphology']) {
      const labels = lesson.knowledge?.[category];
      if (!Array.isArray(labels)) { errors.push(`${label}: missing ${category}`); continue; }
      for (const item of labels) {
        if (typeof item !== 'string' || !item || knowledge.has(item)) errors.push(`${label}: repeated or invalid knowledge ${item}`);
        knowledge.add(item); added.push(item);
      }
    }
    if (!added.length) errors.push(`${label}: no new focus`);
    const mapped = Array.isArray(lesson.sourceLessons) && lesson.sourceLessons.length > 0 && lesson.sourceLessons.every(n => Number.isInteger(n) && n >= 1 && n <= 60);
    const introduced = Array.isArray(lesson.sourceLessons) && lesson.sourceLessons.length === 0 && /^\d{4}-\d{2}-\d{2}$/.test(lesson.introducedInRevision || '') && lesson.introducedInRevision <= course.revision?.date;
    if (!mapped && !introduced) errors.push(`${label}: missing baseline mapping or dated introduction`);
    const words = Array.isArray(lesson.words) ? lesson.words : [];
    if (!words.length) errors.push(`${label}: empty vocabulary`);
    const newContractions = Array.isArray(lesson.contractions) ? lesson.contractions.length : 0;
    const weightedLoad = vocabularyLoad(words.length, newContractions);
    if (weightedLoad > vocabularyLoadPolicy.maximum) errors.push(`${label}: vocabulary load ${weightedLoad} exceeds ${vocabularyLoadPolicy.maximum}`);
    if (weightedLoad !== course.targetNewWordsPerLesson && !lesson.wordCountReason?.trim()) errors.push(`${label}: unexplained vocabulary size / weighted load ${weightedLoad}`);
    if (numericLessonIds.includes(lesson.id)) {
      if (words.length !== course.targetNewWordsPerLesson) errors.push(`${label}: numeric additions need exactly ten new words`);
      if (/\band\b/i.test([lesson.summary, ...(lesson.anchors || [])].join(' '))) errors.push(`${label}: numeric lessons omit and`);
    }
    const previouslyAvailable = available();
    for (const word of words) {
      if (!word || typeof word.headword !== 'string' || !word.headword.trim() || typeof word.partOfSpeech !== 'string' || !word.partOfSpeech.trim()) { errors.push(`${label}: invalid word`); continue; }
      const key = normalize(word.headword);
      if (!lexemeCategories.has(word.partOfSpeech)) errors.push(`${label}: unknown lexeme category ${word.partOfSpeech}`);
      if (owners.has(key)) errors.push(`${label}: duplicate ${word.headword}, first in ${owners.get(key)}`);
      if (derivedOwners.has(key)) errors.push(`${label}: derived word ${word.headword} cannot be counted as new`);
      if (!owners.has(key) && previouslyAvailable.has(key)) errors.push(`${label}: already available form ${word.headword} cannot be counted as new`);
      if (key.includes("'") && key !== "o'clock") errors.push(`${label}: contractions belong in contractions, not words`);
      owners.set(key, lesson.number); addClass(key, word.partOfSpeech);
    }
    const newlyDerived = [];
    const generated = derivedWords(lexicon, knowledge);
    for (const word of words) if (generated.has(normalize(word.headword))) errors.push(`${label}: derived word ${word.headword} cannot be counted as new`);
    for (const [key, word] of generated) {
      if (!owners.has(key) && !derivedOwners.has(key)) {
        newlyDerived.push(word); derivedOwners.set(key, lesson.number);
      }
    }
    for (const sense of lesson.newSenses || []) {
      if (!sense || typeof sense.headword !== 'string' || !available().has(normalize(sense.headword))) { errors.push(`${label}: new sense must refer to a known spelling`); continue; }
      if (!sense.meaning?.trim() || !sense.partOfSpeech?.trim()) errors.push(`${label}: missing meaning or class for reused spelling`);
      if (!lexemeCategories.has(sense.lexemeCategory || sense.partOfSpeech)) errors.push(`${label}: unknown sense storage category ${sense.partOfSpeech}`);
      const key = `${normalize(sense.headword)}|${sense.partOfSpeech}|${sense.meaning}`;
      if (senses.has(key)) errors.push(`${label}: repeated new sense ${sense.headword}`);
      senses.add(key); addClass(sense.headword, sense.partOfSpeech);
    }
    for (const expression of lesson.expressions || []) {
      const key = normalize(expression.headword || '');
      if (!key.includes(' ') || !expression.meaning?.trim() || !Array.isArray(expression.forms)) { errors.push(`${label}: invalid fixed expression`); continue; }
      if (expressions.has(key) || owners.has(key)) errors.push(`${label}: repeated or counted fixed expression ${key}`);
      expressions.add(key); addClass(key, 'construction');
      for (const form of expression.forms) for (const token of tokens(form)) explicit.add(normalize(token));
    }
    const freshInflections = [];
    for (const [base, forms] of Object.entries(lesson.irregularForms || {})) {
      if (!lexicon.has(normalize(base)) || !irregularVerbs[base]) { errors.push(`${label}: unknown irregular base ${base}`); continue; }
      for (const [kind, form] of Object.entries(forms)) {
        const position = kind === 'past' ? 0 : kind === 'participle' ? 1 : -1;
        if (position < 0 || form !== irregularVerbs[base][position]) { errors.push(`${label}: invalid irregular form ${base}.${kind}`); continue; }
        if ((kind === 'past' && !knowledge.has(base === 'be' ? 'be.past' : 'verb.past.irregular.statement')) || (kind === 'participle' && !knowledge.has('verb.participle.past'))) errors.push(`${label}: premature irregular form ${base}.${kind}`);
        const key = `${base}|${kind}`;
        if (inflections.has(key)) errors.push(`${label}: repeated irregular form ${base}.${kind}`);
        inflections.add(key);
        const novel = tokens(form).filter(t => !available().has(normalize(t)));
        freshInflections.push({ base, kind, form, newSpellings: novel });
        for (const token of tokens(form)) explicit.add(normalize(token));
      }
    }
    for (const [base, forms] of Object.entries(lesson.forms || {})) {
      if (!lexicon.has(normalize(base))) errors.push(`${label}: unknown base ${base}`);
      if (!Array.isArray(forms)) { errors.push(`${label}: invalid forms`); continue; }
      for (const form of forms) {
        if (typeof form !== 'string' || !form.trim()) { errors.push(`${label}: empty form`); continue; }
        if (form.includes("'")) errors.push(`${label}: ${form} must be an explicit contraction, not an inflection`);
        for (const word of tokens(form)) explicit.add(normalize(word));
      }
    }
    if (!Array.isArray(lesson.contractions)) errors.push(`${label}: contractions must be an array`);
    for (const item of lesson.contractions || []) {
      if (!item || typeof item.short !== 'string' || !item.short.includes("'") || !item.full?.trim() || item.partOfSpeech !== 'contraction') { errors.push(`${label}: invalid contraction`); continue; }
      const key = `${normalize(item.short)}|${normalize(item.full)}`;
      if (contractions.has(key)) errors.push(`${label}: repeated contraction ${item.short} = ${item.full}`);
      if (beContractions.has(normalize(item.short)) && !knowledge.has('be.present.contraction')) errors.push(`${label}: premature be contraction ${item.short}`);
      for (const word of knownTokens(item.full)) errors.push(`${label}: contraction expansion uses unknown word/form ${word}`);
      contractions.add(key); explicit.add(normalize(item.short));
    }
    if (!knowledge.has('be.present.contraction') && tokens(`${lesson.title}\n${lesson.summary}`).some(word => beContractions.has(normalize(word)))) errors.push(`${label}: premature be contraction in title or summary`);
    if (!Array.isArray(lesson.anchors) || lesson.anchors.length < 2) errors.push(`${label}: at least two diagnostic anchors are required`);
    for (const anchor of lesson.anchors || []) {
      if (typeof anchor !== 'string' || !anchor.trim() || /[А-Яа-яЁё]/u.test(anchor)) { errors.push(`${label}: anchor must be English text`); continue; }
      for (const word of knownTokens(anchor)) errors.push(`${label}: anchor uses unknown word/form ${word}`);
      // Check only the numeral patterns explicitly taught by this draft, not arbitrary syntax.
      if (cardinalCompound.test(anchor) && !knowledge.has('numeral.compound.tens')) errors.push(`${label}: tens compound is not introduced`);
      if (/\b(?:hundred|thousand|million|billion)\b/i.test(anchor) && !knowledge.has('numeral.compound.scales')) errors.push(`${label}: large-number construction is not introduced`);
      if (ordinalCompound.test(anchor) && !knowledge.has('numeral.ordinal.compound')) errors.push(`${label}: ordinal compound is not introduced`);
    }
    stats.push({ number: lesson.number, id: lesson.id, newWords: words.length, vocabularyLoad: weightedLoad, derivedWords: newlyDerived, irregularForms: freshInflections, newIrregularSpellings: new Set(freshInflections.flatMap(f => f.newSpellings)).size, newUses: lesson.newSenses?.length || 0, newContractions, cumulativeWords: owners.size, cumulativeDerivedWords: derivedOwners.size, cumulativeKnowledge: knowledge.size, availableForms: available().size, anchors: lesson.anchors?.length || 0, summaryWords: units(lesson.summary || '') });
    ids.set(lesson.id, lesson.number);
  }
  const adjacent = [['cardinal-numbers', ...numericLessonIds], ['plural-regular', 'plural-irregular'], ['comparison-regular', 'comparison-irregular'], ['past-regular', 'past-irregular'], ['have-statements', 'have-got'], ['to-infinitive', 'ing-activities'], ['can', 'will', 'modal-family', 'have-to'], ['past-participle', 'perfect', 'duration']];
  for (const group of adjacent) for (let i = 1; i < group.length; i++) if (!ids.has(group[i - 1]) || ids.get(group[i]) !== ids.get(group[i - 1]) + 1) errors.push(`${group.join('/')}: related lessons must be adjacent`);
  for (const id of ['passive', 'double-object', 'object-infinitive', 'polite-requests', 'of-and-details', 'tags-and-agreement', 'perfect-continuous']) if (ids.has(id)) errors.push(`${id}: obsolete standalone introduction`);
  if (!course.lessons.find(l => l.id === 'will')?.contractions?.some(c => c.short === "won't" && c.full === 'will not')) errors.push("will: won't must be explicitly introduced as will not");
  if (!course.lessons.find(l => l.id === 'adverb-manner')?.newSenses?.some(s => s.headword === 'hard' && s.partOfSpeech === 'adverb')) errors.push('adverb-manner: hard as an adverb must be explicit');
  return { errors, stats, wordCount: owners.size, derivedWordCount: derivedOwners.size, contractionCount: contractions.size, newUseCount: senses.size, anchorCount: stats.reduce((sum, s) => sum + s.anchors, 0) };
}

function vocabularyInventory(course) {
  const lexicon = new Map();
  for (const word of course.lessons.flatMap(l => l.words)) {
    const key = normalize(word.headword);
    if (!lexicon.has(key)) lexicon.set(key, new Set());
    lexicon.get(key).add(word.partOfSpeech);
  }
  const knowledge = new Set(course.lessons.flatMap(l => [...l.knowledge.grammar, ...l.knowledge.morphology]));
  for (const sense of course.lessons.flatMap(l => l.newSenses || [])) {
    const key = normalize(sense.headword);
    if (!lexicon.has(key)) lexicon.set(key, new Set());
    lexicon.get(key).add(sense.partOfSpeech);
  }
  const derived = derivedWords(lexicon, knowledge);
  const expressions = course.lessons.flatMap(l => (l.expressions || []).map(e => normalize(e.headword)));
  return { taught: new Set([...lexicon.keys(), ...derived.keys(), ...expressions]), derived };
}

export function checkReserve(course, bank, baseline, originalBank) {
  const { taught } = vocabularyInventory(course);
  const reserve = new Set(), errors = [];
  for (const word of bank.words) {
    const key = normalize(word.headword);
    if (taught.has(key) || reserve.has(key)) errors.push(`Assigned or repeated reserve word: ${key}`);
    reserve.add(key);
  }
  for (const word of [...baseline.lessons.flatMap(l => l.words), ...originalBank.words]) {
    const key = normalize(word.headword);
    if (!taught.has(key) && !reserve.has(key)) errors.push(`Lost baseline word: ${key}`);
  }
  return errors;
}

function vocabulary(course, result) {
  const lines = ['# Темы и слова по урокам', '', 'Источник — course.json. Обычное новое слово весит 1, новое сокращение — 0,5. Ориентир урока — 10 условных единиц, для связанных наборов допустимо до 12 с пояснением. Предсказуемые производные не входят в этот счётчик; новые значения и неправильные формы по-прежнему видны отдельно. Краткий абзац — идея правила, не развёрнутая теория.', ''];
  for (const l of course.lessons) {
    lines.push(`## ${l.number}. ${l.title}`, '', `Тип: ${l.focus === 'morphology' ? 'морфологический алгоритм' : 'алгоритм конструкции'}.`, '', l.summary, '', `Слова: **${l.words.map(w => w.headword).join(', ')}**.`, '');
    lines.push(`Расчёт: ${l.words.length} × 1 + ${l.contractions.length} × 0,5 = **${result.stats[l.number - 1].vocabularyLoad.toLocaleString('ru-RU')}** условных единиц.`, '');
    const derived = result.stats[l.number - 1].derivedWords;
    if (derived.length) lines.push('По правилу, не новые слова: '+derived.map(w => `**${w.headword}** (${w.base})`).join(', ')+'.', '');
    if (l.contractions.length) lines.push('Новые сокращения: '+l.contractions.map(c => `**${c.short}** = ${c.full}`).join('; ')+'.', '');
    if (l.newSenses?.length) lines.push('Новые функции знакомых написаний: '+l.newSenses.map(s => `**${s.headword}** (${s.partOfSpeech}) — ${s.meaning}`).join('; ')+'.', '');
    if (Object.keys(l.forms).length) lines.push('Явно открытые формы: '+Object.values(l.forms).flat().join(', ')+'.', '');
    if (l.expressions?.length) lines.push('Конструкции, не новые основы: '+l.expressions.map(e => `**${e.headword}** — ${e.meaning}`).join('; ')+'.', '');
    if (result.stats[l.number - 1].irregularForms.length) lines.push('Неправильные формы: '+result.stats[l.number - 1].irregularForms.map(f => `${f.base} → ${f.form} (${f.kind === 'past' ? 'прошедшая' : 'третья'})`).join('; ')+'.', '', `Дополнительные новые написания: ${result.stats[l.number - 1].newIrregularSpellings}. Совпавшие написания могут иметь новую функцию или произношение.`, '');
    if (l.formNotes) lines.push(l.formNotes, '');
    lines.push('Опорные фразы: '+l.anchors.map(t => `*${t}*`).join(' '), '');
    if (l.wordCountReason) lines.push(l.wordCountReason, '');
  }
  return lines.join('\n');
}

function reviewMap(course) {
  const n = new Map(course.lessons.map(l => [l.id, l.number]));
  const lines = ['# Опоры и встроенное повторение', '', 'Связанные правила не разрываются уроками ради повторения. Опоры — минимальные предпосылки, а не полный список повторяемого материала. Словарь накапливается сквозным образом; резерв не разрешён в примерах.', '', '| Урок | Необходимые опоры | Новые знания |', '| --- | --- | --- |'];
  for (const l of course.lessons) lines.push(`| ${l.number}. ${l.title} | ${l.requires.map(id => n.get(id)).join(', ') || '-'} | ${[...l.knowledge.grammar, ...l.knowledge.morphology].map(k => '`'+k+'`').join(', ')} |`);
  return lines.join('\n')+'\n';
}

function changes(course, baseline, previous) {
  const lines = [`# Изменения курса: ${course.revision.date}`, '', 'Архив исходного плана: archive/2026-10-29/. Основное содержание — vocabulary.md или course.html.', '', '## Последнее дополнение', '', ...course.revision.decisions.map(text => '- '+text), '', '## Переносы слов', '', 'Сравнение с редакцией из '+course.revision.previousBaseline+'. Простая смена номера не считается переносом слова в другую тему.', '', '| Слово | Прежнее первое введение | Новое первое введение |', '| --- | --- | --- |'];
  const previousWords = new Map(previous.lessons.flatMap(l => l.words.map(w => [normalize(w.headword), l])));
  for (const l of course.lessons) for (const w of l.words) {
    const from = previousWords.get(normalize(w.headword));
    if (from && from.id !== l.id) lines.push(`| ${w.headword} | ${from.number}. ${from.title} | ${l.number}. ${l.title} |`);
  }
  const newlyAssigned = course.lessons.flatMap(l => l.words).filter(w => !previousWords.has(normalize(w.headword)));
  const derived = vocabularyInventory(course).derived;
  lines.push('', 'Образуются по правилу и не считаются новыми словами: '+[...derived.keys()].join(', ')+'.');
  lines.push('', 'Впервые назначены в план: '+newlyAssigned.map(w => w.headword).join(', ')+'.', '', '## Сохранённые решения', '', '- Have и have got идут двумя соседними шагами; схемы вопросов различаются.', '- В повелительном наклонении: Give me the book / Give the book to me / Give it to me.', '- Want him to go включено в модель с to; рядом модель с -ing.', '- Can / could, will / would, остальные модальные и have to образуют четыре соседних урока.', '- Третья форма применяется сразу в пассиве настоящего и прошлого, затем идут Present Perfect и for / since.', '- Отрицательные вопросы, хвостики и краткое согласие ограничены первыми образцами с be / do.', '- В наречиях представлены разные модели и исключения; hard как наречие и отдельное hardly введены явно.', '- Present Perfect Continuous отложен. Полные прежние теории оставлены неизменными; модалка показывает краткую аннотацию.', '', '## Соответствие исходным 60 урокам', '', '| Прежний урок | Новый урок / решение |', '| --- | --- |');
  for (const old of baseline.lessons) {
    const targets = course.lessons.filter(l => l.sourceLessons.includes(old.number));
    lines.push(`| ${old.number}. ${old.title} | ${targets.length ? targets.map(l => `${l.number}. ${l.title}`).join('; ') : 'Следующая ступень; слова перераспределены или сохранены в резерве'} |`);
  }
  lines.push('', 'Новые уроки без аналога в исходном плане: '+course.lessons.filter(l => l.sourceLessons.length === 0).map(l => `${l.number}. ${l.title}`).join('; ')+'.');
  lines.push('', '## Пределы проверки', '', 'Проверены уникальность назначений, отсутствие потерь старого словаря, порядок опор, открытие форм, явные сокращения и словарь опорных фраз. Это не доказательство естественности всех будущих упражнений или полноты покрытия языка. Полные прежние теории не менялись; английские уроки 1–10 синхронизированы с текущим планом.', '');
  return lines.join('\n');
}

async function selfTest(course, bank, baseline, originalBank) {
  const tests = [
    ['duplicate word', p => { p.lessons[1].words[0].headword = ' I '; }, 'duplicate'],
    ['future prerequisite', p => { p.lessons[0].requires = [p.lessons[1].id]; }, 'prerequisite'],
    ['wrong number', p => { p.lessons[1].number = 100; }, 'numbering'],
    ['duplicate id', p => { p.lessons[1].id = p.lessons[0].id; }, 'duplicate id'],
    ['repeated rule', p => { p.lessons[1].knowledge.grammar.push(p.lessons[0].knowledge.grammar[0]); }, 'repeated or invalid knowledge'],
    ['unknown base', p => { p.lessons[0].forms.invented = ['unexpected']; }, 'unknown base'],
    ['missing summary', p => { p.lessons[0].summary = ''; }, 'missing summary'],
    ['long summary', p => { p.lessons[0].summary = 'слово '.repeat(181); }, 'one short paragraph'],
    ['missing anchors', p => { p.lessons[0].anchors = []; }, 'anchors'],
    ['unknown sample word', p => { p.lessons[0].anchors.push('I am enormous.'); }, 'unknown word/form enormous'],
    ['wrong vocabulary count', p => { p.lessons[1].words.pop(); }, 'vocabulary size'],
    ['premature contraction', p => { p.lessons[0].contractions.push({ short: "I'm", full: 'I am', partOfSpeech: 'contraction' }); }, 'premature be contraction'],
    ['inflection hiding contraction', p => { p.lessons.find(l => l.id === 'will').forms.will = ["won't"]; }, 'explicit contraction, not an inflection'],
    ['unknown expansion', p => { p.lessons[2].contractions[0].full = 'I invent'; }, 'contraction expansion'],
    ['duplicate contraction', p => { p.lessons[2].contractions.push(p.lessons[2].contractions[0]); }, 'repeated contraction'],
    ['missing will not', p => { const l = p.lessons.find(l => l.id === 'will'); l.contractions = l.contractions.filter(c => c.short !== "won't"); }, "won't must be explicitly"],
    ['unknown new sense', p => { p.lessons[0].newSenses = [{ headword: 'invented', partOfSpeech: 'verb', meaning: 'новое' }]; }, 'known spelling'],
    ['hard adverb not implicit', p => { p.lessons.find(l => l.id === 'adverb-manner').newSenses = []; }, 'hard as an adverb'],
    ['unopened ing', p => { const l = p.lessons.find(l => l.id === 'continuous-present'); l.knowledge.morphology = []; }, 'unknown word/form cooking'],
    ['split models', p => { const i = p.lessons.findIndex(l => l.id === 'comparison-irregular'); [p.lessons[i], p.lessons[i + 1]] = [p.lessons[i + 1], p.lessons[i]]; p.lessons.forEach((l, i) => { l.number = i + 1; }); }, 'must be adjacent'],
    ['scheduled review', p => { p.lessons[0].kind = 'review'; }, 'invalid kind'],
    ['missing baseline mapping', p => { p.lessons[0].sourceLessons = []; }, 'baseline mapping'],
    ['dated new lesson', p => { delete p.lessons.find(l => l.id === 'cardinal-teens').introducedInRevision; }, 'baseline mapping'],
    ['future number spelling', p => { p.lessons.find(l => l.id === 'cardinal-teens').anchors.push('Thirty books.'); }, 'unknown word/form thirty'],
    ['unopened compound rule', p => { const l = p.lessons.find(l => l.id === 'cardinal-compounds'); l.knowledge.grammar = l.knowledge.grammar.filter(k => k !== 'numeral.compound.tens'); }, 'tens compound is not introduced'],
    ['unopened large numbers', p => { const l = p.lessons.find(l => l.id === 'cardinal-compounds'); l.knowledge.grammar = l.knowledge.grammar.filter(k => k !== 'numeral.compound.scales'); }, 'large-number construction is not introduced'],
    ['exact hundreds do not pluralise', p => { p.lessons.find(l => l.id === 'cardinal-compounds').anchors.push('Two hundreds.'); }, 'unknown word/form hundreds'],
    ['no and in numeric additions', p => { p.lessons.find(l => l.id === 'cardinal-compounds').anchors.push('One hundred and one.'); }, 'numeric lessons omit and'],
    ['new number slots', p => { const l = p.lessons.find(l => l.id === 'cardinal-compounds'); l.words.pop(); l.wordCountReason = 'temporary'; }, 'exactly ten new words'],
    ['unopened compound ordinals', p => { p.lessons.find(l => l.id === 'ordinal-numbers').knowledge.grammar = []; }, 'ordinal compound is not introduced'],
    ['derived teen not a new word', p => { p.lessons.find(l => l.id === 'cardinal-teens').words.at(-1).headword = 'sixteen'; }, 'derived word sixteen cannot be counted as new'],
    ['derived ten not a new word', p => { p.lessons.find(l => l.id === 'cardinal-compounds').words.at(-1).headword = 'thirty'; }, 'derived word thirty cannot be counted as new'],
    ['known inflection not a new word', p => { p.lessons.find(l => l.id === 'cardinal-teens').words.at(-1).headword = 'books'; }, 'already available form books cannot be counted as new'],
    ['teens need their rule', p => { p.lessons.find(l => l.id === 'cardinal-teens').knowledge.morphology = []; }, 'unknown word/form sixteen'],
    ['tens need their rule', p => { p.lessons.find(l => l.id === 'cardinal-compounds').knowledge.morphology = []; }, 'unknown word/form thirty'],
    ['counting policy', p => { delete p.vocabularyPolicy; }, 'bases-and-exceptions counting policy'],
    ['contractions cannot be free', p => { p.vocabularyPolicy.load.contractionWeight = 0; }, 'weighted vocabulary policy'],
    ['load cap cannot be raised to hide overload', p => { p.vocabularyPolicy.load.maximum = 100; }, 'weighted vocabulary policy'],
    ['original contraction overload', p => { p.lessons[2].words.push(...p.lessons.find(l => l.id === 'plural-regular').words.filter(w => ['strong', 'weak'].includes(w.headword)), ...p.lessons.find(l => l.id === 'plural-irregular').words.filter(w => ['afraid', 'funny'].includes(w.headword))); p.lessons[2].wordCountReason = 'not an exemption from the cap'; }, 'vocabulary load 14.5 exceeds 12'],
    ['will overload', p => { const l = p.lessons.find(l => l.id === 'will'); l.words.push(...p.lessons.find(x => x.id === 'to-infinitive').words.filter(w => ['promise', 'hope'].includes(w.headword)), ...p.lessons.find(x => x.id === 'have-statements').words.filter(w => w.headword === 'free')); }, 'vocabulary load 13.5 exceeds 12'],
    ['no automatic past dictionary', p => { p.lessons.find(l => l.id === 'past-irregular').anchors.push('She wrote the word.'); }, 'unknown word/form wrote'],
    ['no automatic participle dictionary', p => { p.lessons.find(l => l.id === 'past-participle').anchors.push('The fish was eaten.'); }, 'unknown word/form eaten'],
    ['missing explicit irregular', p => { delete p.lessons.find(l => l.id === 'past-irregular').irregularForms.go; }, 'unknown word/form went'],
    ['invalid irregular spelling', p => { p.lessons.find(l => l.id === 'past-irregular').irregularForms.buy.past = 'buyed'; }, 'invalid irregular form'],
    ['premature irregular', p => { p.lessons.find(l => l.id === 'present-do').irregularForms = { go: { past: 'went' } }; }, 'premature irregular form'],
    ['repeated irregular', p => { p.lessons.find(l => l.id === 'past-do').irregularForms.go = { past: 'went' }; }, 'repeated irregular form'],
    ['derived pronoun not new', p => { p.lessons.find(l => l.id === 'indefinite-pronouns').words[0] = { headword: 'someone', partOfSpeech: 'pronoun' }; }, 'derived word someone cannot be counted as new'],
    ['indefinite needs its algorithm', p => { const l = p.lessons.find(l => l.id === 'indefinite-pronouns'); l.knowledge.morphology = l.knowledge.morphology.filter(k => k !== 'pronoun.indefinite.composition'); }, 'unknown word/form everyone'],
    ['indefinite needs components', p => { const l = p.lessons.find(l => l.id === 'indefinite-pronouns'); l.words.find(w => w.headword === 'body').headword = 'object'; l.anchors.push('Nobody is here.'); }, 'unknown word/form nobody'],
    ['noone is not generated', p => { p.lessons.find(l => l.id === 'indefinite-pronouns').anchors.push('Noone is here.'); }, 'unknown word/form noone'],
    ['derived adverb not new', p => { p.lessons.find(l => l.id === 'adverb-manner').words[0] = { headword: 'happily', partOfSpeech: 'adverb' }; }, 'derived word happily cannot be counted as new'],
    ['ordinal exception must be learned', p => { const w = p.lessons.find(l => l.id === 'ordinal-numbers').words.find(w => w.headword === 'first'); w.headword = 'event'; w.partOfSpeech = 'noun'; }, 'unknown word/form first'],
    ['category must exist', p => { p.lessons[0].words[0].partOfSpeech = 'inventedCategory'; }, 'unknown lexeme category'],
    ['explicit irregular policy required', p => { delete p.vocabularyPolicy.explicitIrregularForms; }, 'Explicit irregular introductions'],
  ];
  for (const [name, mutate, expected] of tests) {
    const bad = structuredClone(course); mutate(bad);
    assert.ok((await check(bad)).errors.some(e => e.includes(expected)), `Mutation not detected: ${name}`);
  }
  const duplicated = structuredClone(bank); duplicated.words.push(course.lessons[0].words[0]);
  assert.ok(checkReserve(course, duplicated, baseline, originalBank).some(e => e.includes('Assigned or repeated')));
  const lost = structuredClone(bank); lost.words.pop();
  assert.ok(checkReserve(course, lost, baseline, originalBank).some(e => e.includes('Lost baseline')));
  const ordinalForms = allowedForms(new Map(['twelve', 'twenty', 'forty', 'hundred', 'thousand', 'million', 'billion'].map(w => [w, new Set(['numeral'])])), new Set(['numeral.ordinal']), new Set());
  for (const form of ['twelfth', 'twentieth', 'fortieth', 'hundredth', 'thousandth', 'millionth', 'billionth']) assert.ok(ordinalForms.has(form), `Missing ordinal: ${form}`);
  assert.ok(!ordinalForms.has('fortyth'));
  assert.equal(vocabularyLoad(6, 9), 10.5);
  assert.equal(vocabularyLoad(10, 9), 14.5);
  assert.equal(vocabularyLoad(0, 9), 4.5);
  const numerals = new Map(['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fifteen', 'eighteen', 'twenty', 'forty'].map(w => [w, new Set(['numeral'])]));
  const teenRule = new Set(['numeral.cardinal.teens']);
  assert.deepEqual([...derivedNumerals(numerals, teenRule).keys()], ['fourteen', 'sixteen', 'seventeen', 'nineteen']);
  assert.ok(!allowedForms(numerals, new Set(), new Set()).has('sixteen'));
  assert.ok(!allowedForms(numerals, teenRule, new Set()).has('thirty'));
  const bothRules = new Set([...teenRule, 'numeral.cardinal.tens']);
  assert.deepEqual([...derivedNumerals(numerals, bothRules).keys()], ['fourteen', 'sixteen', 'seventeen', 'nineteen', 'thirty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']);
  const forms = allowedForms(numerals, new Set([...bothRules, 'numeral.ordinal']), new Set());
  for (const word of ['threeteen', 'fiveteen', 'eightteen', 'fourty', 'eightty']) assert.ok(!forms.has(word), `Invented numeral: ${word}`);
  for (const word of ['sixteenth', 'thirtieth', 'fiftieth', 'sixtieth', 'seventieth', 'eightieth', 'ninetieth']) assert.ok(forms.has(word), `Missing derived ordinal: ${word}`);
  const extraReserve = structuredClone(bank); extraReserve.words.push({ headword: 'sixteen', partOfSpeech: 'numeral' });
  assert.ok(checkReserve(course, extraReserve, baseline, originalBank).some(e => e.includes('Assigned or repeated reserve word: sixteen')));
  console.log(`${tests.length + 3} negative checks passed.`);
  console.log('Rule-derived numerals, rule gating, ordinals, reserve separation and invalid-spelling rejection checked.');
}

async function main() {
  const args = process.argv.slice(2);
  for (const arg of args) if (!['--write', '--check-generated', '--self-test'].includes(arg)) throw new Error(`Unknown argument: ${arg}`);
  if (args.includes('--write') && args.includes('--check-generated')) throw new Error('Choose --write or --check-generated');
  const course = await json('course.json'), bank = await json('word-bank.json');
  const baseline = await json('archive/2026-10-29/course.json'), originalBank = await json('archive/2026-10-29/word-bank.json');
  const previous = await json(course.revision.previousBaseline), previousBank = await json(course.revision.previousReserve);
  const result = await check(course);
  result.errors.push(...checkReserve(course, bank, baseline, originalBank));
  result.errors.push(...checkReserve(course, bank, previous, previousBank));
  const legacy = await json('theory-baseline.json');
  assert.deepEqual((await readdir(resolve(folder, 'theory'))).filter(n => n.endsWith('.md')).sort(), Object.keys(legacy.files).sort(), 'Legacy theory inventory changed');
  for (const [file, hash] of Object.entries(legacy.files)) assert.equal(createHash('sha256').update(await readFile(resolve(folder, 'theory', file))).digest('hex'), hash, `Legacy theory changed: ${file}`);
  if (result.errors.length) throw new Error(result.errors.join('\n'));
  if (args.includes('--self-test')) await selfTest(course, bank, baseline, originalBank);
  const derivedNumeralCount = result.stats.flatMap(l => l.derivedWords).filter(w => w.partOfSpeech === 'numeral').length;
  const verification = { revision: course.revision.date, lessons: course.lessons.length, newWords: result.wordCount, derivedWords: result.derivedWordCount, derivedNumerals: derivedNumeralCount, countingPolicy: course.vocabularyPolicy, contractionEntries: result.contractionCount, newUses: result.newUseCount, irregularFormEntries: result.stats.reduce((n,l) => n + l.irregularForms.length, 0), anchors: result.anchorCount, reserve: bank.words.length, legacyTheoriesUnchanged: Object.keys(legacy.files).length, scope: 'Checks memorised entries, predictable word formation, explicitly introduced irregular forms, storage categories and contraction expansions in diagnostic anchors; does not parse arbitrary English syntax, validate all senses in prose, measure language coverage or validate legacy theories against the revised order.', lessonsDetail: result.stats };
  verification.totalVocabularyLoad = result.stats.reduce((sum, lesson) => sum + lesson.vocabularyLoad, 0);
  verification.maximumLessonLoad = Math.max(...result.stats.map(lesson => lesson.vocabularyLoad));
  const generated = { 'vocabulary.md': vocabulary(course, result), 'review-map.md': reviewMap(course), 'changes.md': changes(course, baseline, previous), 'verification.json': JSON.stringify(verification, null, 2)+'\n' };
  for (const [name, content] of Object.entries(generated)) {
    if (args.includes('--write')) await writeFile(resolve(folder, name), content, 'utf8');
    if (args.includes('--check-generated')) assert.equal(await readFile(resolve(folder, name), 'utf8'), content, `${name} is stale`);
  }
  console.log(`OK: ${course.lessons.length} lessons; ${result.wordCount} new bases/exceptions, ${result.derivedWordCount} rule-derived words (not counted as new), ${result.contractionCount} contraction entries, ${result.newUseCount} explicit new uses, ${result.anchorCount} checked anchors; ${bank.words.length} reserve words; all legacy words retained and 60 full theories unchanged.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error.message); process.exitCode = 1; });
