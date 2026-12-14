// Mercado: fichar (tarjetas), ofertas abiertas y mi plantilla (vender / renovar). Solo jugadores en su último año de contrato.
import { getTeamById } from '../core/state.js';
import { getTeamOffers, pendingOffers } from '../engine/offers.js';
import { getReport, publicTier } from '../engine/scouting.js';
import { isPlayerMarketEligible, isTransferWindowOpen, listMarketPlayers } from '../engine/transfers.js';
import { crestSvg, money, posBadge, ratingChip } from './renderers.js';
import { escapeHtml } from './viewHelpers.js';

const SORTS = {
  value: ['Valor ↓', (a, b) => b.player.value - a.player.value],
  age: ['Más jóvenes', (a, b) => a.player.age - b.player.age],
  contract: ['Contrato corto', (a, b) => a.player.contractEndYear - b.player.contractEndYear],
};
const POS = [['', 'Todos'], ['POR', 'POR'], ['DEF', 'DEF'], ['MED', 'MED'], ['DEL', 'DEL']];
const TABS = [['buy', '🔎 Fichar'], ['offers', '📨 Ofertas'], ['mine', '👥 Mi plantilla']];

const name = (p) => `${escapeHtml(p.name)} ${escapeHtml(p.surname)}`;
const chips = (ui, key, items) => `<div class="mk-chips">${items.map(([v, l]) => `<button class="mk-chip ${(ui[key] || '') === v ? 'on' : ''}" data-action="market-set" data-key="${key}" data-value="${v}">${l}</button>`).join('')}</div>`;

function buyCards(state, userTeam, open) {
  const ui = state.ui;
  const budget = userTeam?.budget || 0;
  const list = listMarketPlayers(state)
    .filter(({ player }) => !ui.marketPosition || player.position === ui.marketPosition)
    .filter(({ player }) => !ui.marketAffordable || Math.round(player.value * 1.08) <= budget)
    .sort((SORTS[ui.marketSort] || SORTS.value)[1])
    .slice(0, 48);
  const cards = list.map(({ player, team }) => {
    const report = getReport(userTeam, player.id);
    const rating = report ? ratingChip(report.overall, `≈${report.overall}±${report.margin}`) : ratingChip(Math.floor(player.overall / 10) * 10 + 5, publicTier(player.overall));
    const offer = Math.round(player.value * 1.08);
    const can = offer <= budget;
    return `<article class="mk-card ${can ? '' : 'poor'}">
      <header>${posBadge(player)}<strong>${name(player)}</strong>${rating}</header>
      <p class="mk-club">${crestSvg(team, 18)}<span>${escapeHtml(team.name)}</span><small>${player.age} años · hasta ${player.contractEndYear}</small></p>
      <p class="mk-price"><b>${money(offer)}</b><small>valor ${money(player.value)} · cláusula ${money(player.clause)}</small></p>
      <footer>
        ${open ? `<button class="btn primary" data-action="make-offer" data-seller="${team.id}" data-player="${player.id}" data-amount="${offer}" ${can ? '' : 'disabled'}>Ofertar</button>
        <button class="btn" data-action="pay-clause" data-seller="${team.id}" data-player="${player.id}" ${player.clause <= budget ? '' : 'disabled'}>Cláusula</button>` : ''}
        <button class="btn" data-action="scout-report" data-player="${player.id}" ${report?.season === state.season ? 'disabled' : ''} title="Informe del ojeador">🔍</button>
      </footer>
    </article>`;
  }).join('') || '<p class="small">Ningún jugador cumple el filtro.</p>';
  return `<div class="mk-filters">${chips(ui, 'marketPosition', POS)}
    <button class="mk-chip ${ui.marketAffordable ? 'on' : ''}" data-action="market-set" data-key="marketAffordable" data-value="${ui.marketAffordable ? '' : '1'}">💶 Puedo pagarlo</button>
    <select data-action="market-filter" data-key="marketSort">${Object.entries(SORTS).map(([k, [l]]) => `<option value="${k}" ${k === ui.marketSort ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="mk-grid">${cards}</div>`;
}

function offersTab(state) {
  const mine = pendingOffers(state).filter((o) => o.buyerTeamId === state.userTeamId);
  const row = (o) => `<li class="mk-offer"><span><b>${escapeHtml(o.playerName)}</b> · ${escapeHtml(o.sellerTeamName)}</span><span>${money(o.amount)}</span>${o.status === 'counter'
    ? `<span>Piden <b>${money(o.counterAmount)}</b></span><button class="btn primary" data-action="accept-offer" data-offer="${o.id}">Aceptar</button><button class="btn danger" data-action="reject-offer" data-offer="${o.id}">Retirar</button>`
    : '<span class="small">Esperando respuesta (al simular la siguiente fecha)</span>'}</li>`;
  return `<h3>Ofertas que has hecho</h3><ul class="mk-offers">${mine.map(row).join('') || '<li class="small">Ninguna abierta.</li>'}</ul>`;
}

function minePlayers(state, team, open) {
  const players = team.squad.filter((p) => isPlayerMarketEligible(p, state.year));
  const incoming = getTeamOffers(state, team.id);
  const rows = players.map((p) => {
    const offers = incoming.filter((o) => o.playerId === p.id && o.status === 'pending');
    return `<li class="mk-offer"><span>${posBadge(p)} <b>${name(p)}</b> · ${p.age} años</span><span>${money(p.value)}</span>
      <button class="btn" data-action="renew-contract" data-team="${team.id}" data-player="${p.id}">Renovar 2 temp.</button>
      ${offers.map((o) => `<span>${escapeHtml(o.buyerTeamName)}: <b>${money(o.amount)}</b></span><button class="btn primary" data-action="accept-offer" data-offer="${o.id}">Vender</button><button class="btn danger" data-action="reject-offer" data-offer="${o.id}">Rechazar</button>`).join('')}</li>`;
  });
  return `<h3>Jugadores que acaban contrato</h3><ul class="mk-offers">${rows.join('') || '<li class="small">Nadie de tu plantilla está en su último año.</li>'}</ul>`;
}

export function marketView(state) {
  const ui = state.ui;
  const open = isTransferWindowOpen(state);
  const userTeam = getTeamById(state, state.userTeamId);
  const tab = TABS.some(([k]) => k === ui.marketTab) ? ui.marketTab : 'buy';
  const body = tab === 'buy' ? buyCards(state, userTeam, open) : tab === 'offers' ? offersTab(state) : minePlayers(state, userTeam, open);
  const budget = userTeam?.budget || 0;
  return `<section class="card mk">
    <div class="mk-head"><h2>Mercado</h2><span class="mk-window ${open ? 'open' : ''}">${open ? `🟢 Ventana abierta (${state.transferWindow})` : '🔒 Ventana cerrada: solo puedes pedir informes'}</span><span class="mk-budget">Presupuesto <b>${money(budget)}</b></span></div>
    <div class="mk-tabs">${TABS.map(([k, l]) => `<button class="mk-tab ${k === tab ? 'on' : ''}" data-action="market-set" data-key="marketTab" data-value="${k}">${l}</button>`).join('')}</div>
    ${body}
  </section>`;
}
