const test = require('node:test');
const assert = require('node:assert');
const { hitRateByTier } = require('../api/_lib/backtest');

test('MEDIUM picks are counted in the MED calibration tier', () => {
  const picks = ['MEDIUM', 'MED'].map(confidence => ({ confidence, outcome: 'win', modelFairProb: 0.6 }));
  assert.strictEqual(hitRateByTier(picks).MED.bets, 2);
});
