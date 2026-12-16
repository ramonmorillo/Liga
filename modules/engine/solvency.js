// Solvencia: un club que cierra la temporada con saldo negativo desciende. Antes, la directiva avisa dos veces.
// Sin azar. El aviso se guarda en `state.board.debtWarn` (se reinicia solo al empezar la temporada).
import { getTeamById } from '../core/state.js';
import { addInbox } from './inbox.js';

const fmt = (n) => `€${Math.round(n).toLocaleString('es-ES')}`;

/** Tras cada fecha: avisa al mánager si el club está en números rojos (aviso 1) y, avanzada la temporada, último aviso (2). */
export function checkSolvency(state) {
  const team = getTeamById(state, state.userTeamId);
  const board = state.board;
  if (!team || !board) return;
  if (team.budget >= 0) {
    if (board.debtWarn) addInbox(state, { type: 'directiva', title: 'Cuentas saneadas', text: `El club vuelve a números negros (${fmt(team.budget)}). La directiva retira el aviso.` });
    board.debtWarn = 0;
    return;
  }
  const consequence = state.secondDivision.length ? 'el club descenderá de categoría' : 'la directiva te retirará su confianza';
  const late = state.currentMatchday >= Math.ceil(state.maxMatchday * 0.6);
  const level = late ? 2 : 1;
  if ((board.debtWarn || 0) >= level) return;
  board.debtWarn = level;
  addInbox(state, {
    type: 'directiva',
    title: level === 1 ? '⚠ Situación económica grave' : '🚨 ÚLTIMO AVISO económico',
    text: level === 1
      ? `El club tiene un saldo de ${fmt(team.budget)}. Si la temporada termina con saldo negativo, ${consequence}. Vende jugadores o reduce gastos.`
      : `Seguimos con ${fmt(team.budget)} y la temporada está avanzada. Si no cierras en positivo, ${consequence}.`,
    action: { view: 'market', label: 'Ir al mercado' },
  });
}

/**
 * Al cerrar la temporada (tras cobrar premios): los clubes de Primera con saldo negativo que no descienden ya
 * pasan a la lista de descendidos y suben, en su lugar, los mejores de Segunda con las cuentas sanas.
 * Los descendidos por deudas empiezan de cero (saneamiento). En Segunda no hay división inferior: solo sanción de confianza.
 * Muta `promoted`/`relegated` y devuelve los nombres de clubes descendidos por deudas.
 */
export function applyInsolvency(state, promoted, relegated) {
  const insolvent = [];
  const firstTeams = state.firstStandings.map((row) => getTeamById(state, row.teamId));
  const candidates = state.secondStandings.map((row) => getTeamById(state, row.teamId)).filter((t) => !promoted.includes(t) && t.budget >= 0);
  firstTeams
    .filter((team) => team.budget < 0 && !relegated.includes(team))
    .sort((a, b) => a.budget - b.budget)
    .forEach((team) => {
      const replacement = candidates.shift();
      if (!replacement) return;
      relegated.push(team);
      promoted.push(replacement);
      insolvent.push(team);
    });
  relegated.filter((t) => t.budget < 0 && !insolvent.includes(t)).forEach((t) => insolvent.push(t));
  insolvent.forEach((team) => { if (team.budget < 0) team.budget = 0; });
  if (insolvent.some((t) => t.id === state.userTeamId)) {
    state.board.confidence = Math.max(0, state.board.confidence - 25);
    addInbox(state, { type: 'directiva', title: 'Descenso por deudas', text: 'El club ha cerrado la temporada con saldo negativo y desciende de categoría. La directiva empieza de cero con las cuentas.' });
  }
  // Segunda: sin categoría inferior, el club en números rojos solo sufre una sanción de confianza.
  const user = getTeamById(state, state.userTeamId);
  if (user && user.budget < 0) {
    state.board.confidence = Math.max(0, state.board.confidence - 15);
    addInbox(state, { type: 'directiva', title: 'Sanción económica', text: 'No hay categoría inferior a la que descender, pero cerrar en números rojos cuesta la confianza de la directiva.' });
    user.budget = 0;
  }
  return insolvent.map((t) => t.name);
}
