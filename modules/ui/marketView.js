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
  const card = (o) => {
    const counter = o.status === 'counter';
    return `<article class="mk-own">
      <header><strong>${escapeHtml(o.playerName)}</strong><span class="mk-state ${counter ? 'counter' : ''}">${counter ? 'Contraoferta' : 'Pendiente'}</span><small>${crestSvg(getTeamById(state, o.sellerTeamId) || { name: o.sellerTeamName, colors: ['#475569', '#94a3b8'] }, 16)} ${escapeHtml(o.sellerTeamName)}</small></header>
      <ul class="mk-bids"><li class="mk-bid"><span class="mk-bid-club">Tu oferta</span><b>${money(o.amount)}</b></li>
      ${counter ? `<li class="mk-bid best"><span class="mk-bid-club">Piden</span><b>${money(o.counterAmount)}</b><button class="btn primary" data-action="accept-offer" data-offer="${o.id}">Aceptar</button><button class="btn danger" data-action="reject-offer" data-offer="${o.id}" title="Retirar oferta">✕</button></li>` : '<li class="small mk-none">El club responde al simular la siguiente fecha.</li>'}</ul>
    </article>`;
  };
  return `<h3>Ofertas que has hecho</h3><div class="mk-owns">${mine.map(card).join('') || '<p class="small">No tienes ofertas abiertas. Ve a «Fichar» y pulsa Ofertar.</p>'}</div>`;
}

function minePlayers(state, team, open) {
  const players = team.squad.filter((p) => isPlayerMarketEligible(p, state.year));
  const incoming = getTeamOffers(state, team.id);
  const cards = players.map((p) => {
    const offers = incoming.filter((o) => o.playerId === p.id && o.status === 'pending').sort((x, y) => y.amount - x.amount);
    const bids = offers.map((o, i) => `<li class="mk-bid ${i === 0 ? 'best' : ''}">
      ${crestSvg(getTeamById(state, o.buyerTeamId) || { name: o.buyerTeamName, colors: ['#475569', '#94a3b8'] }, 20)}
      <span class="mk-bid-club">${escapeHtml(o.buyerTeamName)}</span>
      <b>${money(o.amount)}</b>
      <button class="btn primary" data-action="accept-offer" data-offer="${o.id}">Vender</button>
      <button class="btn danger" data-action="reject-offer" data-offer="${o.id}" title="Rechazar oferta">✕</button>
    </li>`).join('');
    return `<article class="mk-own">
      <header>${posBadge(p)}<strong>${name(p)}</strong><small>${p.age} años · valor ${money(p.value)}</small>
        <button class="btn" data-action="renew-contract" data-team="${team.id}" data-player="${p.id}">Renovar 2 temp.</button></header>
      ${offers.length ? `<p class="mk-bids-title">${offers.length} oferta${offers.length > 1 ? 's' : ''} · la mejor primero</p><ul class="mk-bids">${bids}</ul>` : '<p class="small mk-none">Sin ofertas por ahora.</p>'}
    </article>`;
  });
  return `<h3>Jugadores que acaban contrato</h3><p class="small">Renueva o escucha las ofertas de otros clubes. Si no haces nada, se marchan libres.</p><div class="mk-owns">${cards.join('') || '<p class="small">Nadie de tu plantilla está en su último año.</p>'}</div>`;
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
