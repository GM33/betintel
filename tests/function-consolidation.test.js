// Vercel Hobby allows 12 serverless functions per deployment. Handlers live
// in api/_lib/handlers/ behind grouped route-*.js dispatchers; vercel.json
// rewrites keep every public /api/<name> URL working.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const apiFiles = fs.readdirSync(path.join(root, 'api')).filter((f) => f.endsWith('.js'));
const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
test('deployment stays within the 12-function Hobby limit', () => {
  assert.ok(apiFiles.length <= 12, `api/*.js = ${apiFiles.length}: ${apiFiles.join(', ')}`);
  assert.ok(apiFiles.includes('webhook.js'), 'Stripe webhook stays separate for raw-body verification');
});
test('every grouped handler has a public rewrite and vice versa', () => {
  const handlers = fs.readdirSync(path.join(root, 'api/_lib/handlers'))
    .filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3));
  const rewritten = vercel.rewrites
    .filter((r) => r.source.startsWith('/api/') && !r.source.includes('/', 5))
    .map((r) => r.source.slice(5));
  for (const h of handlers) assert.ok(rewritten.includes(h), `missing rewrite for /api/${h}`);
  for (const r of rewritten) assert.ok(handlers.includes(r) || r === 'props-mlb', `rewrite /api/${r} has no handler`);
  for (const r of vercel.rewrites) {
    const dest = r.destination.split('?')[0];
    if (dest.startsWith('/api/')) assert.ok(apiFiles.includes(dest.slice(5) + '.js'), `rewrite target ${dest} is not a function`);
  }
});
test('dispatch strips __route, preserves query, and 404s unknown routes', async () => {
  const { dispatch } = require('../api/_lib/dispatch');
  let seen;
  const handler = dispatch({ demo: () => async (req, res) => { seen = req; return res.status(200).json({}); } });
  const res = { code: 0, status(c) { this.code = c; return this; }, json(d) { this.body = d; return this; } };
  await handler({ method: 'GET', query: { __route: 'demo', sport: 'mlb' }, headers: {} }, res);
  assert.strictEqual(res.code, 200);
  assert.deepStrictEqual(seen.query, { sport: 'mlb' });
  assert.strictEqual(seen.url, '/api/demo');
  await handler({ method: 'GET', query: { __route: 'nope' }, headers: {} }, res);
  assert.strictEqual(res.code, 404);
});
