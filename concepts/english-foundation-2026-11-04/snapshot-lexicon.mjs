import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadLexemeData } from '../../../src/lib/buildLessonVocabularyMap.js';

// One-time import of literal dictionary forms. Never imports old lesson dates.
const destination = new URL('./lexicon.json', import.meta.url);
const source = fileURLToPath(new URL('../../lexemes/', import.meta.url));
const entries = {};
for (const category of loadLexemeData(source)) {
  for (const entry of category.entries) {
    const forms = {};
    const irregular = [];
    category.formIds.forEach((slot, index) => {
      const values = (entry.columns[index] || '').split('/').map(s => s.trim()).filter(Boolean);
      if (!values.length) return;
      forms[slot] = values.map(s => s.replace(/^!/, ''));
      for (const value of values) if (value.startsWith('!')) irregular.push([slot, value.slice(1)]);
    });
    const headword = Object.values(forms)[0]?.[0];
    if (!headword) continue;
    entries[`${category.partOfSpeech}:${headword}`] = { headword, partOfSpeech: category.partOfSpeech, forms, irregular };
  }
}
await fs.writeFile(destination, JSON.stringify({ source: 'Literal snapshot of content/lexemes/en layers; dates deliberately excluded', entries }, null, 2) + '\n', { flag: 'wx' });
console.log('Created frozen lexicon snapshot. Subsequent edits belong in lexicon-extra.json.');
