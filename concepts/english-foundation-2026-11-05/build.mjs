import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {analyse} from './engine.mjs';
const root=new URL('./',import.meta.url);
const read=n=>fs.readFileSync(new URL(n,root),'utf8');
const json=n=>JSON.parse(read(n));
const plan=json('plan.json'),dictionary=json('lexicon.json').entries;
const result=analyse(plan,dictionary,json('derivations.json').entries,json('coverage.json'));
if(result.errors.length)throw new Error(result.errors.join('\n'));
const checking=process.argv.includes('--check');
if(process.argv.slice(2).some(a=>a!=='--check'))throw new Error('Only --check is supported');
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const head=id=>dictionary[id]?.headword||id;
const numbers=Object.fromEntries(plan.lessons.map((l,i)=>[l.id,i+1]));
const title=id=>`${numbers[id]}. ${plan.lessons[numbers[id]-1]?.title||id}`;
const text=[`${plan.title} — ${plan.lessons.length} уроков`, `Новая редакция ${plan.date}. План ещё не заменяет тексты опубликованных уроков.`, '', ...plan.principles.map(p=>`• ${p}`),''];
const cards=[];
for(const [i,l] of plan.lessons.entries()){
  const c=result.lessons[i].counts;
  const forms=l.forms.map(([id,,v])=>`${head(id)} → ${v}`);
  const derived=(l.derived||[]).map(([id,v])=>`${head(id)} → ${v}`);
  const shorts=l.contractions.map(([s,f])=>`${s} = ${f}`);
  const senses=l.senses.map(([id,s])=>`${head(id)}: ${s}`);
  const count=`Новые слова: ${c.words}; формы: ${c.explicitFormEntries}; по правилу: ${c.derived}; сокращения: ${c.contractions}; новые значения: ${c.senses}.`;
  text.push(`${i+1}. ${l.title}`,`Задача: ${l.focus}`,l.summary,count,`Слова: ${l.words.map(head).join(', ')||'нет новой пачки слов'}`);
  for(const [label,list] of [['Формы',forms],['Образование по правилу',derived],['Сокращения',shorts],['Новые значения',senses]])if(list.length)text.push(`${label}: ${list.join('; ')}`);
  text.push('Объяснение:',...l.rules.map(r=>`  ${r.explanation}`),'Опорные фразы:',...l.examples.map(s=>`  ${s}`),`Практика: ${l.practiceGoal}`,`Опоры: ${l.requires.map(title).join('; ')||'начало курса'}`,`Повторение: ${l.review.map(title).join('; ')||'начало курса'}`);
  if(l.note)text.push(`Редакторская заметка: ${l.note}`);
  text.push('');
  const list=(label,items)=>items.length?`<p><b>${escape(label)}:</b> ${items.map(escape).join('; ')}</p>`:'';
  cards.push(`<article id="lesson-${i+1}" data-search="${escape([i+1,l.title,l.focus,...l.words.map(head),...derived,...forms,...shorts].join(' ').toLowerCase())}"><div class="number">${i+1}</div><div><h2>${escape(l.title)}</h2><p class="focus">${escape(l.focus)}</p><p>${escape(l.summary)}</p><p class="counts">${escape(count)}</p>${list('Слова',l.words.map(head))}${list('Формы',forms)}${list('По правилу',derived)}${list('Сокращения',shorts)}${list('Новые значения',senses)}<details><summary>Объяснение, примеры и опоры</summary><ul>${l.rules.map(r=>`<li>${escape(r.explanation)}</li>`).join('')}</ul><ol class="examples" lang="en">${l.examples.map(s=>`<li>${escape(s)}</li>`).join('')}</ol><p><b>Практика:</b> ${escape(l.practiceGoal)}</p>${list('Опоры',l.requires.map(title))}${list('Повторение',l.review.map(title))}${l.note?`<p class="note">${escape(l.note)}</p>`:''}</details></div></article>`);
}
const html=`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(plan.title)}</title><style>
*{box-sizing:border-box}body{margin:0;background:#f4f6fa;color:#1b2638;font:17px/1.55 system-ui,sans-serif}main{max-width:1040px;margin:auto;padding:40px 22px 80px}h1{font-size:clamp(27px,4vw,40px);line-height:1.2;margin:12px 0}h2{font-size:21px;line-height:1.35;margin:0 0 8px}p{margin:10px 0}.intro{color:#526174}.badge{color:#444bc2;font-weight:700}.toolbar{position:sticky;top:0;background:#f4f6faf2;padding:12px 0;z-index:1}label{display:block;font-size:14px}input{font:inherit;width:100%;padding:12px;border:1px solid #b9c5da;border-radius:10px}article{display:grid;grid-template-columns:44px 1fr;gap:16px;background:white;border:1px solid #dfe5ed;border-radius:16px;padding:24px;margin:16px 0}.number{background:#eceeff;color:#444bc2;border-radius:10px;height:36px;display:grid;place-items:center;font-weight:700}.focus{font-weight:600}.counts{font-size:14px;color:#526174}.note{font-size:15px;color:#526174}summary{cursor:pointer;color:#444bc2;padding:10px 0}li{margin:5px 0}.examples{background:#f6f7fb;border-radius:10px;padding:14px 14px 14px 38px}article[hidden]{display:none}@media(max-width:550px){main{padding:24px 12px}article{padding:16px;grid-template-columns:30px 1fr;gap:10px}h2{font-size:18px}}
</style><main><span class="badge">Новый план · ${plan.lessons.length} уроков</span><h1>${escape(plan.title)}</h1><p class="intro">Редакция ${escape(plan.date)}. Это новый план для подготовки уроков; текущие страницы курса пока содержат прежние тексты.</p><details><summary>Принципы построения</summary><ul>${plan.principles.map(p=>`<li>${escape(p)}</li>`).join('')}</ul></details><div class="toolbar"><label for="search">Найти тему или слово</label><input id="search" type="search" placeholder="Например: nobody, вопросы, числа"></div><section>${cards.join('\n')}</section></main><script>document.getElementById('search').addEventListener('input',e=>{const q=e.target.value.toLowerCase().trim();for(const card of document.querySelectorAll('article'))card.hidden=!card.dataset.search.includes(q)});</script></html>`;
const hashes=Object.fromEntries(['plan.json','lexicon.json','derivations.json','coverage.json','engine.mjs','build.mjs'].map(name=>[name,createHash('sha256').update(read(name)).digest('hex')]));
const stats={date:plan.date,lessons:plan.lessons.length,examples:plan.lessons.reduce((s,l)=>s+l.examples.length,0),totals:result.lessons.reduce((a,l)=>{for(const k of ['words','explicitFormEntries','derived','contractions','senses'])a[k]=(a[k]||0)+l.counts[k];return a;},{}),checks:['literal known vocabulary in every diagnostic line and English title','dated literal forms','explicit predictable derivations from familiar bases','no duplicate introductions','earlier prerequisites and review targets','coverage of prior words, forms, contraction pairs, senses and topics'],limits:['No syntactic parser: word roles and teaching order also received manual editorial review.','Counts describe material; they do not measure student difficulty or mastery.','Diagnostic lines are not complete authored lessons.'],hashes};
const outputs={'plan.txt':text.join('\n'),'course.html':html,'verification.json':JSON.stringify(stats,null,2)+'\n','states.json':JSON.stringify({lessons:result.lessons,introductions:result.introductions,rules:result.rules},null,2)+'\n'};
for(const [name,value]of Object.entries(outputs)){
  if(checking){if(!fs.existsSync(new URL(name,root))||read(name)!==value)throw new Error(`Stale ${name}`);}
  else fs.writeFileSync(new URL(name,root),value);
}
console.log(`${checking?'Verified':'Generated'} new plan: ${plan.lessons.length} lessons, ${stats.examples} diagnostic lines, four isolated views.`);
