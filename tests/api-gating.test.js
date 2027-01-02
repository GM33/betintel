// Offline: Supabase, the odds helper and fetch are stubbed. Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const Module = require('module');

const TIERS = { 'tok-pro': 'pro', 'tok-elite': 'elite' };
const supabase = {
  createClient: () => ({
    auth: {
      getUser: async (t) => (TIERS[t]
        ? { data: { user: { id: t } }, error: null }
        : { data: { user: null }, error: new Error('bad token') }),
    },
    from: () => ({ select: () => ({ eq: (_, id) => ({ single: async () => ({ data: { tier: TIERS[id] }, error: null }) }) }) }),
  }),
};
const odds = { isAllowedSport: () => true, fetchOdds: async () => ({ ok: true, data: [] }) };

const load = Module._load;
Module._load = function (request, ...rest) {
  if (request === '@supabase/supabase-js') return supabase;
  if (request === '../odds') return odds;
  return load.call(this, request, ...rest);
};
global.fetch = async () => ({ ok: true, json: async () => ({ props: Array.from({ length: 20 }, (_, i) => i) }) });

const props = require('../api/_lib/handlers/props');
const arb = require('../api/_lib/handlers/arb');

async function call(handler, { query = {}, token } = {}) {
  const res = {
    headers: {}, code: 200,
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.code = c; return this; },
    json(d) { this.body = d; return this; },
  };
  await handler({ method: 'GET', query, headers: token ? { authorization: `Bearer ${token}` } : {} }, res);
  return res;
}

test('props ignores a tier query parameter', async () => {
  const res = await call(props, { query: { tier: 'elite' } });
  assert.strictEqual(res.body.visible, 3);
  assert.match(res.headers['Cache-Control'], /^public/);
});

test('props tier comes from the verified token and is never publicly cached', async () => {
  for (const [token, visible] of [['tok-pro', 10], ['tok-elite', 20], ['forged', 3]]) {
    const res = await call(props, { token });
    assert.strictEqual(res.body.visible, visible, token);
    assert.strictEqual(res.headers['Cache-Control'], 'private, no-store');
    assert.strictEqual(res.headers.Vary, 'Authorization');
  }
});

test('gated arb responses are not publicly cached', async () => {
  const res = await call(arb, { token: 'tok-pro' });
  assert.strictEqual(res.code, 200);
  assert.strictEqual(res.headers['Cache-Control'], 'private, no-store');
});

test('root package.json declares the packages api/ requires', () => {
  const { dependencies } = require('../package.json');
  assert.ok(dependencies['@supabase/supabase-js'] && dependencies.stripe);
});
