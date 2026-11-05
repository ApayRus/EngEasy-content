import { readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultPlan = fileURLToPath(new URL('./plan.json', import.meta.url));
const categories = ['grammar', 'morphology'];
const partsOfSpeech = new Set([
  'pronoun', 'verbBe', 'adjective', 'contraction', 'interjection', 'particle',
  'article', 'noun', 'verb', 'demonstrative', 'conjunction', 'adverb', 'numeral',
  'questionWord', 'preposition', 'fixedAdverb', 'modalVerb', 'infinitiveMarker',
  'determiner', 'quantifier', 'degreeWord', 'phrase', 'construction',
]);

export function normalizeWord(value) {
  return value.normalize('NFKC').replace(/[\u2018\u2019\u02bc]/g, "'")
    .trim().replace(/\s+/g, ' ').toLowerCase();
}

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isText = value => typeof value === 'string' && value.trim().length > 0;

export function validatePlan(plan) {
  const errors = [];
  const warnings = [];
  const reportLessons = [];
  const result = () => ({
    errors, warnings,
    summary: {
      lessons: reportLessons.length,
      words: reportLessons.reduce((sum, lesson) => sum + lesson.words.added.length, 0),
      uniqueHeadwords: headwords.size,
      grammar: owners.grammar.size,
      morphology: owners.morphology.size,
    },
    lessons: reportLessons,
  });
  const owners = { grammar: new Map(), morphology: new Map() };
  const wordOwners = new Map();
  const headwords = new Set();
  const lessonIds = new Set();
  const stringList = (value, path) => {
    if (!Array.isArray(value)) {
      errors.push(`${path}: expected an array`);
      return [];
    }
    const seen = new Set();
    return value.filter(item => {
      if (!isText(item)) {
        errors.push(`${path}: expected nonempty strings`);
        return false;
      }
      if (seen.has(item)) errors.push(`${path}: repeated entry ${item}`);
      seen.add(item);
      return true;
    });
  };

  if (!isObject(plan)) {
    errors.push('Plan must be an object');
    return result();
  }
  if (plan.schemaVersion !== 1) errors.push('Unsupported schemaVersion');
  if (!isText(plan.title)) errors.push('title: expected nonempty text');
  for (const field of ['expectedLessons', 'targetWordsPerLesson', 'maxExplanationSeconds']) {
    if (!Number.isInteger(plan[field]) || plan[field] < 1) errors.push(`${field}: expected a positive integer`);
  }
  if (plan.maxExplanationSeconds > 120) errors.push('maxExplanationSeconds: maximum is 120, not a target duration');
  if (!Array.isArray(plan.lessons)) {
    errors.push('lessons: expected an array');
    return result();
  }
  if (plan.lessons.length !== plan.expectedLessons) {
    errors.push(`Expected ${plan.expectedLessons} lessons, found ${plan.lessons.length}`);
  }

  for (const [index, lesson] of plan.lessons.entries()) {
    const number = index + 1;
    const path = `Lesson ${number}`;
    if (!isObject(lesson)) {
      errors.push(`${path}: expected an object`);
      continue;
    }
    if (lesson.number !== number) errors.push(`${path}: number must equal its position`);
    if (!isText(lesson.id) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(lesson.id)) {
      errors.push(`${path}: invalid stable id`);
    } else {
      if (lessonIds.has(lesson.id)) errors.push(`${path}: duplicate id ${lesson.id}`);
      lessonIds.add(lesson.id);
    }
    for (const field of ['title', 'description']) {
      if (!isText(lesson[field])) errors.push(`${path}.${field}: expected nonempty text`);
    }
    const dependencies = new Set();
    const added = { grammar: [], morphology: [] };
    for (const category of categories) {
      const required = stringList(lesson.knowledge?.requires?.[category], `${path}.requires.${category}`);
      added[category] = stringList(lesson.knowledge?.added?.[category], `${path}.added.${category}`);
      for (const label of required) {
        const owner = owners[category].get(label);
        if (owner === undefined) errors.push(`${path}: ${category} dependency ${label} is not known before this lesson`);
        else dependencies.add(owner);
      }
      for (const label of added[category]) {
        if (owners[category].has(label)) errors.push(`${path}: ${category} ${label} was already introduced in lesson ${owners[category].get(label)}`);
      }
    }
    if (!added.grammar.length) errors.push(`${path}: declare a grammar focus`);
    const review = stringList(lesson.reviewWords, `${path}.reviewWords`);
    const reviewKeys = new Set();
    for (const word of review) {
      const key = normalizeWord(word);
      if (reviewKeys.has(key)) errors.push(`${path}: repeated review word ${word}`);
      reviewKeys.add(key);
      const owner = wordOwners.get(key);
      if (!owner) errors.push(`${path}: review word ${word} is not known before this lesson`);
      else dependencies.add(owner.number);
    }

    const words = Array.isArray(lesson.words) ? lesson.words : [];
    if (!Array.isArray(lesson.words)) errors.push(`${path}.words: expected an array`);
    if (!words.length) errors.push(`${path}: words cannot be empty`);
    if (words.length !== plan.targetWordsPerLesson) {
      const message = `${path}: ${words.length} words, target ${plan.targetWordsPerLesson}`;
      if (isText(lesson.wordCountReason)) warnings.push(`${message}; ${lesson.wordCountReason}`);
      else errors.push(`${message}; provide wordCountReason for an intentional exception`);
    }
    const wordList = [];
    for (const word of words) {
      if (!isObject(word) || !isText(word.headword)) {
        errors.push(`${path}: each word needs a nonempty headword`);
        continue;
      }
      if (!partsOfSpeech.has(word.partOfSpeech)) errors.push(`${path}: unknown partOfSpeech for ${word.headword}`);
      const variants = word.variants === undefined ? [] : stringList(word.variants, `${path}.${word.headword}.variants`);
      for (const surface of [word.headword, ...variants]) {
        const key = normalizeWord(surface);
        const previous = wordOwners.get(key);
        if (previous) {
          errors.push(`${path}: duplicate word/variant ${surface}; first declared as ${previous.headword} in lesson ${previous.number}`);
        } else wordOwners.set(key, { number, headword: word.headword });
      }
      headwords.add(normalizeWord(word.headword));
      wordList.push(word.headword);
    }
    for (const category of categories) {
      for (const label of added[category]) if (!owners[category].has(label)) owners[category].set(label, number);
    }
    reportLessons.push({
      number, id: lesson.id,
      dependsOnLessons: [...dependencies].sort((a, b) => a - b),
      words: { added: wordList, cumulativeCount: headwords.size },
      knowledge: {
        added,
        cumulative: Object.fromEntries(categories.map(category => [category, [...owners[category].keys()]])),
      },
    });
  }
  return result();
}

export function renderOverview(plan, report, sourceFile = 'plan.json') {
  if (report.errors.length) throw new Error('Cannot render an invalid plan');
  const lines = [
    '# English 101', '',
    'Концептуальный план: правило и новые слова, без упражнений. Действующий курс не заменяет.', '',
    `Количество уроков: ${report.summary.lessons}. Новых учебных единиц: ${report.summary.words}. Две минуты - верхняя граница объяснения, не обязательная длительность.`, '',
    'Сокращения и устойчивые сочетания считаются отдельными учебными единицами; это не число уникальных корней.', '',
    `Источник: [JSON](${encodeURIComponent(sourceFile)}). Редактировать источник, затем запускать проверку с параметром \`--write\`.`, '',
    'Принципы, ограничения проверки и порядок работы: [README.md](README.md).', '',
  ];
  for (const [index, lesson] of plan.lessons.entries()) {
    const derived = report.lessons[index];
    lines.push(`## ${lesson.number}. ${lesson.title}`, '', lesson.description, '',
      `**Новые слова:** ${lesson.words.map(word => word.headword).join(', ')}.`, '');
    if (lesson.reviewWords.length) lines.push(`**Повторяем:** ${lesson.reviewWords.join(', ')}.`, '');
    if (derived.dependsOnLessons.length) lines.push(`**Опирается на уроки:** ${derived.dependsOnLessons.join(', ')}.`, '');
    if (lesson.notes) lines.push(`**Граница материала:** ${lesson.notes}`, '');
  }
  return lines.join('\n');
}

export function generatedFiles(plan, report, sourceFile = 'plan.json') {
  if (report.errors.length) throw new Error('Cannot generate an invalid plan');
  return {
    'overview.md': renderOverview(plan, report, sourceFile),
    'knowledge-map.json': JSON.stringify({
      source: sourceFile, summary: report.summary, lessons: report.lessons,
    }, null, 2) + '\n',
  };
}

async function main(args) {
  let planPath = defaultPlan;
  let write = false;
  let checkGenerated = false;
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === '--write') write = true;
    else if (arg === '--check-generated') checkGenerated = true;
    else if (arg === '--plan' && args[index + 1] && !args[index + 1].startsWith('--')) planPath = resolve(args[++index]);
    else throw new Error(`Unknown or incomplete argument: ${arg}`);
  }
  if (write && checkGenerated) throw new Error('Use --write or --check-generated, not both');
  const plan = JSON.parse(await readFile(planPath, 'utf8'));
  const report = validatePlan(plan);
  for (const warning of report.warnings) console.warn(`WARNING: ${warning}`);
  if (report.errors.length) throw new Error(report.errors.join('\n'));
  if (write || checkGenerated) {
    const files = generatedFiles(plan, report, basename(planPath));
    for (const [name, content] of Object.entries(files)) {
      const destination = resolve(dirname(planPath), name);
      if (destination === resolve(planPath)) throw new Error(`Output would overwrite source: ${destination}`);
      if (write) await writeFile(destination, content, 'utf8');
      else if (await readFile(destination, 'utf8') !== content) throw new Error(`${name} is stale; run --write`);
    }
  }
  console.log(`OK: ${report.summary.lessons} lessons, ${report.summary.words} entries, ${report.summary.uniqueHeadwords} unique headwords; dependencies valid.`);
  if (write) console.log(`Generated overview.md and knowledge-map.json in ${dirname(planPath)}`);
  if (checkGenerated) console.log('Generated files are current.');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
