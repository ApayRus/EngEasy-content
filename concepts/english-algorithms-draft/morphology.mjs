export const irregularVerbs = {
  be: ['was were', 'been'], have: ['had', 'had'], do: ['did', 'done'],
  go: ['went', 'gone'], come: ['came', 'come'], get: ['got', 'got'],
  make: ['made', 'made'], say: ['said', 'said'], tell: ['told', 'told'],
  see: ['saw', 'seen'], know: ['knew', 'known'], think: ['thought', 'thought'],
  find: ['found', 'found'], give: ['gave', 'given'], take: ['took', 'taken'],
  read: ['read', 'read'], write: ['wrote', 'written'], hear: ['heard', 'heard'],
  meet: ['met', 'met'], understand: ['understood', 'understood'],
  eat: ['ate', 'eaten'], drink: ['drank', 'drunk'], sleep: ['slept', 'slept'],
  sit: ['sat', 'sat'], stand: ['stood', 'stood'], run: ['ran', 'run'],
  swim: ['swam', 'swum'], sing: ['sang', 'sung'], draw: ['drew', 'drawn'],
  speak: ['spoke', 'spoken'], wear: ['wore', 'worn'], catch: ['caught', 'caught'],
  buy: ['bought', 'bought'], bring: ['brought', 'brought'], leave: ['left', 'left'],
  lose: ['lost', 'lost'], forget: ['forgot', 'forgotten'], break: ['broke', 'broken'],
  fall: ['fell', 'fallen'], win: ['won', 'won'], cut: ['cut', 'cut'],
  pay: ['paid', 'paid'], cost: ['cost', 'cost'], send: ['sent', 'sent'],
  keep: ['kept', 'kept'], mean: ['meant', 'meant'], feel: ['felt', 'felt'],
  build: ['built', 'built'], grow: ['grew', 'grown'], sell: ['sold', 'sold'],
  throw: ['threw', 'thrown'], drive: ['drove', 'driven'], hold: ['held', 'held'],
  fly: ['flew', 'flown'], let: ['let', 'let'], hurt: ['hurt', 'hurt'],
  hit: ['hit', 'hit'], shake: ['shook', 'shaken'], reach: ['reached', 'reached'],
  teach: ['taught', 'taught'], choose: ['chose', 'chosen'], lend: ['lent', 'lent'],
  fight: ['fought', 'fought'], show: ['showed', 'shown'], put: ['put', 'put'],
  begin: ['began', 'begun'], become: ['became', 'become'], spend: ['spent', 'spent'],
};
const nounExceptions = {
  child: 'children', person: 'people', man: 'men', woman: 'women', foot: 'feet',
  tooth: 'teeth', mouse: 'mice', fish: 'fish', sheep: 'sheep', clothes: 'clothes',
};
const pluralSpelling = { shelf: 'shelves', knife: 'knives', leaf: 'leaves', life: 'lives', tomato: 'tomatoes', potato: 'potatoes' };
const massNouns = new Set('water milk tea coffee bread food rice soup cheese meat fruit butter chocolate sugar salt oil juice honey jam news information advice homework luggage furniture equipment traffic weather health fun paper wood plastic knowledge progress money music art nature'.split(' '));
const doubleEnding = new Set('stop plan drop rub clap nod skip fit chat jog tap hop zip hum drag grab hug slip snap trip'.split(' '));
const ingDouble = new Set([...doubleEnding, ...'run swim sit put get begin win hit cut let'.split(' ')]);
const comparatives = {
  big: 'bigger biggest', small: 'smaller smallest', long: 'longer longest', short: 'shorter shortest',
  hot: 'hotter hottest', cold: 'colder coldest', old: 'older oldest', new: 'newer newest',
  easy: 'easier easiest', heavy: 'heavier heaviest', nice: 'nicer nicest', happy: 'happier happiest',
  sad: 'sadder saddest', wet: 'wetter wettest', dry: 'drier driest', thin: 'thinner thinnest',
  fast: 'faster fastest', slow: 'slower slowest', wide: 'wider widest', light: 'lighter lightest',
  dark: 'darker darkest', full: 'fuller fullest', empty: 'emptier emptiest', deep: 'deeper deepest',
  hard: 'harder hardest', weak: 'weaker weakest', strong: 'stronger strongest', hungry: 'hungrier hungriest',
  cheap: 'cheaper cheapest', sweet: 'sweeter sweetest', warm: 'warmer warmest', cool: 'cooler coolest',
  young: 'younger youngest', tall: 'taller tallest', early: 'earlier earliest', late: 'later latest',
  thick: 'thicker thickest', high: 'higher highest', low: 'lower lowest', soft: 'softer softest',
  round: 'rounder roundest', straight: 'straighter straightest', flat: 'flatter flattest', clever: 'cleverer cleverest',
};
const comparisonExceptions = {
  good: 'better best', bad: 'worse worst', far: 'farther further farthest furthest',
  much: 'more most', many: 'more most', little: 'less least', old: 'elder eldest',
};
const ordinalExceptions = {
  one:'first', two:'second', three:'third', five:'fifth', eight:'eighth', nine:'ninth',
  twelve:'twelfth', twenty:'twentieth', thirty:'thirtieth', forty:'fortieth',
  fifty:'fiftieth', sixty:'sixtieth', seventy:'seventieth', eighty:'eightieth', ninety:'ninetieth',
};
const mannerForms = {
  good:'well', fast:'fast', hard:'hard', quiet:'quietly', slow:'slowly', careful:'carefully',
  quick:'quickly', sudden:'suddenly', polite:'politely', gentle:'gently', serious:'seriously',
  honest:'honestly', happy:'happily', bad:'badly', normal:'normally', simple:'simply',
  complete:'completely', usual:'usually', nice:'nicely', wrong:'wrongly',
};
export const normalize = word => word.normalize('NFKC').replace(/[\u2018\u2019\u02bc]/g, "'").trim().toLowerCase();
function plural(word) {
  if (pluralSpelling[word]) return pluralSpelling[word];
  if (/[^aeiou]y$/.test(word)) return word.slice(0,-1)+'ies';
  return word + (/(?:s|x|z|ch|sh)$/.test(word) ? 'es' : 's');
}
function third(word) {
  if (word === 'have') return 'has';
  if (word === 'do') return 'does';
  if (word === 'go') return 'goes';
  return plural(word);
}
function regularPast(word) {
  if (word.endsWith('e')) return word+'d';
  if (/[^aeiou]y$/.test(word)) return word.slice(0,-1)+'ied';
  return word+(doubleEnding.has(word)?word.at(-1):'')+'ed';
}
function ing(word) {
  if (word.endsWith('ie')) return word.slice(0,-2)+'ying';
  if (word.endsWith('e') && !/(?:ee|ye|oe)$/.test(word)) return word.slice(0,-1)+'ing';
  return word+(ingDouble.has(word)?word.at(-1):'')+'ing';
}

