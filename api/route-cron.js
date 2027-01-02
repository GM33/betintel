// api/route-cron.js — grouped Vercel function (Hobby 12-function limit).
// Public URLs are preserved by rewrites in vercel.json; handlers live
// in api/_lib/handlers/ so they are not deployed as separate functions.
'use strict';

const { dispatch } = require('./_lib/dispatch');

module.exports = dispatch({
  'mlb-cron': () => require('./_lib/handlers/mlb-cron'),
  'nba-cron': () => require('./_lib/handlers/nba-cron'),
  'wnba-cron': () => require('./_lib/handlers/wnba-cron'),
  'nba-resolve': () => require('./_lib/handlers/nba-resolve'),
  'wnba-resolve': () => require('./_lib/handlers/wnba-resolve'),
});
