import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { analyse, registry } from './engine.mjs';
const read = async name => JSON.parse(await fs.readFile(new URL(name, import.meta.url),'utf8'));
const original = await read('./plan.json');
const dictionary = registry(await read('./lexicon.json'),await read('./lexicon-extra.json'));
const changed = mutate => { const plan=structuredClone(original); mutate(plan); return analyse(plan,dictionary); };
const lesson = (p,id) => p.lessons.find(l=>l.id===id);
test('current plan is consistent',()=>assert.deepEqual(analyse(original,dictionary).errors,[]));
test('repeated word is rejected',()=>assert.ok(changed(p=>lesson(p,'articles').words.push('adjective:big')).errors.some(e=>e.includes('Repeated lexeme'))));
test('a future word in an anchor is rejected',()=>assert.ok(changed(p=>lesson(p,'be').examples.push('I have a phone.')).errors.some(e=>e.includes('Unknown in example'))));
test('irregular past is not opened by the regular rule',()=>assert.ok(changed(p=>lesson(p,'past-regular').examples.push('She went home.')).errors.some(e=>e.includes('went'))));
test('third forms are not all unlocked by passive',()=>assert.ok(changed(p=>lesson(p,'passive').examples.push('The fish was eaten.')).errors.some(e=>e.includes('eaten'))));
test('a dictionary form is not invented by suffix guessing',()=>assert.ok(changed(p=>lesson(p,'comparison').forms=[['adjective:good','comparative','gooder']]).errors.some(e=>e.includes('absent from dictionary'))));
test('derived forms must occur in the literal registry',()=>assert.ok(changed(p=>lesson(p,'teens').derived.push(['numeral:four','fourty'])).errors.some(e=>e.includes('literal registry'))));
test('future prerequisites are rejected',()=>assert.ok(changed(p=>lesson(p,'be').requires.push('perfect')).errors.some(e=>e.includes('Prerequisite'))));
test('unknown morphology gates are rejected',()=>assert.ok(changed(p=>lesson(p,'be').unlocks=['anything']).errors.some(e=>e.includes('Unknown morphology gate'))));
test('have got does not open free got',()=>assert.ok(changed(p=>lesson(p,'have-got').examples.push('I got a phone.')).errors.some(e=>e.includes('got'))));
test('fixed expressions cannot license arbitrary vocabulary',()=>assert.ok(changed(p=>lesson(p,'be').expressions=[['I invented a spaceship','test']]).errors.some(e=>e.includes('Unlicensed fixed expression'))));
test('contraction expansion cannot borrow future words',()=>assert.ok(changed(p=>lesson(p,'be-contractions').contractions.push(["I've",'I have'])).errors.some(e=>e.includes('Unknown contraction expansion'))));
test('new senses require familiar spellings',()=>assert.ok(changed(p=>lesson(p,'be').senses=[['verb:watch','test']]).errors.some(e=>e.includes('familiar spelling'))));
test('possessive forms require the rule',()=>assert.ok(changed(p=>lesson(p,'have').examples.push("My mother's phone is here.")).errors.some(e=>e.includes("mother's"))));
test('same spelling retains distinct dated slots',()=>{ const result=analyse(original,dictionary); const row=result.lessons.find(l=>l.id==='past-continuous'); const forms=row.vocabulary.cumulative.filter(r=>r.lexeme==='verb:read'&&r.surface==='read'); assert.ok(forms.some(f=>f.slot==='base')); assert.ok(forms.some(f=>f.slot==='past'&&f.introducedAt===row.number)); });
test('object pronoun forms are not retroactively dated to subject pronouns',()=>{const result=analyse(original,dictionary); const row=result.lessons.find(l=>l.id==='object-pronouns'); assert.ok(!row.vocabulary.before.some(f=>f.lexeme==='pronoun:I'&&f.surface==='me')); assert.ok(row.vocabulary.added.some(f=>f.surface==='me'&&f.introducedAt===row.number));});
test('early explicit past or participle is rejected',()=>{assert.ok(changed(p=>lesson(p,'present').forms=[['verb:go','past','went']]).errors.some(e=>e.includes('Past form before'))); assert.ok(changed(p=>lesson(p,'present').forms=[['verb:go','participle.past','gone']]).errors.some(e=>e.includes('Participle before')));});
test('regular ordinals open only after their rule',()=>{
  const states=analyse(original,dictionary).lessons;
  const row=states.find(l=>l.id==='ordinals');
  for(const word of ['eleventh','seventeenth','thirtieth','millionth']) {
    assert.ok(!row.vocabulary.before.some(f=>f.surface===word));
    assert.ok(row.vocabulary.added.some(f=>f.surface===word));
  }
  assert.ok(!changed(p=>lesson(p,'ordinals').examples.push('This is the seventeenth day.')).errors.length);
});
test('a phrase does not license its unknown words separately',()=>{
  const plan={lessons:[{id:'sample',words:['pronoun:no one'],examples:['One.']}]};
  const dict={'pronoun:no one':{headword:'no one',partOfSpeech:'pronoun',forms:{base:['no one']},irregular:[]}};
  assert.ok(analyse(plan,dict).errors.some(e=>e.includes('Unknown in example: one')));
  plan.lessons[0].examples=['No one.'];
  assert.deepEqual(analyse(plan,dict).errors,[]);
});
