import { allTeams, getTeamById } from '../core/state.js';

const EU_COUNTRIES = new Set(['España', 'Francia', 'Alemania', 'Italia', 'Portugal', 'Países Bajos', 'Bélgica', 'Croacia']);
const MAX_SQUAD = 30;
const MIN_SQUAD = 18;
const MAX_NON_EU = 3;

export function isTransferWindowOpen(state) {
  return state.transferWindow === 'summer' || state.transferWindow === 'winter';
}

export function isNonEu(player) {
  return player.nonEu || !EU_COUNTRIES.has(player.nationality);
}

export function countNonEu(team) {
  return team.squad.filter(isNonEu).length;
}

/** Un jugador está en el mercado solo en el último año de contrato (o sin contrato). */
export function isPlayerMarketEligible(player, stateYear) {
  if (!player) return false;
  if (player.intransferible) return false;
  if (player.playerStatus?.current === 'lesión grave') return false;
  if (typeof player.contractEndYear !== 'number') return false;
  const yearsLeft = Math.max(0, player.contractEndYear - stateYear);
  return yearsLeft <= 1;
}

export function recordMovement(state, payload) {
  state.transferHistory.unshift(payload);
  state.transferHistory = state.transferHistory.slice(0, 220);
}

export function recordTeamMovement(team, payload) {
  team.marketHistory = team.marketHistory || [];
  team.marketHistory.unshift(payload);
  team.marketHistory = team.marketHistory.slice(0, 220);
}

export function asNews(state, message, importance = 'media') {
  state.recentNews.unshift({
    season: state.season,
    matchday: state.currentMatchday,
    type: 'transfer',
    text: message,
    importance,
    dateLabel: `Temporada ${state.season} · Jornada ${state.currentMatchday}`,
  });
  state.recentNews = state.recentNews.slice(0, 120);
}

/** Comprueba que el traspaso es legal (ventana, contrato, plantillas, extracomunitarios, dinero). */
export function checkTransfer(state, fromTeam, toTeam, player, fee) {
  if (!fromTeam || !toTeam) return 'Equipos no válidos';
  if (!isTransferWindowOpen(state)) return 'Mercado cerrado';
  if (!player) return 'Jugador no encontrado';
  if (!isPlayerMarketEligible(player, state.year)) return 'Jugador no disponible: no está en último año de contrato';
  if (countNonEu(toTeam) >= MAX_NON_EU && isNonEu(player)) return `Límite de ${MAX_NON_EU} extracomunitarios alcanzado`;
  if (toTeam.squad.length >= MAX_SQUAD) return 'Plantilla compradora llena';
  if (fromTeam.squad.length <= MIN_SQUAD) return 'Plantilla vendedora insuficiente';
  if (toTeam.budget < fee) return 'Presupuesto insuficiente';
  return null;
}

/** Ejecuta el traspaso ya validado: dinero, plantillas, historial y noticia. */
export function completeTransfer(state, fromTeamId, toTeamId, playerId, fee, clauseExecuted = false) {
  const fromTeam = getTeamById(state, fromTeamId);
  const toTeam = getTeamById(state, toTeamId);
  const player = fromTeam?.squad.find((item) => item.id === playerId);
  const problem = checkTransfer(state, fromTeam, toTeam, player, fee);
  if (problem) return { ok: false, message: problem };

  toTeam.budget -= fee;
  fromTeam.budget += fee;
  toTeam.finances.transferOut += fee;
  fromTeam.finances.transferIn += fee;
  fromTeam.squad = fromTeam.squad.filter((item) => item.id !== playerId);
  toTeam.squad.push(player);
  player.history.clubs.push(toTeam.id);

  const movement = {
    season: state.season,
    year: state.year,
    window: state.transferWindow,
    type: 'transfer',
    playerName: `${player.name} ${player.surname}`,
    fromTeamId: fromTeam.id,
    fromTeamName: fromTeam.name,
    toTeamId: toTeam.id,
    toTeamName: toTeam.name,
    origin: fromTeam.name,
    destination: toTeam.name,
    operation: 'Traspaso',
    fee,
    clauseExecuted,
    notable: fee > 22000000 || clauseExecuted,
  };
  recordMovement(state, movement);
  recordTeamMovement(toTeam, { ...movement, operation: 'Fichaje', note: `Llega desde ${fromTeam.name}`, teamId: toTeam.id, teamName: toTeam.name });
  recordTeamMovement(fromTeam, { ...movement, operation: 'Venta', note: `Sale hacia ${toTeam.name}`, teamId: fromTeam.id, teamName: fromTeam.name });
  if (movement.notable) {
    asNews(state, `${movement.playerName} ficha por ${toTeam.name} por ${fee.toLocaleString('es-ES')}€${clauseExecuted ? ' (cláusula)' : ''}.`, 'alta');
  }
  return { ok: true, message: `${clauseExecuted ? 'Cláusula pagada' : 'Fichaje cerrado'} por €${fee.toLocaleString('es-ES')}` };
}

/** Compra directa pagando la cláusula de rescisión: el club vendedor no puede negarse. */
export function payReleaseClause(state, fromTeamId, toTeamId, playerId) {
  const player = getTeamById(state, fromTeamId)?.squad.find((item) => item.id === playerId);
  if (!player) return { ok: false, message: 'Jugador no encontrado' };
  return completeTransfer(state, fromTeamId, toTeamId, playerId, player.clause, true);
}

/** Jugadores de otros clubes que están en el mercado (para pantallas de búsqueda). */
export function listMarketPlayers(state) {
  return allTeams(state)
    .filter((team) => team.id !== state.userTeamId)
    .flatMap((team) => team.squad.filter((p) => isPlayerMarketEligible(p, state.year)).map((player) => ({ player, team })));
}
