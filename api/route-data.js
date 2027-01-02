// api/route-data.js — grouped Vercel function (Hobby 12-function limit).
// Public URLs are preserved by rewrites in vercel.json; handlers live
// in api/_lib/handlers/ so they are not deployed as separate functions.
'use strict';

const { dispatch } = require('./_lib/dispatch');

module.exports = dispatch({
  'odds': () => require('./_lib/handlers/odds'),
  'news': () => require('./_lib/handlers/news'),
  'calibration': () => require('./_lib/handlers/calibration'),
  'clv': () => require('./_lib/handlers/clv'),
  'picks-log': () => require('./_lib/handlers/picks-log'),
  'nba-validation': () => require('./_lib/handlers/nba-validation'),
});
