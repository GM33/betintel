// api/route-core.js — grouped Vercel function (Hobby 12-function limit).
// Public URLs are preserved by rewrites in vercel.json; handlers live
// in api/_lib/handlers/ so they are not deployed as separate functions.
'use strict';

const { dispatch } = require('./_lib/dispatch');

module.exports = dispatch({
  'index': () => require('./_lib/handlers/index'),
  'health': () => require('./_lib/handlers/health'),
  'nba-health': () => require('./_lib/handlers/nba-health'),
  'sports': () => require('./_lib/handlers/sports'),
  'checkout': () => require('./_lib/handlers/checkout'),
  'railway-events': () => require('./_lib/handlers/railway-events'),
  'event-odds': () => require('./_lib/handlers/event-odds'),
});
