// api/props.js — Vercel serverless proxy to Railway props endpoint
const { createClient } = require('@supabase/supabase-js');

const RAILWAY_URL = process.env.RAILWAY_BACKEND_URL || 'https://betintel-production-a550.up.railway.app';

// Free tier sees top 3, pro sees top 10, elite sees all
const LIMITS = { free: 3, pro: 10, elite: Infinity };

// Same source of truth as api/arb.js: profiles.tier for a verified Supabase JWT.
// Anything that cannot be verified gets the free tier.
async function verifiedTier(authHeader) {
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) return 'free';

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return 'free';

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('tier')
      .eq('id', user.id)
      .single();
    if (profileError || !profile) return 'free';

    return Object.hasOwn(LIMITS, profile.tier) ? profile.tier : 'free';
  } catch (err) {
    console.error('[props] tier lookup failed:', err.message);
    return 'free';
  }
}

module.exports = async function handler(req, res) {
  const authHeader = req.headers['authorization'] || '';

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Vary', 'Authorization');
  res.setHeader('Cache-Control', authHeader
    ? 'private, no-store'
    : 'public, s-maxage=300, stale-while-revalidate=60');

  const { sport = 'mlb', market = 'strikeouts' } = req.query;
  const userTier = await verifiedTier(authHeader);

  try {
    const upstream = await fetch(
      `${RAILWAY_URL}/props/${encodeURIComponent(sport)}/${encodeURIComponent(market)}`,
      { headers: { 'x-internal-key': process.env.INTERNAL_CRON_SECRET || '' }, signal: AbortSignal.timeout(8000) }
    );

    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: 'upstream_error', status: upstream.status });
    }

    const data = await upstream.json();
    const props = Array.isArray(data.props) ? data.props : [];

    const limit = LIMITS[userTier];
    const visible = props.slice(0, limit);
    const locked = props.length > limit;

    return res.status(200).json({
      props: visible,
      locked,
      total: props.length,
      visible: visible.length,
      meta: { sport, market, userTier, refreshedAt: data.refreshedAt || new Date().toISOString() }
    });
  } catch (err) {
    console.error('[props] upstream fetch failed:', err.message);
    return res.status(503).json({ error: 'service_unavailable', message: err.message });
  }
}
