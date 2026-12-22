// Isolated planning validator. It never changes the live course or its dictionary.
export const normalize = s => s.normalize('NFKC').replace(/[’‘]/g, "'").toLowerCase().trim();
export const tokenize = s => normalize(s).match(/[a-z]+(?:'[a-z]+)*'?/g) || [];
const formKey = (id, slot, value) => JSON.stringify([id, slot, normalize(value)]);
const pairKey = pair => JSON.stringify(pair.map(normalize));
const nounExceptions = new Set(['child','person','man','woman','mouse','foot','tooth','fish','sheep','shelf','knife']);
const productiveRules = new Set(['noun.plural','noun.possessive','verb.present.singular.third','verb.participle.present','verb.past.regular','verb.participle.regular','adjective.comparison','adjective.comparative','adjective.superlative']);
const haveGotPhrases = new Set(['have got','has got','have you got','have not got','has not got']);

function productiveRule(entry, slot, value) {
  const irregular = entry.irregular.some(([s,v]) => s === slot && normalize(v) === normalize(value));
  if (entry.partOfSpeech === 'noun' && slot === 'plural' && !nounExceptions.has(entry.headword)) return 'noun.plural';
  if (irregular) return null;
  if (entry.partOfSpeech === 'verb') return ({
    'present.singular.third':'verb.present.singular.third',
    'participle.present':'verb.participle.present', past:'verb.past.regular',
    'participle.past':'verb.participle.regular'
  })[slot] || null;
  if (entry.partOfSpeech === 'adjective' && ['comparative','superlative'].includes(slot)) return `adjective.${slot}`;
  return null;
}

export function analyse(plan, dictionary, derivations, coverage = null) {
  const errors = [], lessons = [], ids = new Set(), known = new Map(), records = new Map();
  const rules = new Map(), gates = new Map(), contractions = new Map(), expressions = new Map();
  const senses = new Set(), declaredForms = new Set(), declaredContractions = new Set(), coveredTopics = new Set();
  const derivationMap = new Map(derivations.map(d => [pairKey([d.base,d.surface]),d]));
  const add = (id,slot,surface,number,reason) => {
    const key = formKey(id,slot,surface);
    if (!records.has(key)) records.set(key,{lexeme:id,slot,surface,introducedAt:number,reason});
  };
  const surfaces = () => new Set([...records.values()].map(r => normalize(r.surface)));
  const introduce = (id,n,reason) => {
    const e = dictionary[id]; known.set(id,n);
    add(id,Object.keys(e.forms)[0],e.headword,n,reason);
  };
  const openInflections = n => {
    for (const id of known.keys()) {
      const e = dictionary[id];
      for (const [slot,values] of Object.entries(e.forms)) for (const value of values) {
        const gate = productiveRule(e,slot,value);
        if (gate && (gates.has(gate) || (gate.startsWith('adjective.') && gates.has('adjective.comparison')))) add(id,slot,value,n,`rule:${gate}`);
      }
    }
    if (gates.has('noun.possessive')) for (const r of [...records.values()]) {
      if (dictionary[r.lexeme]?.partOfSpeech !== 'noun' || !['singular','plural'].includes(r.slot)) continue;
      add(r.lexeme,`possessive.${r.slot}`,r.surface + (r.slot === 'plural' && r.surface.endsWith('s') ? "'" : "'s"),n,'rule:noun.possessive');
    }
  };
  for (const [i,l] of plan.lessons.entries()) {
    const n = i + 1, error = s => errors.push(`${n} ${l.id}: ${s}`), oldRecords = new Set(records.keys());
    for (const field of ['id','title','focus','summary','practiceGoal']) if (typeof l[field] !== 'string' || !l[field].trim()) error(`Missing ${field}`);
    for (const field of ['requires','rules','words','forms','contractions','senses','unlocks','examples','review','covers']) if (!Array.isArray(l[field])) error(`Missing array ${field}`);
    if (!/^[a-z][a-z0-9-]*$/.test(l.id) || ids.has(l.id)) error('Invalid or duplicate lesson id');
    for (const id of [...(l.requires||[]),...(l.review||[])]) if (!ids.has(id)) error(`Future or missing prerequisite/review: ${id}`);
    for (const id of l.covers||[]) { coveredTopics.add(id); if (coverage && !coverage.topics.includes(id)) error(`Unknown source topic ${id}`); }
    for (const r of l.rules||[]) {
      if (!r?.id || !r.explanation?.trim()) { error('Rule needs id and explanation'); continue; }
      if (rules.has(r.id)) error(`Rule already introduced: ${r.id}`);
      rules.set(r.id,n);
    }
    for (const g of l.unlocks||[]) {
      if (!productiveRules.has(g)) error(`Unsupported productive gate: ${g}; declare derivations explicitly`);
      if (gates.has(g)) error(`Gate already introduced: ${g}`);
      gates.set(g,n);
    }
    for (const id of l.words||[]) {
      if (!dictionary[id]) { error(`Missing dictionary entry ${id}`); continue; }
      if (known.has(id)) { error(`Word already introduced: ${id}`); continue; }
      if (surfaces().has(normalize(dictionary[id].headword))) error(`Familiar spelling ${id}: declare its new role in senses`);
      introduce(id,n,'word');
    }
    for (const [id,meaning] of l.senses||[]) {
      const e = dictionary[id];
      if (!e) { error(`Missing sense entry ${id}`); continue; }
      if (!surfaces().has(normalize(e.headword))) error(`New sense without familiar spelling: ${id}`);
      if (!meaning?.trim()) error(`Missing sense explanation: ${id}`);
      const key = pairKey([id,meaning]); if (senses.has(key)) error(`Duplicate sense: ${id}`);
      senses.add(key); if (!known.has(id)) introduce(id,n,`sense:${meaning}`);
    }
    openInflections(n);
    const theseForms = new Set();
    for (const [id,slot,value] of l.forms||[]) {
      if (!known.has(id)) error(`Form before its word: ${id}`);
      if (!dictionary[id]?.forms[slot]?.some(v=>normalize(v)===normalize(value))) error(`Form absent from literal dictionary: ${id} ${slot} ${value}`);
      const key = formKey(id,slot,value);
      if (oldRecords.has(key) || theseForms.has(key)) error(`Repeated form: ${id} ${slot} ${value}`);
      theseForms.add(key); declaredForms.add(key); add(id,slot,value,n,'explicit-form');
    }
    for (const [base,value] of l.derived||[]) {
      const d = derivationMap.get(pairKey([base,value]));
      if (!known.has(base)) error(`Derivation before its base: ${base}`);
      if (!d) { error(`Not a literal derivation: ${base} → ${value}`); continue; }
      if (known.has(d.target)) { error(`Derived output already introduced: ${value}`); continue; }
      if (!(l.rules||[]).length) error('Derived family needs an explained teaching rule');
      introduce(d.target,n,`derived:${base}`);
    }
    openInflections(n);
    for (const [phrase,meaning] of l.expressions||[]) {
      if (!haveGotPhrases.has(normalize(phrase)) || !meaning?.trim()) error(`Unsupported fixed expression ${phrase}`);
      if (!known.has('verb:have') || !known.has('verb:get')) error('Have got needs familiar have/get');
      if (expressions.has(normalize(phrase))) error(`Repeated fixed expression ${phrase}`);
      expressions.set(normalize(phrase),{phrase,meaning,introducedAt:n});
    }
    for (const [short,full] of l.contractions||[]) {
      const key = pairKey([short,full]);
      if (contractions.has(key)) error(`Repeated contraction pair: ${short} / ${full}`);
      if (!short.includes("'")) error(`Invalid contraction: ${short}`);
      for (const t of tokenize(full)) if (!surfaces().has(t)) error(`Unknown contraction expansion: ${t}`);
      contractions.set(key,{short,full,introducedAt:n}); declaredContractions.add(key);
      add(`contraction:${short}`,full,short,n,'contraction');
    }
    const allowed = new Set([...surfaces()].filter(s=>tokenize(s).length===1));
    const chunks = [...expressions.keys(),...[...records.values()].map(r=>r.surface).filter(s=>tokenize(s).length>1)].map(tokenize);
    const checkText = (example,label) => {
      let candidates=[normalize(example)];
      const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
      for(const c of contractions.values()){
        const re=new RegExp(`(?<![a-z'])${escape(normalize(c.short))}(?![a-z'])`,'g');
        candidates=[...new Set([...candidates,...candidates.map(t=>t.replace(re,normalize(c.full)))])];
        if(candidates.length>256){error('Too many contraction interpretations');return;}
      }
      const nounForms=new Set([...records.values()].filter(r=>dictionary[r.lexeme]?.partOfSpeech==='noun').map(r=>normalize(r.surface)));
      const subjectForms=new Set([...records.values()].filter(r=>dictionary[r.lexeme]?.partOfSpeech==='pronoun'&&['subject','base','indefinite'].includes(r.slot)).map(r=>normalize(r.surface)));
      const modifiers=new Set([...records.values()].filter(r=>['article','adjective','demonstrative','numeral','quantifier'].includes(dictionary[r.lexeme]?.partOfSpeech)||(dictionary[r.lexeme]?.partOfSpeech==='pronoun'&&r.slot==='possessiveAdjective')).map(r=>normalize(r.surface)));
      const unknownVariants=candidates.map(candidate=>{
        // License got inside an introduced have-got question without opening free got.
        let text=candidate;
        if(expressions.has('have got')&&expressions.has('has got'))text=text.replace(/(^|[.!?]\s+)(have|has)\s+([a-z]+(?:\s+[a-z]+)*)\s+got\b/g,(match,start,helper,subject)=>{
          const parts=tokenize(subject);
          const valid=subjectForms.has(subject)||(nounForms.has(parts.at(-1))&&parts.slice(0,-1).every(t=>modifiers.has(t)));
          return valid?match.replace(/got$/,''):match;
        });
        const tokens=tokenize(text),covered=new Set();
        for(const chunk of chunks)for(let j=0;j<=tokens.length-chunk.length;j++){
          if(chunk.every((t,k)=>t===tokens[j+k]))chunk.forEach((_,k)=>covered.add(j+k));
        }
        return [...new Set(tokens.filter((t,j)=>!covered.has(j)&&!allowed.has(t)))];
      });
      const unknown=unknownVariants.sort((a,b)=>a.length-b.length)[0];
      if (unknown.length) error(`Unknown in ${label}: ${unknown.join(', ')} :: ${example}`);
    };
    if ((l.examples||[]).length < 4) error('Need at least four diagnostic lines');
    for (const text of l.examples||[]) checkText(text,'example');
    // Titles are teaching examples too. Only the English part is tokenized.
    checkText(l.title?.split(/[А-Яа-яЁё]/)[0]||'','title');
    const wordBudget = (l.words?.length||0) + 0.5*(l.contractions?.length||0);
    if (wordBudget > 12) error(`Word/contraction budget ${wordBudget} exceeds 12`);
    if (wordBudget > 10 && !l.note?.trim()) error('Above-target word group needs an editorial note');
    const added = [...records].filter(([k])=>!oldRecords.has(k)).map(([,r])=>r);
    lessons.push({number:n,id:l.id,counts:{words:l.words?.length||0,explicitFormEntries:l.forms?.length||0,derived:l.derived?.length||0,contractions:l.contractions?.length||0,senses:l.senses?.length||0,wordBudget,availableForms:records.size},added,rules:(l.rules||[]).map(r=>r.id),introducedWords:[...known].filter(([,when])=>when===n).map(([id])=>id)});
    ids.add(l.id);
  }
  if (coverage) {
    for (const id of [...coverage.words,...coverage.independentWords]) if (!known.has(id)) errors.push(`Coverage: missing word ${id}`);
    for (const [id,slot,value] of coverage.forms) if (!declaredForms.has(formKey(id,slot,value))) errors.push(`Coverage: missing explicit form ${id} ${slot} ${value}`);
    for (const pair of coverage.contractions) if (!declaredContractions.has(pairKey(pair))) errors.push(`Coverage: missing contraction ${pair.join(' / ')}`);
    for (const [id] of coverage.senses) if (!plan.lessons.some(l=>(l.senses||[]).some(([s])=>s===id))) errors.push(`Coverage: missing sense ${id}`);
    for (const id of coverage.topics) if (!coveredTopics.has(id)) errors.push(`Coverage: missing topic ${id}`);
    for (const [phrase] of coverage.expressions||[]) if (!expressions.has(normalize(phrase))) errors.push(`Coverage: missing expression ${phrase}`);
  }
  return {errors,lessons,introductions:Object.fromEntries(known),rules:Object.fromEntries(rules)};
}
