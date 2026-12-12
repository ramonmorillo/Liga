// Mercado global: todos los jugadores de otros clubes que están en su último año de contrato.
import { getTeamById } from '../core/state.js';
import { pendingOffers } from '../engine/offers.js';
import { getReport, publicTier } from '../engine/scouting.js';
import { isTransferWindowOpen, listMarketPlayers } from '../engine/transfers.js';
import { money, posBadge, ratingChip } from './renderers.js';
import { escapeHtml } from './viewHelpers.js';

const SORTS = {
  value: ['Valor (mayor primero)', (a, b) => b.player.value - a.player.value],
  age: ['Edad (menor primero)', (a, b) => a.player.age - b.player.age],
  contract: ['Contrato (más corto primero)', (a, b) => a.player.contractEndYear - b.player.contractEndYear],
};

export function marketView(state) {
  const ui = state.ui;
  const open = isTransferWindowOpen(state);
  const userTeam = getTeamById(state, state.userTeamId);
  const list = listMarketPlayers(state)
    .filter(({ player }) => !ui.marketPosition || player.position === ui.marketPosition)
    .sort((SORTS[ui.marketSort] || SORTS.value)[1])
    .slice(0, 60);
  const options = (items, current) => items.map(([value, label]) => `<option value="${value}" ${value === current ? 'selected' : ''}>${label}</option>`).join('');
  const rows = list.map(({ player, team }) => {
    const report = getReport(userTeam, player.id);
    const rating = report ? ratingChip(report.overall, `≈${report.overall}±${report.margin}`) : ratingChip(Math.floor(player.overall / 10) * 10 + 5, publicTier(player.overall));
    const offer = Math.round(player.value * 1.08);
    return `<tr>
      <td>${escapeHtml(player.name)} ${escapeHtml(player.surname)}</td>
      <td>${escapeHtml(team.name)}</td>
      <td>${posBadge(player)}</td><td>${player.age}</td><td>${rating}</td>
      <td>${money(player.value)}</td><td>${money(player.clause)}</td><td>Hasta ${player.contractEndYear}</td>
      <td>${open ? `<button class="btn" data-action="make-offer" data-seller="${team.id}" data-player="${player.id}" data-amount="${offer}">Ofertar ${money(offer)}</button>
        <button class="btn" data-action="pay-clause" data-seller="${team.id}" data-player="${player.id}">Cláusula</button>` : ''}
        <button class="btn" data-action="scout-report" data-player="${player.id}" ${report?.season === state.season ? 'disabled' : ''}>Informe</button></td>
    </tr>`;
  }).join('') || '<tr><td colspan="9">No hay jugadores que cumplan el filtro.</td></tr>';
  const mine = pendingOffers(state).filter((offer) => offer.buyerTeamId === state.userTeamId);
  const myOffers = mine.length ? `<h3>Tus ofertas abiertas</h3><ul>${mine.map((offer) => `<li>${escapeHtml(offer.playerName)} (${escapeHtml(offer.sellerTeamName)}): ${money(offer.amount)} — ${offer.status === 'counter'
    ? `contraoferta: piden ${money(offer.counterAmount)} <button class="btn primary" data-action="accept-offer" data-offer="${offer.id}">Aceptar</button> <button class="btn danger" data-action="reject-offer" data-offer="${offer.id}">Retirar</button>`
    : 'pendiente de respuesta (se responde al simular la siguiente fecha)'}</li>`).join('')}</ul>` : '';
  return `<section class="card"><h2>Mercado</h2>${myOffers}
    <p class="small">Ventana: ${open ? state.transferWindow : 'cerrada'}. Solo aparecen jugadores en su último año de contrato. Presupuesto: <strong>${money(userTeam?.budget || 0)}</strong>.</p>
    <div class="filters">
      <label>Posición <select data-action="market-filter" data-key="marketPosition">${options([['', 'Todas'], ['POR', 'Porteros'], ['DEF', 'Defensas'], ['MED', 'Centrocampistas'], ['DEL', 'Delanteros']], ui.marketPosition)}</select></label>
      <label>Orden <select data-action="market-filter" data-key="marketSort">${options(Object.entries(SORTS).map(([key, [label]]) => [key, label]), ui.marketSort)}</select></label>
    </div>
    <div class="table-wrap"><table><thead><tr><th>Jugador</th><th>Club</th><th>Pos</th><th>Edad</th><th>Valoración</th><th>Valor</th><th>Cláusula</th><th>Contrato</th><th>Acciones</th></tr></thead><tbody>${rows}</tbody></table></div>
  </section>`;
}
