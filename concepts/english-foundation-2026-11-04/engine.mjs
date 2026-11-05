export const normalize = value => value.normalize('NFKC').replace(/[’‘]/g, "'").toLowerCase().trim();
export const tokenize = value => normalize(value).match(/[a-z]+(?:'[a-z]+)*'?/g) || [];
const key = (id, slot, surface) => JSON.stringify([id, slot, normalize(surface)]);
const nounExceptions = new Set(['child','person','man','woman','mouse','foot','tooth','fish','sheep']);
const gates = new Set(['noun.plural','noun.possessive','verb.present.singular.third','verb.participle.present','verb.past.regular','verb.participle.regular','adjective.comparison','adjective.adverb','numeral.ordinal']);
const fixedHaveGot = new Set(['have got','has got','have you got','have not got','has not got']);
const layouts = {
  noun: ['singular','plural'],
  verb: ['base','present.singular.third','past','participle.past','participle.present'],
  adjective: ['base','comparative','superlative','adverb'],
};

export function registry(snapshot, extra) {
  const result = structuredClone(snapshot.entries);
  for (const [category, slots] of Object.entries(layouts)) {
    for (const row of extra[category] || []) {
      const headword = row[0];
      const entry = { headword, partOfSpeech: category, forms: {}, irregular: [] };
      row.forEach((raw, i) => {
        if (!raw) return;
        const value = raw.replace(/^!/, '');
        entry.forms[slots[i]] = [value];
        if (raw.startsWith('!')) entry.irregular.push([slots[i], value]);
      });
      result[`${category}:${headword}`] = entry;
    }
  }
  for (const [category, words] of Object.entries(extra.base || {})) {
    for (const headword of words) result[`${category}:${headword}`] = { headword, partOfSpeech: category, forms: { base: [headword] }, irregular: [] };
  }
  for (const [id, forms] of Object.entries(extra.patches || {})) {
    if (!result[id]) throw new Error(`Unknown dictionary patch ${id}`);
    Object.assign(result[id].forms, forms);
  }
  for (const [id, cardinal, ordinal] of extra.ordinalForms || []) {
    if (!result[id]) throw new Error(`Unknown ordinal base ${id}`);
    result[id].forms[`ordinal.${cardinal}`] = [ordinal];
  }
  return result;
}

function ruleFor(entry, slot, surface) {
  const irregular = entry.irregular.some(([s, v]) => s === slot && normalize(v) === normalize(surface));
  if (entry.partOfSpeech === 'numeral' && (slot === 'ordinal' || slot.startsWith('ordinal.')) && !irregular) return 'numeral.ordinal';
  if (entry.partOfSpeech === 'noun' && slot === 'plural' && !nounExceptions.has(entry.headword)) return 'noun.plural';
  if (entry.partOfSpeech === 'verb') {
    if (slot === 'present.singular.third' && !irregular) return 'verb.present.singular.third';
    if (slot === 'participle.present') return 'verb.participle.present';
    if (slot === 'past' && !irregular) return 'verb.past.regular';
    if (slot === 'participle.past' && !irregular) return 'verb.participle.regular';
  }
  if (entry.partOfSpeech === 'adjective') {
    if (['comparative','superlative'].includes(slot) && !irregular) return 'adjective.comparison';
    if (slot === 'adverb' && !irregular) return 'adjective.adverb';
  }
  return null;
}

export function analyse(plan, dictionary) {
  const errors = [], lessons = [], ids = new Set(), known = new Map(), records = new Map();
  const grammar = new Map(), morphology = new Map(), spellings = new Map(), contractions = new Map();
  const expressions = new Map();
  const shape = () => ({ grammar: [...grammar.keys()], morphology: [...morphology.keys()] });
  const vocabulary = () => [...records.values()].map(v => ({ ...v }));
  const addForm = (id, slot, surface, number, reason) => {
    const k = key(id, slot, surface);
    if (!records.has(k)) records.set(k, { lexeme: id, slot, surface, introducedAt: number, reason });
    if (!spellings.has(normalize(surface))) spellings.set(normalize(surface), number);
  };
  const openDictionaryForms = number => {
    for (const id of known.keys()) {
      const entry = dictionary[id];
      if (!entry) continue;
      for (const [slot, surfaces] of Object.entries(entry.forms)) for (const surface of surfaces) {
        if (slot.startsWith('ordinal.') && !spellings.has(slot.slice('ordinal.'.length))) continue;
        const rule = ruleFor(entry, slot, surface);
        if (rule && morphology.has(rule)) addForm(id, slot, surface, number, `rule:${rule}`);
      }
    }
    if (morphology.has('noun.possessive')) {
      for (const record of [...records.values()]) {
        if (dictionary[record.lexeme]?.partOfSpeech !== 'noun' || !['singular','plural'].includes(record.slot)) continue;
        const surface = record.surface + (record.slot === 'plural' && record.surface.endsWith('s') ? "'" : "'s");
        addForm(record.lexeme, `possessive.${record.slot}`, surface, number, 'rule:noun.possessive');
      }
    }
  };
  for (const [index, lesson] of plan.lessons.entries()) {
    const number = index + 1;
    const error = message => errors.push(`${number} ${lesson.id}: ${message}`);
    if (!/^[a-z][a-z0-9-]*$/.test(lesson.id) || ids.has(lesson.id)) error('Invalid or repeated id');
    for (const id of lesson.requires || []) if (!ids.has(id)) error(`Prerequisite not introduced: ${id}`);
    const beforeKnowledge = shape(), beforeVocabulary = vocabulary();
    const oldRecords = new Set(records.keys()), beforeSpellings = new Set(spellings.keys());
    (lesson.kind === 'morphology' ? morphology : grammar).set(lesson.id, number);
    for (const rule of lesson.unlocks || []) {
      if (!gates.has(rule)) error(`Unknown morphology gate ${rule}`);
      if (morphology.has(rule)) error(`Repeated morphology introduction ${rule}`);
      morphology.set(rule, number);
    }
    for (const id of lesson.words || []) {
      const entry = dictionary[id];
      if (!entry) { error(`No lexeme ${id}`); continue; }
      if (known.has(id)) error(`Repeated lexeme ${id}; introduced in ${known.get(id)}`);
      if (beforeSpellings.has(normalize(entry.headword))) error(`Known spelling counted as new: ${id}; use a new sense`);
      known.set(id, number);
      const slot = Object.keys(entry.forms)[0];
      addForm(id, slot, entry.headword, number, 'new-word');
    }
    for (const [id, meaning] of lesson.senses || []) {
      const entry = dictionary[id];
      if (!entry) { error(`Missing sense lexeme ${id}`); continue; }
      if (!spellings.has(normalize(entry.headword))) error(`New sense has no familiar spelling: ${id}`);
      if (!meaning?.trim()) error(`Missing sense explanation ${id}`);
      if (!known.has(id)) known.set(id, number);
      addForm(id, Object.keys(entry.forms)[0], entry.headword, number, `sense:${meaning}`);
    }
    openDictionaryForms(number);
    const explicitForms = new Set();
    for (const [id, slot, surface] of lesson.forms || []) {
      const k = key(id, slot, surface);
      if (explicitForms.has(k)) error(`Repeated explicit form ${id} ${surface}`);
      explicitForms.add(k);
      if (!known.has(id)) error(`Form before lexeme ${id}`);
      if (!dictionary[id]?.forms?.[slot]?.some(f => normalize(f) === normalize(surface))) error(`Form absent from dictionary: ${id} ${slot} ${surface}`);
      if (oldRecords.has(key(id, slot, surface))) error(`Form already available: ${id} ${surface}`);
      if (id.startsWith('verb:') && slot === 'past' && !morphology.has('verb.past.regular')) error('Past form before past rule');
      if (slot === 'participle.past' && !morphology.has('verb.participle.regular')) error('Participle before its rule');
      if (id.startsWith('verbBe:') && slot.startsWith('past.') && !morphology.has('past-irregular')) error('Past be before its rule');
      addForm(id, slot, surface, number, 'explicit-form');
    }
    for (const [id, surface] of lesson.derived || []) {
      if (!known.has(id)) error(`Derived form before base ${id}`);
      if (!dictionary[id]?.forms?.[`derived.${lesson.id}`]?.includes(surface)) error(`Derived form absent from literal registry: ${id} ${surface}`);
      if (beforeSpellings.has(normalize(surface))) error(`Derived surface already available ${surface}`);
      addForm(id, `derived:${lesson.id}`, surface, number, `rule:${lesson.id}`);
    }
    openDictionaryForms(number);
    for (const [phrase, meaning] of lesson.expressions || []) {
      if (lesson.id !== 'have-got' || !fixedHaveGot.has(normalize(phrase))) error(`Unlicensed fixed expression ${phrase}`);
      expressions.set(normalize(phrase), { phrase, meaning, introducedAt: number });
    }
    const surfaces = () => new Set([...records.values()].filter(v => tokenize(v.surface).length === 1).map(v => normalize(v.surface)));
    for (const [short, full] of lesson.contractions || []) {
      const k = `${normalize(short)}=${normalize(full)}`;
      if (contractions.has(k)) error(`Repeated contraction ${short} = ${full}`);
      if (!short.includes("'")) error(`Invalid contraction ${short}`);
      for (const token of tokenize(full)) if (!surfaces().has(token)) error(`Unknown contraction expansion ${token}`);
      contractions.set(k, { short, full, introducedAt: number });
      addForm(`contraction:${short}`, full, short, number, 'contraction');
    }
    // Literal phrase licensing keeps got in have got separate from the free verb form got.
    const phraseTokens = [...expressions.keys(), ...[...records.values()].map(v=>v.surface).filter(v=>tokenize(v).length>1)].map(tokenize).sort((a,b) => b.length-a.length);
    const allowed = surfaces();
    for (const example of lesson.examples || []) {
      let candidates = [tokenize(example)];
      for (const c of [...contractions.values()]) {
        const s = normalize(c.short), expansion = tokenize(c.full);
        candidates.push(...candidates.filter(tokens => tokens.includes(s)).map(tokens => tokens.flatMap(t => t === s ? expansion : [t])));
        if (candidates.length > 128) { error('Too many contraction interpretations'); break; }
      }
      const unknownVariants = candidates.map(tokens => {
        const covered = new Set();
        for (const phrase of phraseTokens) for (let i = 0; i <= tokens.length - phrase.length; i++) {
          if (phrase.every((t,j) => tokens[i+j] === t)) phrase.forEach((_,j) => covered.add(i+j));
        }
        return tokens.filter((t,i) => !covered.has(i) && !allowed.has(t));
      });
      const unknown = unknownVariants.sort((a,b) => a.length-b.length)[0] || [];
      if (unknown.length) error(`Unknown in example: ${[...new Set(unknown)].join(', ')} :: ${example}`);
    }
    const added = [...records].filter(([k]) => !oldRecords.has(k)).map(([,v]) => v);
    lessons.push({ number, id: lesson.id, title: lesson.title,
      knowledge: { before: beforeKnowledge, added: { grammar: [...grammar].filter(([,n]) => n === number).map(([id]) => id), morphology: [...morphology].filter(([,n]) => n === number).map(([id]) => id) }, cumulative: shape() },
      introductions: { grammar: Object.fromEntries(grammar), morphology: Object.fromEntries(morphology) },
      vocabulary: { before: beforeVocabulary, added, cumulative: vocabulary(), lexemes: [...known].map(([id,introducedAt]) => ({ id, introducedAt })) },
      newMaterial: { words: lesson.words || [], forms: lesson.forms || [], contractions: lesson.contractions || [], derived: lesson.derived || [], senses: lesson.senses || [] },
      expressions: [...expressions.values()],
      counts: { words: lesson.words?.length || 0, formEntries: lesson.forms?.length || 0, novelFormSpellings: new Set((lesson.forms || []).map(f => normalize(f[2])).filter(f => !beforeSpellings.has(f) && !(lesson.words || []).some(id=>normalize(dictionary[id]?.headword || '') === f))).size, contractions: lesson.contractions?.length || 0 },
    });
    ids.add(lesson.id);
  }
  return { errors, lessons };
}
