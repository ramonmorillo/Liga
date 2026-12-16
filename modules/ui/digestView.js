// Resumen de una fecha en la que el usuario NO juega (copa o competición europea): todos los partidos simulados,
// agrupados por torneo y ronda, con marcador y goleadores. Solo presentación: lee el archivo de partidos.
import { crestFor } from './bracketView.js';
import { escapeHtml } from './viewHelpers.js';

const scorers = (r) => {
  const by = (side) => Object.entries((r.goals || []).filter((g) => g.side === side && g.type !== 'ownGoal').reduce((acc, g) => {
    (acc[g.playerName] = acc[g.playerName] || []).push(`${g.minute}'`);
    return acc;
  }, {})).map(([name, mins]) => `${escapeHtml(name)} ${mins.join(' ')}`).join(', ');
  return [by('home'), by('away')];
};

export function digestRow(state, r) {
  const pens = r.penalties ? ` <small>(p. ${r.penalties.home}-${r.penalties.away})</small>` : '';
  const [h, a] = scorers(r);
  return `<li class="dg-row">
    <div class="dg-main"><span class="dg-team">${crestFor(state, r.homeTeamId, r.homeName)}${escapeHtml(r.homeName)}</span><strong>${r.homeGoals} - ${r.awayGoals}${pens}</strong><span class="dg-team away">${escapeHtml(r.awayName)}${crestFor(state, r.awayTeamId, r.awayName)}</span></div>
    ${h || a ? `<div class="dg-goals"><span>${h}</span><span>${a}</span></div>` : ''}
  </li>`;
}

export function showDigest(state, dateIndex) {
  const records = Object.values(state.matchArchive || {}).filter((r) => r.dateIndex === dateIndex && r.competition !== 'league');
  if (!records.length) return;
  const groups = new Map();
  records.forEach((r) => {
    const key = `${r.competitionLabel || r.competition} · ${r.round || ''}${r.leg ? ` (${r.leg === 1 ? 'ida' : 'vuelta'})` : ''}`;
    groups.set(key, [...(groups.get(key) || []), r]);
  });
  const overlay = document.createElement('div');
  overlay.className = 'recap-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.innerHTML = `<div class="recap-card dg-card">
    <p class="small recap-kicker">Fecha ${dateIndex} · tu club no juega</p>
    ${[...groups].map(([title, list]) => `<h3 class="dg-title">${escapeHtml(title)}</h3><ul class="dg-list">${list.map((r) => digestRow(state, r)).join('')}</ul>`).join('')}
    <div class="recap-actions"><button class="btn cta" id="recap-close">Continuar ▶</button></div>
  </div>`;
  document.body.appendChild(overlay);
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  overlay.querySelector('#recap-close').addEventListener('click', close);
  overlay.querySelector('#recap-close').focus();
}
