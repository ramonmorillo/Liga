import { youthList, youthSalePrice } from '../engine/youth.js';
import { publicTier } from '../engine/scouting.js';
import { money, posBadge, ratingChip } from './renderers.js';
import { escapeHtml } from './viewHelpers.js';

/** Tarjeta de la cantera: promesas pendientes de decisión (quedársela, venderla o se marcha libre). */
export function youthCard(team) {
  const list = youthList(team);
  if (!list.length) return '';
  return `<section class="card youth-card"><h3>🌱 Cantera</h3>
    <p class="small">Decide antes de que acabe la temporada. Si no lo haces, se marcha libre.</p>
    <div class="mk-grid">${list.map((p) => `<article class="mk-card">
      <header>${posBadge(p)}<strong>${escapeHtml(p.name)} ${escapeHtml(p.surname)}</strong>${ratingChip(Math.floor(p.overall / 10) * 10 + 5, publicTier(p.overall))}</header>
      <p class="mk-club"><small>${p.age} años · contrato juvenil, acaba este año</small></p>
      <p class="mk-price"><b>${money(youthSalePrice(p))}</b><small>precio de venta estimado</small></p>
      <footer><button class="btn primary" data-action="youth-keep" data-player="${p.id}">Quedármelo</button><button class="btn" data-action="youth-sell" data-player="${p.id}">Vender</button></footer>
    </article>`).join('')}</div></section>`;
}
