// Cantera: cada temporada sale una promesa. El mánager decide durante el año: quedársela (contrato profesional),
// venderla o dejarla marchar (si no se decide antes del cierre, se va libre). Solo el club del usuario.
import { getTeamById } from '../core/state.js';
import { pick, uid } from '../core/rng.js';
import { addInbox } from './inbox.js';
import { registerFinancialEvent } from './finance.js';
import { createYouthPlayer } from './players.js';
import { marketValue } from './valuation.js';

const MAX_SQUAD = 30;
const MAX_PENDING = 3;
const SALE_FACTOR = 0.8; // un juvenil se vende algo por debajo de su valor de mercado

export const youthList = (team) => team?.youthPending || [];

/** Pasa la lista de pendientes: los que no se han decidido se van libres. Se llama al cerrar la temporada. */
export function expireYouth(state) {
  const team = getTeamById(state, state.userTeamId);
  const gone = youthList(team);
  if (!team || !gone.length) return;
  team.youthPending = [];
  addInbox(state, { type: 'cantera', title: 'Canteranos que se marchan', text: `Se van libres por no decidir a tiempo: ${gone.map((p) => `${p.name} ${p.surname}`).join(', ')}.` });
}

/** Nueva promesa de la cantera (posición con menos efectivos, con algo de variedad). */
export function generateYouthProspect(state) {
  const team = getTeamById(state, state.userTeamId);
  if (!team) return null;
  if (youthList(team).length >= MAX_PENDING) return null;
  const count = (pos) => team.squad.filter((p) => p.position === pos).length;
  const need = { POR: 3, DEF: 8, MED: 8, DEL: 6 };
  const lacking = Object.keys(need).filter((pos) => count(pos) < need[pos]);
  const position = pick(lacking.length ? lacking : ['DEF', 'MED', 'DEL']);
  const prospect = createYouthPlayer(team, state.year, position);
  prospect.contractEndYear = state.year; // contrato juvenil: acaba esta temporada
  prospect.academy = true;
  const taken = new Set([...team.squad, ...youthList(team)].map((p) => p.id));
  if (taken.has(prospect.id)) prospect.id = uid(`${team.id}-yth`);
  team.youthPending = [...youthList(team), prospect];
  addInbox(state, {
    type: 'cantera',
    title: '🌱 Nueva promesa de la cantera',
    text: `${prospect.name} ${prospect.surname} (${prospect.age} años, ${prospect.position}) termina su etapa juvenil. Decide antes de que acabe la temporada: quedártelo, venderlo, o se marcha libre.`,
    action: { view: 'teamDetail', label: 'Ver cantera' },
  });
  return prospect;
}

const find = (team, id) => youthList(team).find((p) => p.id === id);
export const youthSalePrice = (player) => Math.round(marketValue({ ...player, contractEndYear: player.contractEndYear + 3 }, 3) * SALE_FACTOR);

export function keepYouth(state, id) {
  const team = getTeamById(state, state.userTeamId);
  const player = find(team, id);
  if (!player) return { ok: false, message: 'Esa promesa ya no está disponible.' };
  if (team.squad.length >= MAX_SQUAD) return { ok: false, message: `Plantilla llena (${MAX_SQUAD}). Vende o libera a alguien antes.` };
  team.youthPending = youthList(team).filter((p) => p.id !== id);
  player.contractEndYear = state.year + 3;
  team.squad.push(player);
  return { ok: true, message: `${player.name} ${player.surname} firma como profesional hasta ${player.contractEndYear}.` };
}

export function sellYouth(state, id) {
  const team = getTeamById(state, state.userTeamId);
  const player = find(team, id);
  if (!player) return { ok: false, message: 'Esa promesa ya no está disponible.' };
  const fee = youthSalePrice(player);
  team.youthPending = youthList(team).filter((p) => p.id !== id);
  team.budget += fee;
  registerFinancialEvent(state, team, { type: 'youth-sale', amount: fee, text: `Venta del canterano ${player.name} ${player.surname}` });
  return { ok: true, message: `${player.name} ${player.surname} se vende por €${fee.toLocaleString('es-ES')}.` };
}
