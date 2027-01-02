// js/props.js — BetIntel PropCard renderer (vanilla JS)
(function () {
  'use strict';

  const POLL_MS = 5 * 60 * 1000; // 5 minutes
  const CONF_COLORS = { Strong: '#4ade80', Value: '#fde047', Marginal: '#fdba74', 'No Edge': '#d1d5db' };
  const CONF_BORDER = { Strong: '#16a34a', Value: '#ca8a04', Marginal: '#ea580c', 'No Edge': '#4b5563' };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function signed(v) {
    const n = typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);
    if (!isFinite(n) || n === 0) return '—';   // zero or non numeric is not a price
    return (n > 0 ? '+' : '') + n;
  }

  function getUserTier() {
    try { return JSON.parse(localStorage.getItem('bi_user') || '{}').tier || 'free'; } catch { return 'free'; }
  }

  function renderUpgradeModal() {
    const existing = document.getElementById('bi-upgrade-modal');
    if (existing) { existing.style.display = 'flex'; return; }
    const modal = document.createElement('div');
    modal.id = 'bi-upgrade-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.75);display:flex;align-items:center;justify-content:center;z-index:9999;';
    modal.innerHTML = `
      <div style="background:#111827;border:1px solid #374151;border-radius:12px;padding:32px;max-width:420px;width:90%;text-align:center;">
        <div style="font-size:2rem;margin-bottom:12px;">🔒</div>
        <h2 style="color:#f9fafb;font-size:1.25rem;font-weight:700;margin-bottom:8px;">Unlock All Props</h2>
        <p style="color:#d1d5db;font-size:0.9rem;margin-bottom:20px;">Only the free preview is shown right now. Paid pricing and checkout are not published yet.</p>
        <div style="display:flex;gap:12px;justify-content:center;">
          <button onclick="document.getElementById('bi-upgrade-modal').style.display='none'" style="background:#374151;color:#d1d5db;border:none;padding:10px 20px;border-radius:8px;cursor:pointer;font-size:0.875rem;">Maybe Later</button>
          <a href="#/pricing" style="background:#22c55e;color:#000;padding:10px 24px;border-radius:8px;text-decoration:none;font-weight:700;font-size:0.875rem;">Pricing status</a>
        </div>
      </div>`;
    modal.addEventListener('click', function(e) { if (e.target === modal) modal.style.display = 'none'; });
    document.body.appendChild(modal);
  }

  function renderPropCard(prop) {
    // Never invent a rating: a prop without one is shown as Unrated.
    const conf = prop.confidence || 'Unrated';
    const color = CONF_COLORS[conf] || '#6b7280';
    const border = CONF_BORDER[conf] || '#4b5563';
    const edgeNum = typeof prop.edge === 'number' && isFinite(prop.edge) ? prop.edge : null;
    const edge = edgeNum == null ? '—' : (edgeNum >= 0 ? '+' : '') + edgeNum.toFixed(1) + '%';
    const line = prop.line == null || prop.line === '' ? '—' : esc(prop.line);
    const signals = Array.isArray(prop.signals) ? prop.signals.slice(0, 3) : [];

    return `
      <div class="bi-prop-card" style="background:#1f2937;border-left:4px solid ${border};border-radius:8px;padding:16px;margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
          <div>
            <span style="color:#f9fafb;font-weight:700;font-size:1rem;">${esc(prop.pitcher || prop.player || '—')}</span>
            <span style="color:#d1d5db;font-size:0.8rem;margin-left:8px;">${esc(prop.matchup || '')}</span>
          </div>
          <span style="background:${color}20;color:${color};border:1px solid ${color}40;padding:2px 10px;border-radius:20px;font-size:0.75rem;font-weight:700;">${esc(conf)}</span>
        </div>
        <div style="display:flex;gap:16px;margin-bottom:10px;align-items:center;">
          <span style="color:#d1d5db;font-size:0.85rem;">Line: <strong style="color:#f9fafb;">${line}</strong></span>
          <span style="color:#d1d5db;font-size:0.85rem;">Edge: <strong style="color:${color};">${edge}</strong></span>
          <span style="color:#d1d5db;font-size:0.85rem;">Best Odds: <strong style="color:#f9fafb;">${signed(prop.best_odds)}</strong></span>
        </div>
        ${signals.length ? `<ul style="margin:0;padding-left:16px;">${signals.map(s => `<li style="color:#d1d5db;font-size:0.8rem;">${esc(s)}</li>`).join('')}</ul>` : ''}
      </div>`;
  }

  function renderLockedCard() {
    return `
      <div class="bi-prop-card bi-locked" style="background:#1f2937;border-left:4px solid #374151;border-radius:8px;padding:16px;margin-bottom:12px;opacity:0.5;cursor:pointer;position:relative;" onclick="window.BetIntel.showUpgrade()">
        <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(17,24,39,0.6);border-radius:8px;">
          <span style="color:#d1d5db;font-size:0.85rem;">🔒 Upgrade to unlock</span>
        </div>
        <div style="filter:blur(4px);pointer-events:none;">
          <div style="height:14px;background:#374151;border-radius:4px;width:60%;margin-bottom:8px;"></div>
          <div style="height:10px;background:#374151;border-radius:4px;width:40%;margin-bottom:8px;"></div>
          <div style="height:10px;background:#374151;border-radius:4px;width:80%;"></div>
        </div>
      </div>`;
  }

  function setPropsStatus(text) {
    const meta = document.getElementById('props-meta');
    if (meta) meta.textContent = text;
    const nav = document.getElementById('nav-props-status');
    if (nav) nav.textContent = /unavailable/i.test(text) ? 'Unavailable' : /no props/i.test(text) ? 'None today' : 'Live';
  }

  async function loadProps(container, sport, market) {
    setPropsStatus('MLB strikeout props · checking availability…');
    container.innerHTML = `<div style="color:#d1d5db;font-size:0.85rem;padding:16px;">Loading props…</div>`;

    try {
      const res = await fetch(`/api/props?sport=${encodeURIComponent(sport)}&market=${encodeURIComponent(market)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (!data || !Array.isArray(data.props)) throw new Error('unexpected format');
      if (!data.props.length) {
        setPropsStatus('MLB strikeout props · no props available right now');
        container.innerHTML = `<div style="color:#d1d5db;font-size:0.85rem;padding:16px;">No props available right now. This can mean no MLB games are scheduled or the props service returned an empty list.</div>`;
        return;
      }

      let html = data.props.map(renderPropCard).join('');

      if (data.locked) {
        const hiddenCount = Math.max(0, (Number(data.total) || 0) - (Number(data.visible) || 0));
        for (let i = 0; i < Math.min(hiddenCount, 3); i++) html += renderLockedCard();
        html += `<div style="text-align:center;margin-top:8px;">
          <button onclick="window.BetIntel.showUpgrade()" style="background:#22c55e;color:#000;border:none;padding:10px 24px;border-radius:8px;cursor:pointer;font-weight:700;font-size:0.875rem;">Unlock ${hiddenCount} More Props</button>
        </div>`;
      }

      const refreshed = data.meta?.refreshedAt ? new Date(data.meta.refreshedAt).toLocaleTimeString('en-US', {hour:'numeric',minute:'2-digit',timeZoneName:'short'}) : 'time unknown';
      setPropsStatus('MLB strikeout props · updated ' + refreshed);
      html += `<div style="color:#d1d5db;font-size:0.75rem;text-align:right;margin-top:8px;">Last updated: ${refreshed}</div>`;
      container.innerHTML = html;
    } catch (err) {
      setPropsStatus('MLB strikeout props · unavailable');
      container.innerHTML = `<div style="color:#fca5a5;font-size:0.85rem;padding:16px;">Props unavailable — retrying in 5 min. This is a service error, not a live feed.</div>`;
      console.error('[BetIntel props]', err);
    }
  }

  window.BetIntel = window.BetIntel || {};
  window.BetIntel.showUpgrade = renderUpgradeModal;
  window.BetIntel.initProps = function (containerId, sport = 'mlb', market = 'strikeouts') {
    const container = document.getElementById(containerId);
    if (!container) return;
    loadProps(container, sport, market);
    setInterval(() => loadProps(container, sport, market), POLL_MS);
  };
})();
