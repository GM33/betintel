// api/_lib/dispatch.js — shared router for grouped Vercel functions.
// vercel.json rewrites each public /api/<name> URL to its group function
// with ?__route=<name>. Handlers are lazy-required so one route's broken
// optional dependency cannot break the rest of the group.
'use strict';

function dispatch(routes) {
  return async function handler(req, res) {
    const name = req.query && req.query.__route;
    const entry = name && routes[name];
    if (!entry) {
      return res.status(404).json({ error: 'Unknown API route.' });
    }
    const load = typeof entry === 'function' ? entry : entry.load;
    req.query = { ...(req.query || {}) };
    delete req.query.__route;
    if (entry.defaults) {
      for (const [k, v] of Object.entries(entry.defaults)) {
        if (req.query[k] === undefined) req.query[k] = v;
      }
    }
    req.url = '/api/' + name;
    return load()(req, res);
  };
}

module.exports = { dispatch };
