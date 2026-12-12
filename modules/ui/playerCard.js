// Ficha de jugador. NO muestra el potencial oculto (`potential`). De jugadores AJENOS solo enseña la franja pública
// o el informe del ojeador (con error); los atributos exactos son solo de tu plantilla.
import { contractSeasonsLeft } from '../core/state.js';
import { ATTRIBUTES, positionRating } from '../engine/attributes.js';
import { specificPositionNames } from '../engine/positions.js';
import { getReport, publicTier, reportQuota } from '../engine/scouting.js';
import { money } from './renderers.js';
import { escapeHtml } from './viewHelpers.js';

const POSITIONS = Object.keys(specificPositionNames);

function attrCell(label, value) {
  const level = value >= 16 ? 'attr-high' : value >= 11 ? 'attr-mid' : value >= 6 ? 'attr-low' : 'attr-vlow';
  return `<div class="attr"><span>${label}</span><strong class="${level}">${value}</strong></div>`;
}

function attributeGroups(player) {
  const groups = [...new Set(ATTRIBUTES.map((a) => a.group))];
  return groups
    .filter((group) => group !== 'Portero' || player.position === 'POR')
    .map((group) => `<div class="attr-group"><h5>${group}</h5>${ATTRIBUTES.map((a, i) => (a.group === group ? attrCell(a.label, player.attrs[i]) : '')).join('')}</div>`)
    .join('');
}

/** Las tres posiciones donde mejor rinde (valoración en escala 1–20, un decimal). */
function bestPositions(player) {
  return POSITIONS
    .map((pos) => ({ pos, rating: positionRating(player.attrs, pos) }))
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 3)
    .map((item) => `${item.pos} ${item.rating.toFixed(1)}`)
    .join(' · ');
}

function scoutBlock(state, player, userTeam) {
  const report = userTeam ? getReport(userTeam, player.id) : null;
  const used = userTeam?.scoutQuota?.season === state.season ? userTeam.scoutQuota.used : 0;
  const stars = report ? '★'.repeat(report.stars) + '☆'.repeat(5 - report.stars) : '';
  const text = report
    ? `Informe de la temporada ${report.season}: valoración ≈ <strong>${report.overall}</strong> (±${report.margin}) · Potencial estimado <strong>${stars}</strong> · calidad del ojeador ${report.quality}`
    : `Sin informe. Franja pública de valoración: <strong>${publicTier(player.overall)}</strong>.`;
  const canAsk = userTeam && !(report && report.season === state.season);
  return `<div class="scout-block"><p class="small">${text}</p>
    ${canAsk ? `<button class="btn" data-action="scout-report" data-player="${player.id}">Pedir informe (${used}/${reportQuota(userTeam)} esta temporada)</button>` : ''}
    <p class="small">Los atributos exactos solo se ven en tu plantilla; el ojeador da una estimación con error.</p></div>`;
}

export function playerCardView(state, player, statusBadge, userTeam = null) {
  if (!player?.attrs) return '';
  const own = !userTeam || userTeam.squad.some((p) => p.id === player.id);
  const common = `<div class="player-focus"><strong>${escapeHtml(player.name)} ${escapeHtml(player.surname)}</strong>
      <span class="tag">${statusBadge.icon} ${statusBadge.label}</span>
      <span class="small">${player.specificPosition || player.position} · ${player.age} años · ${escapeHtml(player.nationality)} · Valor ${money(player.value)}</span></div>`;
  if (!own) {
    return `<div class="player-card">${common}
    <p class="small">Personalidad <strong>${escapeHtml(player.personality || '—')}</strong> · Contrato hasta ${player.contractEndYear || '—'} (${contractSeasonsLeft(player, state.year)} temp.)</p>
    ${scoutBlock(state, player, userTeam)}</div>`;
  }
  return `<div class="player-card">
    ${common}
    <p class="small">Valoración <strong>${player.overall}</strong> · Personalidad <strong>${escapeHtml(player.personality || '—')}</strong> · Contrato hasta ${player.contractEndYear || '—'} (${contractSeasonsLeft(player, state.year)} temp.)</p>
    <p class="small">Condición ${player.energy} · Forma ${player.form} · Moral ${player.morale} · Goles temporada ${player.seasonGoals}</p>
    <p class="small">Mejores posiciones: ${bestPositions(player)}</p>
    <div class="attr-grid">${attributeGroups(player)}</div>
  </div>`;
}
