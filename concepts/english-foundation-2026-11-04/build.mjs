import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { registry, analyse } from './engine.mjs';

const root = new URL('./', import.meta.url);
const read = async name => fs.readFile(new URL(name, root), 'utf8');
const json = value => JSON.stringify(value, null, 2) + '\n';
const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const planText = await read('plan.json');
const plan = JSON.parse(planText);
const dictionary = registry(JSON.parse(await read('lexicon.json')), JSON.parse(await read('lexicon-extra.json')));
const result = analyse(plan, dictionary);
if (result.errors.length) throw new Error(result.errors.join('\n'));
const checking = process.argv.includes('--check');
if (process.argv.slice(2).some(a => a !== '--check')) throw new Error('Only --check is supported');
const files = new Map();
const sourceHash = createHash('sha256').update(planText).digest('hex');
const source = { sourceFile: 'plan.json', sha256: sourceHash, dictionarySha256: createHash('sha256').update(JSON.stringify(dictionary)).digest('hex') };
const labels = Object.fromEntries(plan.lessons.map(l => [l.id, l.title]));
const head = id => dictionary[id]?.headword || id;
const display = lesson => {
  const fresh = new Set(lesson.words || []);
  const groups = new Map((lesson.words || []).map(id => [id, [head(id)]]));
  for (const [id,,surface] of lesson.forms || []) {
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(surface);
  }
  return [...groups].map(([id,values]) => values.join(', ') + (fresh.has(id) ? '' : ` (${head(id)})`));
};
const summaries = [], htmlRows = [], theories = [];
const vocabularyText = ['# Темы и новое запоминание', '', 'Источник: plan.json. Слова, явно вводимые формы и сокращения показаны раздельно; формулы условного веса нет.', ''];
for (const [i, lesson] of plan.lessons.entries()) {
  const state = result.lessons[i];
  const stem = `${String(i+1).padStart(2,'0')}-${lesson.id}`;
  const knowledgePath = `derived/lesson-knowledge/${stem}.json`;
  const vocabularyPath = `derived/vocabulary/${stem}.json`;
  files.set(knowledgePath, json({ ...source, lesson: i+1, id: lesson.id, title: lesson.title, knowledge: state.knowledge, introductions: state.introductions }));
  files.set(vocabularyPath, json({ ...source, lesson: i+1, id: lesson.id, vocabulary: state.vocabulary, fixedExpressions: state.expressions }));
  const words = display(lesson);
  const contractions = (lesson.contractions || []).map(([short,full]) => `${short}, ${full}`);
  const derived = (lesson.derived || []).map(([,form]) => form);
  const senses = (lesson.senses || []).map(([id,meaning]) => `${head(id)}: ${meaning}`);
  const counts = [state.counts.words && `Слова: ${state.counts.words}`, state.counts.formEntries && `Формы: ${state.counts.formEntries}`, state.counts.contractions && `Сокращения: ${state.counts.contractions}`].filter(Boolean).join(' · ');
  const knownHeads = state.vocabulary.lexemes.map(({ id }) => head(id));
  const beforeHeads = new Set(state.vocabulary.before.filter(r=>dictionary[r.lexeme]).map(r=>r.lexeme));
  const requirementText = (lesson.requires || []).map(id => `${plan.lessons.findIndex(l=>l.id===id)+1}. ${labels[id]}`).join('; ') || 'Нет';
  htmlRows.push(`<li class="lesson" id="lesson-${i+1}" data-index="${i}" data-search="${escape([i+1,lesson.title,lesson.summary,...words,...contractions,...derived,...senses].join(' '))}">
    <span class="lesson-number" aria-hidden="true">${String(i+1).padStart(2,'0')}</span>
    <div class="lesson-details"><div class="lesson-meta"><span>${escape(counts)}</span></div>
    <h2><span class="sr-only">Урок ${i+1}. </span>${escape(lesson.title)}</h2>
    <p class="words" lang="en">${words.map(escape).join('; ')}</p>
    ${contractions.length ? `<p class="contractions">Сокращения: <span lang="en">${contractions.map(escape).join('; ')}</span></p>` : ''}
    ${derived.length ? `<p class="forms">По правилу: <span lang="en">${derived.map(escape).join(', ')}</span></p>` : ''}
    ${senses.length ? `<p class="senses">Новые значения: ${senses.map(escape).join('; ')}</p>` : ''}
    <details><summary>Знания и словарь к уроку</summary>
      <h3>Опоры</h3><p>${escape(requirementText)}</p>
      <h3>До урока</h3><p>${beforeHeads.size} лексем; ${state.vocabulary.before.length} записей форм.</p>
      <h3>После урока</h3><p>${escape(knownHeads.join(', '))}</p>
      <p><a href="${knowledgePath}">Хронология правил · JSON</a> · <a href="${vocabularyPath}">Хронология форм · JSON</a></p>
      ${lesson.note ? `<h3>Редакторская заметка</h3><p>${escape(lesson.note)}</p>` : ''}
    </details></div>
    <button class="theory-button" type="button" data-open="${i}" aria-haspopup="dialog" aria-controls="theory-dialog" aria-label="Теория урока ${i+1}">Теория <span aria-hidden="true">→</span></button>
  </li>`);
  theories.push(`<template id="theory-${i}"><h2>${escape(lesson.title)}</h2><p>${escape(lesson.summary)}</p><h3>Опорные фразы</h3><ul lang="en">${lesson.examples.map(t=>`<li>${escape(t)}</li>`).join('')}</ul></template>`);
  vocabularyText.push(`## ${i+1}. ${lesson.title}`, '', lesson.summary, '', `Новое запоминание: ${words.join('; ')}.`, '');
  if (contractions.length) vocabularyText.push(`Сокращения: ${contractions.join('; ')}.`, '');
  if (derived.length) vocabularyText.push(`По правилу: ${derived.join(', ')}.`, '');
  if (senses.length) vocabularyText.push(`Новые значения: ${senses.join('; ')}.`, '');
  vocabularyText.push(...lesson.examples.map(t=>`- ${t}`), '');
  if (lesson.note) vocabularyText.push(`Редакторская заметка: ${lesson.note}`, '');
  summaries.push({ number:i+1, id:lesson.id, title:lesson.title, counts:state.counts, source:'plan.json', knowledgeFile:knowledgePath, vocabularyFile:vocabularyPath });
}
const countWords = plan.lessons.reduce((n,l)=>n+(l.words?.length||0),0);
let html = await read('preview.template.html');
for (const [marker,value] of Object.entries({ REVISION_DATE:'4 ноября 2026 г.', LESSON_COUNT:plan.lessons.length, WORD_COUNT:countWords, LESSONS:htmlRows.join('\n'), THEORIES:theories.join('\n') })) {
  const tag = `<!-- ${marker} -->`;
  if (!html.includes(tag)) throw new Error(`Missing template marker ${tag}`);
  html = html.replaceAll(tag, String(value));
}
files.set('course.html', html);
files.set('vocabulary.md', vocabularyText.join('\n'));
files.set('derived/index.json', json({ ...source, title:plan.title, status:plan.status, lessons:summaries }));
files.set('verification.json', json({ ...source, lessons:plan.lessons.length, newLexemes:countWords, explicitForms:plan.lessons.reduce((n,l)=>n+(l.forms?.length||0),0), contractionPairs:plan.lessons.reduce((n,l)=>n+(l.contractions?.length||0),0), checkedExamples:plan.lessons.reduce((n,l)=>n+l.examples.length,0), checks:['lexeme uniqueness','form registry membership','explicit irregular dates','no unknown words in anchors','prerequisite chronology','fresh generated views'], limits:['Not a syntactic parser: homographs and semantic roles still require editorial review.','No measured claim of 80% language coverage.','Diagnostic anchors are not full lessons.','The dictionary snapshot is isolated from production; no production dates are reused.'] }));
const previousFiles = JSON.parse(await read('generated-files.json').catch(()=> '[]'));
const names = [...files.keys()];
files.set('generated-files.json', json(names));
for (const [name, text] of files) {
  const url = new URL(name, root);
  if (checking) {
    if (await read(name).catch(()=>null) !== text) throw new Error(`Stale generated file ${name}`);
  } else {
    await fs.mkdir(new URL('./', url), { recursive:true });
    await fs.writeFile(url, text);
  }
}
for (const name of previousFiles.filter(name=>!names.includes(name))) {
  if (!/^derived\/(lesson-knowledge|vocabulary)\/[0-9]+-[a-z0-9-]+\.json$/.test(name)) throw new Error(`Unexpected stale artifact ${name}`);
  if (checking) throw new Error(`Stale artifact ${name}`);
  await fs.unlink(new URL(name, root)).catch(e=>{ if (e.code !== 'ENOENT') throw e; });
}
console.log(`${checking?'Verified':'Generated'} ${plan.lessons.length} lessons, ${countWords} new lexemes, ${files.size} isolated artifacts.`);