export function derivedNumerals(lexicon, knowledge) {
  const known = new Set([...lexicon].filter(([, classes]) => classes.has('numeral')).map(([word]) => word));
  const derived = new Map();
  const add = (base, headword, rule) => {
    derived.set(headword, { headword, base, rule, partOfSpeech: 'numeral' });
    known.add(headword);
  };
  if (knowledge.has('numeral.cardinal.teens')) {
    // Changed stems and spellings (thirteen, fifteen, eighteen) are memorised separately.
    for (const base of ['four', 'six', 'seven', 'nine']) if (known.has(base)) add(base, base+'teen', 'numeral.cardinal.teens');
  }
  if (knowledge.has('numeral.cardinal.tens')) {
    for (const base of ['thirteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']) {
      if (known.has(base)) add(base, base.slice(0, -4)+'ty', 'numeral.cardinal.tens');
    }
  }
  return derived;
}

export function derivedWords(lexicon, knowledge) {
  const result = derivedNumerals(lexicon, knowledge);
  if (knowledge.has('pronoun.indefinite.composition')) {
    for (const prefix of ['some', 'any', 'every', 'no']) {
      if (!lexicon.has(prefix)) continue;
      for (const suffix of ['one', 'body', 'thing', 'where']) {
        if (!lexicon.has(suffix) || (prefix === 'no' && suffix === 'one')) continue;
        const headword = prefix + suffix;
        result.set(headword, { headword, base: `${prefix} + ${suffix}`, rule: 'pronoun.indefinite.composition', partOfSpeech: suffix === 'where' ? 'adverb' : 'pronoun' });
      }
    }
  }
  if (knowledge.has('adverb.manner')) for (const [base, classes] of lexicon) {
    const headword = mannerForms[base];
    if (!classes.has('adjective') || !headword || headword === base || base === 'good') continue;
    result.set(headword, { headword, base, rule: 'adverb.manner', partOfSpeech: 'adverb' });
  }
  return result;
}

