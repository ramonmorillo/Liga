// Taquilla: el club local cobra por las entradas (asistencia × precio × importancia del partido).
// Sin azar propio (la asistencia ya la calcula attendance.js). Se acumula en `team.finances.gate` (se reinicia cada temporada).
import { getTeamById } from '../core/state.js';

const COMPETITION = { league: 1, cup: 1.15, supercup: 1.4, internationalSupercup: 1.6, continental2: 1.25, cupWinners: 1.5, champions: 1.9 };
const STAGE = { Treintaidosavos: 0.9, Dieciseisavos: 0.95, Octavos: 1, Cuartos: 1.15, Semifinal: 1.35, Final: 1.8 };

/** Precio medio de la entrada (€): ~25-35 € en Primera y ~8-16 € en Segunda, según el prestigio del club. */
export const ticketPrice = (team) => Math.round(team.division === 1 ? 24 + (team.prestige - 60) * 0.55 : 8 + (team.prestige - 40) * 0.35);

/** Importancia del partido (1 = liga normal): torneo × ronda × partido grande. Los precios y la afluencia suben con ella. */
export function matchImportance(ctx = {}) {
  return (COMPETITION[ctx.competitionKey] || 1) * (STAGE[ctx.round] || 1) * (ctx.isBigMatch ? 1.15 : 1);
}

/** Ingreso de taquilla de un partido, lo suma al presupuesto del local y lo anota en `result.attendance.gate`. */
export function settleGate(state, homeTeam, result, ctx = {}) {
  const att = result?.attendance;
  if (!att || att.gate != null) return 0;
  const home = getTeamById(state, homeTeam.id);
  if (!home || home !== homeTeam) { att.gate = 0; return 0; } // clubes extranjeros simulados: sin economía
  const importance = matchImportance(ctx);
  const gate = Math.round(att.attendance * ticketPrice(home) * importance);
  att.gate = gate;
  att.importance = Math.round(importance * 100) / 100;
  home.budget += gate;
  home.finances.gate = (home.finances.gate || 0) + gate;
  return gate;
}
