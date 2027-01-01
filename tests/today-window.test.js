const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const src = html.match(/^function isToday\([\s\S]*?^}/m)[0];

test('a game that started before midnight stays listed for four hours', () => {
  const now = new Date(2027, 0, 2, 0, 30).getTime();
  class FakeDate extends Date {
    constructor(...a) { super(...(a.length ? a : [now])); }
  }
  const isToday = new Function('Date', `${src} return isToday;`)(FakeDate);
  assert.strictEqual(isToday(new Date(2027, 0, 1, 23, 0).getTime()), true);
  assert.strictEqual(isToday(new Date(2027, 0, 1, 19, 0).getTime()), false);
  assert.strictEqual(isToday(new Date(2027, 0, 2, 19, 0).getTime()), true);
});
