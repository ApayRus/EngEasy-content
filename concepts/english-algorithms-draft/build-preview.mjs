import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from './check.mjs';

const folder = dirname(fileURLToPath(import.meta.url));
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

async function main() {
  const args = process.argv.slice(2);
  assert.ok(args.every(arg => arg === '--check'), 'Only --check is supported');
  const course = JSON.parse(await readFile(resolve(folder, 'course.json'), 'utf8'));
  const result = await check(course);
  assert.equal(result.errors.length, 0, result.errors.join('\n'));
  const rows = [];
  const theories = [];
  for (const lesson of course.lessons) {
    const load = result.stats[lesson.number - 1].vocabularyLoad.toLocaleString('ru-RU');
    const words = lesson.words.map(word => word.headword);
    const derived = result.stats[lesson.number - 1].derivedWords.map(word => word.headword);
    const type = lesson.focus === 'morphology' ? 'Морфология' : lesson.focus === 'lexicon' ? 'Лексика' : 'Конструкция';
    const senses = (lesson.newSenses || []).map(sense => `${sense.headword}: ${sense.meaning}`).join('; ');
    const contractions = lesson.contractions.map(item => `${item.short} = ${item.full}`).join('; ');
    const forms = Object.values(lesson.forms).flat().join(', ');
    const inflections = result.stats[lesson.number - 1].irregularForms;
    const exceptions = inflections.map(f => `${f.base} → ${f.form} (${f.kind === 'past' ? 'прошедшая' : 'третья'})`).join('; ');
    const expressions = (lesson.expressions || []).map(e => e.headword).join(', ');
    rows.push(`<li class="lesson" id="lesson-${lesson.number}" data-index="${lesson.number - 1}" data-search="${escape([lesson.number, lesson.title, lesson.summary, ...words, ...derived, senses, contractions, forms, exceptions, expressions, lesson.formNotes || ''].join(' '))}">
      <span class="lesson-number" aria-hidden="true">${String(lesson.number).padStart(2, '0')}</span>
      <div class="lesson-details">
        <div class="lesson-meta"><span class="lesson-kind ${lesson.focus}">${type}</span><span>Слов: ${words.length}</span>${lesson.contractions.length ? `<span>Сокращений: ${lesson.contractions.length} × 0,5</span>` : ''}<span class="lesson-load">Условный вес: ${load}</span></div>
        <h2><span class="sr-only">Урок ${lesson.number}. </span>${escape(lesson.title)}</h2>
        <p class="words" lang="en">${words.map(escape).join(', ')}</p>
        ${derived.length ? `<p class="forms derived-words"><span>По правилу:</span> <span lang="en">${derived.map(escape).join(', ')}</span></p>` : ''}
        ${contractions ? `<p class="contractions"><span>Сокращения:</span> <span lang="en">${escape(contractions)}</span></p>` : ''}
        ${forms ? `<p class="forms"><span>Новые формы:</span> <span lang="en">${escape(forms)}</span></p>` : ''}
        ${exceptions ? `<p class="forms"><span>Неправильные формы:</span> ${escape(exceptions)}</p><p class="forms">Новых написаний сверх основ: ${result.stats[lesson.number - 1].newIrregularSpellings}.</p>` : ''}
        ${lesson.formNotes ? `<p class="forms">${escape(lesson.formNotes)}</p>` : ''}
        ${expressions ? `<p class="forms"><span>Конструкция, не новая основа:</span> <span lang="en">${escape(expressions)}</span></p>` : ''}
        ${senses ? `<p class="senses">Новое значение: ${escape(senses)}</p>` : ''}
      </div>
      <button class="theory-button" type="button" data-open="${lesson.number - 1}" aria-haspopup="dialog" aria-controls="theory-dialog" aria-label="Теория урока ${lesson.number}">Теория <span aria-hidden="true">→</span></button>
    </li>`);
    theories.push(`<template id="theory-${lesson.number - 1}"><h2>${escape(lesson.title)}</h2><p>${escape(lesson.summary)}</p><details><summary>Опорные фразы</summary><ul lang="en">${lesson.anchors.map(text => `<li>${escape(text)}</li>`).join('')}</ul></details></template>`);
  }
  let html = await readFile(resolve(folder, 'preview.template.html'), 'utf8');
  const replacements = {
    '<!-- REVISION_DATE -->': new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(course.revision.date+'T12:00:00Z')),
    '<!-- LESSON_COUNT -->': course.lessons.length,
    '<!-- WORD_COUNT -->': result.wordCount,
    '<!-- CONTRACTION_COUNT -->': result.contractionCount,
    '<!-- LESSONS -->': rows.join('\n'),
    '<!-- THEORIES -->': theories.join('\n'),
  };
  for (const [marker, value] of Object.entries(replacements)) {
    assert.ok(html.includes(marker), `Missing template marker: ${marker}`);
    html = html.replaceAll(marker, String(value));
  }
  const output = resolve(folder, 'course.html');
  if (args.includes('--check')) assert.equal(await readFile(output, 'utf8'), html, 'course.html is stale; run build-preview.mjs');
  else await writeFile(output, html, 'utf8');
  console.log(`${args.includes('--check') ? 'Verified' : 'Created'} course.html: ${course.lessons.length} lessons, ${result.wordCount} new bases/exceptions; derived words and staged exceptions shown separately.`);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
