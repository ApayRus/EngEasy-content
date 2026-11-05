import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReview } from './review.mjs';

const lesson = { number: 4, title: '4. It is a book.', rows: 3, file: 'content/pages/1-course/4-articles/en.md', content: '# 4. It is a book.\n\n## New words {new|article}\n\na\nan\n\n## Practice\n\nIt is a book.\n' };

test('review preserves separate numbered rows and hides storage markers', () => {
  const html = buildReview([lesson]);
  assert.equal((html.match(/class="phrase"/g) || []).length, lesson.rows);
  assert.ok(!html.includes('{new'));
  assert.ok(html.includes('id="lesson-4" open'));
  assert.ok(html.includes('3 строк'));
});
test('review retains blank-line groups for dialogues', () => {
  const html = buildReview([{ ...lesson, content: '# Title\n\nIs it a book?\nYes, it is.\n\nIt is nice.\n' }]);
  assert.equal((html.match(/class="group"/g) || []).length, 2);
  assert.equal((html.match(/class="phrase"/g) || []).length, 3);
});
test('review escapes titles and phrases rather than interpreting inline HTML', () => {
  const html = buildReview([{ ...lesson, title: '<script>bad</script>', content: '# Title\n\nI < you.\n' }]);
  assert.ok(html.includes('&lt;script&gt;bad&lt;/script&gt;'));
  assert.ok(html.includes('I &lt; you.'));
  assert.ok(!html.includes('<script>'));
});
test('review rejects unexpected Markdown blocks', () => {
  assert.throws(() => buildReview([{ ...lesson, content: '# Title\n\n```js\nbad()\n```\n' }]), /Unexpected lesson block/);
});
