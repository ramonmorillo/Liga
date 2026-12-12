// Ficha de jugador. NO muestra el potencial oculto (`potential`): solo lo conocería un ojeador (Fase 5).
import { contractSeasonsLeft } from '../core/state.js';
import { ATTRIBUTES, positionRating } from '../engine/attributes.js';
import { specificPositionNames } from '../engine/positions.js';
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

export function playerCardView(state, player, statusBadge) {
  if (!player?.attrs) return '';
  return `<div class="player-card">
    <div class="player-focus"><strong>${escapeHtml(player.name)} ${escapeHtml(player.surname)}</strong>
      <span class="tag">${statusBadge.icon} ${statusBadge.label}</span>
      <span class="small">${player.specificPosition || player.position} · ${player.age} años · ${escapeHtml(player.nationality)} · Valor ${money(player.value)}</span></div>
    <p class="small">Valoración <strong>${player.overall}</strong> · Personalidad <strong>${escapeHtml(player.personality || '—')}</strong> · Contrato hasta ${player.contractEndYear || '—'} (${contractSeasonsLeft(player, state.year)} temp.)</p>
    <p class="small">Condición ${player.energy} · Forma ${player.form} · Moral ${player.morale} · Goles temporada ${player.seasonGoals}</p>
    <p class="small">Mejores posiciones: ${bestPositions(player)}</p>
    <div class="attr-grid">${attributeGroups(player)}</div>
  </div>`;
}
