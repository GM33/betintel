// Offline: runs normalisePick and fetchPicks from index.html with a stubbed DOM and fetch.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const fn = (name) => html.match(new RegExp(`^(async )?function ${name}\\([\\s\\S]*?^}`, 'm'))[0];

test('MEDIUM and LOW confidence picks reach the grid', async () => {
  const picks = ['HIGH', 'MEDIUM', 'MED', 'LOW'].map(confidence => ({ confidence }));
  const run = new Function('fetch', 'document', `
    const CONFIG = { PICKS_ENDPOINTS: { baseball_mlb: '/p' }, RAILWAY_URL: '', FETCH_TIMEOUT_MS: 1000 };
    const SPORT_META = {}; let allPicksCache = []; let backendOnline = true;
    const renderPicksGrid = () => {};
    ${fn('normalisePick')}
    ${fn('fetchPicks')}
    return fetchPicks('baseball_mlb').then(() => allPicksCache.map(p => p.tier));
  `);
  const el = { style: {} };
  const tiers = await run(async () => ({ ok: true, json: async () => picks }), { getElementById: () => el });
  assert.deepStrictEqual(tiers.sort(), ['high', 'low', 'med', 'med']);
});
