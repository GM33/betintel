// api/props.js — proxy to the Railway props endpoint
'use strict';

const RAILWAY_URL =
  process.env.RAILWAY_BACKEND_URL || 'https://betintel-production-a550.up.railway.app';

// Extend this list as the backend adds markets.
const ALLOWED = new Set(['mlb/strikeouts']);

// Everyone gets the free limit until tier is verified server-side (see api/arb.js).
const FREE_LIMIT = 3;

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  const sport = String(req.query.sport || 'mlb');
  const market = String(req.query.market || 'strikeouts');
  if (!ALLOWED.has(`${sport}/${market}`)) {
    return res.status(400).json({ error: 'unsupported_sport_or_market' });
  }

  try {
    const upstream = await fetch(`${RAILWAY_URL}/props/${sport}/${market}`, {
      headers: { 'x-internal-key': process.env.INTERNAL_CRON_SECRET || '' },
      signal: AbortSignal.timeout(8000),
    });

    if (!upstream.ok) {
      console.error('[props] upstream status', upstream.status);
      res.setHeader('Cache-Control', 'no-store');
      return res.status(502).json({ error: 'upstream_error', status: upstream.status });
    }

    const data = await upstream.json();
    const props = Array.isArray(data?.props) ? data.props : [];
    const visible = props.slice(0, FREE_LIMIT);

    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=60');
    return res.status(200).json({
      props: visible,
      locked: props.length > visible.length,
      total: props.length,
      visible: visible.length,
      meta: { sport, market, userTier: 'free', refreshedAt: data?.refreshedAt || null },
    });
  } catch (err) {
    console.error('[props] upstream fetch failed:', err.message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json({ error: 'service_unavailable' });
  }
};