// This registry checks this draft's illustrations, not arbitrary English text.
export function allowedForms(lexicon, knowledge, explicit, options = {}) {
  const allowed = new Set(explicit);
  const add = value => value.split(/\s+/).forEach(form => allowed.add(normalize(form)));
  const effectiveLexicon = new Map(lexicon);
  for (const word of derivedWords(lexicon, knowledge).values()) {
    effectiveLexicon.set(word.headword, new Set([...(effectiveLexicon.get(word.headword) || []), word.partOfSpeech]));
  }
  for (const [word, classes] of effectiveLexicon) {
    add(word);
    if (classes.has('noun') && !massNouns.has(word)) {
      const irregular = nounExceptions[word];
      if (knowledge.has('noun.plural.regular') && !irregular) add(plural(word));
      if (knowledge.has('noun.plural.irregular') && irregular) add(irregular);
      if (knowledge.has('noun.possessive.singular')) add(word+"'s");
      if (knowledge.has('noun.possessive.plural')) {
        const p = irregular || plural(word);
        add(p + (p.endsWith('s') ? "'" : "'s"));
      }
    }
    if (classes.has('verb')) {
      if (knowledge.has('verb.present.third')) add(third(word));
      if (knowledge.has('verb.ing.formation')) add(ing(word));
      const special = irregularVerbs[word];
      if ((!options.explicitIrregular && knowledge.has('verb.past.irregular.statement')) || (!special && knowledge.has('verb.past.regular.statement'))) add(special?.[0] || regularPast(word));
      if (knowledge.has('verb.past.regular.statement') && special?.[0].endsWith('ed')) add(special[0]);
      if (knowledge.has('verb.participle.past') && (!special || !options.explicitIrregular)) add(special?.[1] || regularPast(word));
    }
    if (classes.has('verbBe')) {
      if (!options.explicitIrregular && knowledge.has('be.past')) add('was were');
      if (!options.explicitIrregular && knowledge.has('verb.participle.past')) add('been');
      if (knowledge.has('verb.ing.formation')) add('being');
    }
    if (classes.has('adjective') || classes.has('quantifier')) {
      if (knowledge.has('adjective.comparison.regular') && comparatives[word]) add(comparatives[word]);
      if (knowledge.has('adjective.comparison.irregular') && comparisonExceptions[word]) add(comparisonExceptions[word]);
      if (knowledge.has('adverb.manner') && classes.has('adjective')) {
        if (mannerForms[word] && (word !== 'good' || !options.explicitIrregular)) add(mannerForms[word]);
      }
    }
    const cardinal = /^(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion)$/;
    if (classes.has('numeral') && cardinal.test(word) && knowledge.has('numeral.ordinal')) {
      const lexicalException = ['one', 'two', 'three', 'five', 'eight', 'nine', 'twelve'].includes(word);
      if (!options.explicitIrregular || !lexicalException) add(ordinalExceptions[word] || word+'th');
    }
  }
  return allowed;
}
