import fs from 'node:fs';
import {analyse} from './engine.mjs';
const read = name => JSON.parse(fs.readFileSync(new URL(name,import.meta.url),'utf8'));
const plan=read('plan.json');
const result=analyse(plan,read('lexicon.json').entries,read('derivations.json').entries,read('coverage.json'));
if(result.errors.length){console.error(result.errors.join('\n'));process.exitCode=1;}
else console.log(`PASS: ${result.lessons.length} lessons, ${plan.lessons.reduce((n,l)=>n+l.examples.length,0)} diagnostic lines; literal vocabulary, dated forms, topic/material coverage and dependency order verified. Derivations shown separately, not weighted as unrelated words.`);
