// Directiva: objetivos de temporada y confianza del mánager (0–100). Sin azar.
import { getTeamById } from '../core/state.js';
import { addInbox } from './inbox.js';

const START_CONFIDENCE = 60;

/** Objetivo según el prestigio del club dentro de su división (nunca "evitar el descenso" a un grande). */
export function objectiveFor(state, team) {
  const divisionTeams = team.division === 1 ? state.firstDivision : state.secondDivision;
  const n = divisionTeams.length;
  const promotions = state.rules.promotions;
  const ranked = [...divisionTeams].sort((a, b) => b.prestige - a.prestige);
  const rank = ranked.findIndex((item) => item.id === team.id) + 1;
  const f = n > 1 ? (rank - 1) / (n - 1) : 0;
  const base = { division: team.division };
  if (team.division === 1) {
    if (f <= 0.1) return { ...base, kind: 'title', label: 'Ganar la liga', target: 1 };
    if (f <= 0.3) return { ...base, kind: 'europe', label: 'Clasificarse para competiciones europeas (top 6)', target: Math.min(6, n - promotions) };
    if (f <= 0.5) return { ...base, kind: 'upper', label: 'Terminar en la mitad superior de la tabla', target: Math.ceil(n / 2) };
    if (f <= 0.75) return { ...base, kind: 'safe', label: 'Asegurar la permanencia con margen', target: n - promotions - 3 };
    return { ...base, kind: 'survive', label: 'Evitar el descenso', target: n - promotions };
  }
  if (f <= 0.25) return { ...base, kind: 'promotion', label: 'Ascender a Primera', target: promotions };
  if (f <= 0.6) return { ...base, kind: 'playoffs', label: 'Pelear por el ascenso (entre los 8 primeros)', target: Math.min(8, n) };
  return { ...base, kind: 'midtable', label: 'Terminar en la mitad de la tabla', target: Math.ceil(n / 2) };
}

function userRow(state) {
  const team = getTeamById(state, state.userTeamId);
  const rows = team.division === 1 ? state.firstStandings : state.secondStandings;
  return rows.find((row) => row.teamId === team.id);
}

/** Fija el objetivo de la temporada que empieza y avisa en la bandeja. Conserva la confianza si ya existía. */
export function setSeasonObjective(state) {
  const team = getTeamById(state, state.userTeamId);
  const objective = objectiveFor(state, team);
  const previous = state.board;
  state.board = {
    season: state.season,
    objective,
    confidence: previous ? previous.confidence : START_CONFIDENCE,
    played: 0,
    points: 0,
    warnLevel: 0,
  };
  addInbox(state, {
    type: 'directiva',
    title: `Objetivo de la directiva · temporada ${state.season}`,
    text: `${team.name}: «${objective.label}». Confianza actual en ti: ${state.board.confidence}/100.`,
    action: { view: 'dashboard', label: 'Ir al panel' },
  });
}

const WARNINGS = [
  { level: 1, below: 30, title: 'La directiva está preocupada', text: 'Los resultados no convencen. Necesitas reaccionar.' },
  { level: 2, below: 12, title: 'Ultimátum de la directiva', text: 'La confianza es muy baja. Un par de malos resultados más y tu puesto peligra.' },
  { level: 3, below: 1, title: 'La directiva ha perdido la confianza', text: 'Confianza en 0. En esta versión no hay despido (decisión pendiente en ROADMAP, pregunta 5).' },
];

/** Tras cada fecha: si el club jugó un partido de liga, ajusta la confianza según el resultado y la posición. */
export function updateBoard(state) {
  const board = state.board;
  const row = userRow(state);
  if (!board || !row) return;
  const played = row.wins + row.draws + row.losses;
  if (played <= board.played) return;
  const gained = row.points - board.points;
  const matches = played - board.played;
  let delta = gained / matches >= 3 ? 2 : gained / matches >= 1 ? 0 : -2;
  if (played >= 4) delta += row.position <= board.objective.target ? 1 : -1;
  board.confidence = Math.max(0, Math.min(100, board.confidence + delta));
  board.played = played;
  board.points = row.points;

  if (board.confidence >= 40) board.warnLevel = 0;
  const worst = [...WARNINGS].reverse().find((item) => board.confidence < item.below && item.level > board.warnLevel);
  if (worst) {
    board.warnLevel = worst.level;
    addInbox(state, { type: 'directiva', title: worst.title, text: `${worst.text} (confianza ${board.confidence}/100)` });
  }
}

/** Al cerrar la temporada, antes de reiniciar la clasificación: cumple o no el objetivo y ajusta la confianza. */
export function evaluateSeasonObjective(state) {
  const board = state.board;
  const row = userRow(state);
  if (!board || !row) return;
  const diff = row.position - board.objective.target;
  const met = diff <= 0;
  const change = met ? 12 : -Math.min(25, 8 + 2 * diff);
  board.confidence = Math.max(0, Math.min(100, board.confidence + change));
  addInbox(state, {
    type: 'directiva',
    title: met ? 'Objetivo cumplido' : 'Objetivo no cumplido',
    text: `Objetivo «${board.objective.label}»: terminaste ${row.position}.º (${met ? 'cumplido' : `${diff} puesto${diff === 1 ? '' : 's'} por debajo de lo exigido`}). Confianza ${change >= 0 ? '+' : ''}${change} → ${board.confidence}/100.`,
  });
}
