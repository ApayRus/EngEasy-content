import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {analyse} from './engine.mjs';
const read=n=>JSON.parse(fs.readFileSync(new URL(n,import.meta.url),'utf8'));
const dictionary=read('lexicon.json').entries, derivations=read('derivations.json').entries;
const lesson=(id,changes={})=>({id,title:'I am big: пример',focus:'Одна речевая задача',summary:'Понятное правило',requires:[],rules:[{id:`rule.${id}`,explanation:'Объяснение'}],words:[],forms:[],contractions:[],senses:[],derived:[],unlocks:[],expressions:[],examples:['I am big.','I am small.','I am big.','I am small.'],practiceGoal:'Применить правило',review:[],covers:[],...changes});
const first=()=>lesson('be',{words:['pronoun:I','verbBe:be','adjective:big','adjective:small'],forms:[['verbBe:be','present.singular.first','am']]});
const run=lessons=>analyse({lessons},dictionary,derivations);
test('literal forms and prerequisites allow a coherent start',()=>assert.deepEqual(run([first()]).errors,[]));
test('a future independent word is rejected even if it is a transparent compound',()=>{
  const l=first();l.examples[0]='Someone is big.';
  assert(run([l]).errors.some(e=>e.includes('someone')));
});
test('derivational gates cannot silently open independent words',()=>{
  const l=first();l.unlocks=['adjective.adverb'];
  assert(run([l]).errors.some(e=>e.includes('Unsupported productive gate')));
});
test('derived words are licensed literally from a familiar base',()=>{
  const l=first();l.words.push('adjective:slow');l.derived=[['adjective:slow','slowly']];
  assert.deepEqual(run([l]).errors,[]);
  l.derived=[['adjective:slow','slowful']];
  assert(run([l]).errors.some(e=>e.includes('Not a literal derivation')));
});
test('predictable derivations are visible but do not inflate the unrelated-word budget',()=>{
  const l=first();l.words.push('adjective:slow','adjective:quick','adjective:quiet','adjective:careful','adjective:polite','adjective:gentle');
  l.derived=[['adjective:slow','slowly'],['adjective:quick','quickly'],['adjective:quiet','quietly'],['adjective:careful','carefully'],['adjective:polite','politely'],['adjective:gentle','gently']];
  const r=run([l]);assert.deepEqual(r.errors,[]);assert.equal(r.lessons[0].counts.wordBudget,10);assert.equal(r.lessons[0].counts.derived,6);
});
test('derived output cannot be counted again as a fresh word',()=>{
  const a=first();a.words.push('adjective:slow');a.derived=[['adjective:slow','slowly']];
  const b=lesson('again',{words:['adverb:slowly'],requires:['be']});
  assert(run([a,b]).errors.some(e=>e.includes('Word already introduced')));
});
test('new roles require an already familiar spelling',()=>{
  const l=first();l.senses=[['noun:help','помощь']];
  assert(run([l]).errors.some(e=>e.includes('without familiar spelling')));
});
test('future dependencies and review targets are rejected',()=>{
  const l=first();l.review=['later'];
  assert(run([l]).errors.some(e=>e.includes('Future or missing')));
});
test('an unlocked regular past does not open an irregular past',()=>{
  const l=first();l.words.push('verb:go');l.unlocks=['verb.past.regular'];l.examples[0]='I went.';
  assert(run([l]).errors.some(e=>e.includes('went')));
});
test('past and participle are separately dated despite identical spellings',()=>{
  const l=first();l.words.push('verb:have');l.forms.push(['verb:have','past','had']);
  const r=run([l]);assert.deepEqual(r.errors,[]);
  assert(!r.lessons[0].added.some(f=>f.lexeme==='verb:have'&&f.slot==='participle.past'));
});
test('f/v plural exceptions are explicitly introduced',()=>{
  const l=first();l.words.push('noun:shelf');l.unlocks=['noun.plural'];l.examples[0]='shelves';
  assert(run([l]).errors.some(e=>e.includes('shelves')));
  l.forms.push(['noun:shelf','plural','shelves']);assert.deepEqual(run([l]).errors,[]);
});
test('unknown words in displayed titles also fail',()=>{
  const l=first();l.title='I am famous: пример';
  assert(run([l]).errors.some(e=>e.includes('Unknown in title')));
});
test('coverage cannot silently omit an original topic or word',()=>{
  const r=analyse({lessons:[first()]},dictionary,derivations,{words:['verb:go'],independentWords:[],forms:[],contractions:[],senses:[],topics:['past'],expressions:[]});
  assert(r.errors.some(e=>e==='Coverage: missing word verb:go'));assert(r.errors.some(e=>e==='Coverage: missing topic past'));
});
test('have-got questions and short forms do not open the free past got',()=>{
  const l=first();
  l.words.push('pronoun:you','pronoun:she','noun:teacher','verb:have','verb:get','noun:book');
  l.forms.push(['verb:have','present.singular.third','has'],['pronoun:I','possessiveAdjective','my'],['pronoun:you','possessiveAdjective','your']);
  l.contractions=[["she's",'she has']];l.note='A related test vocabulary group within the allowed maximum.';
  l.expressions=[['have got','possession'],['has got','possession']];
  l.examples=['Have you got my book?','Has your teacher got my book?',"She's got my book.",'I have got your book.'];
  assert.deepEqual(run([l]).errors,[]);
  l.examples[3]='I got your book.';
  assert(run([l]).errors.some(e=>e.includes('Unknown in example: got')));
});
