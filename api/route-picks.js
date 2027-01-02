// api/route-picks.js — grouped Vercel function (Hobby 12-function limit).
// Public URLs are preserved by rewrites in vercel.json; handlers live
// in api/_lib/handlers/ so they are not deployed as separate functions.
'use strict';

const { dispatch } = require('./_lib/dispatch');

module.exports = dispatch({
  'arb': () => require('./_lib/handlers/arb'),
  'props': () => require('./_lib/handlers/props'),
  'props-mlb': { load: () => require('./_lib/handlers/props'), defaults: {"sport": "mlb", "market": "strikeouts"} },
  'mlb-picks': () => require('./_lib/handlers/mlb-picks'),
  'nba-picks': () => require('./_lib/handlers/nba-picks'),
  'wnba-picks': () => require('./_lib/handlers/wnba-picks'),
  'tennis-picks': () => require('./_lib/handlers/tennis-picks'),
  'parlay-edge': () => require('./_lib/handlers/parlay-edge'),
});
