import { marked } from 'marked';

const escape = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function buildReview(lessons) {
  const count = lessons.length;
  const sections = lessons.map(lesson => {
    const body = marked.lexer(lesson.content).map(token => {
      if (token.type === 'space') return '';
      if (token.type === 'heading') {
        if (token.depth === 1) return '';
        return `<h3>${escape(token.text.replace(/\s*\{new(?:\|[^}]+)?\}/g, ''))}</h3>`;
      }
      if (token.type !== 'paragraph') throw new Error(`Unexpected lesson block: ${token.type}`);
      return `<div class="group">${token.text.split('\n').filter(s=>s.trim()).map(line=>`<div class="phrase" lang="en"><span>${escape(line)}</span></div>`).join('')}</div>`;
    }).join('\n');
    return `<details class="lesson" name="lesson" id="lesson-${lesson.number}"${lesson.number===4?' open':''}><summary><span lang="en">${escape(lesson.title)}</span><small>${lesson.rows} строк</small></summary><div class="lesson-body">${body}<p class="source"><a href="${escape(lesson.file)}">en.md</a></p></div></details>`;
  }).join('\n');
  return `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>EngEasy: английские уроки 1–${count}</title>
<style>
:root{font-family:Arial,sans-serif;color:#202823;background:#fff;line-height:1.6;letter-spacing:0}*{box-sizing:border-box}body{margin:0}main{max-width:900px;margin:auto;padding:32px 24px 64px}h1{font-size:26px;margin:0 0 24px;font-weight:600}h1 small{display:block;font-size:15px;color:#68736c;font-weight:400}summary{cursor:pointer;padding:18px 0;font-size:18px;font-weight:600;overflow-wrap:anywhere}summary small{display:block;margin-left:20px;color:#758077;font-size:13px;font-weight:400}.lesson{border-top:1px solid #dce3de}.lesson-body{counter-reset:phrase;padding:0 24px 24px}h3{font-size:16px;color:#486454;font-weight:600;margin:28px 0 12px}.group{margin:14px 0 22px}.phrase{counter-increment:phrase;display:grid;grid-template-columns:34px minmax(0,1fr);gap:12px;padding:3px 0;overflow-wrap:anywhere;font-size:18px}.phrase:before{content:counter(phrase);font-size:12px;color:#8a948d;padding-top:5px;text-align:right}.source{font-size:13px;margin:30px 0 0}a{color:#26714b}:focus-visible{outline:2px solid #26714b;outline-offset:4px}@media(max-width:600px){main{padding:20px 16px 40px}.lesson-body{padding:0 0 20px}.phrase{gap:10px;grid-template-columns:24px minmax(0,1fr)}summary{font-size:17px}h1{font-size:24px}}@media print{details>summary{list-style:none}details::details-content{display:block;content-visibility:visible}main{max-width:none}.source{display:none}}
</style></head><body><main><h1>EngEasy<small>Английские уроки 1–${count}</small></h1>${sections}</main></body></html>\n`;
}
