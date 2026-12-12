import { random } from '../core/rng.js';
import { makeAttendance } from './attendance.js';
import { getCoachTacticalFit } from './lineups.js';
import { createMatch, finishMatch } from './matchEngine.js';
import { ensureTactics } from './tactics.js';

function describeMatch(homeTeam, awayTeam, result) {
  const leader = result.homeGoals === result.awayGoals ? 'reparto de puntos' : result.homeGoals > result.awayGoals ? `victoria de ${homeTeam.name}` : `triunfo de ${awayTeam.name}`;
  return `Partido con ${result.homeShots + result.awayShots} tiros totales y ${leader}. MVP: ${result.mvp}.`;
}

/** Crea el partido del motor con la penalización del entrenador ya calculada. */
export function newEngineMatch(homeTeam, awayTeam, homeLineup, awayLineup, narrate = false) {
  ensureTactics(homeTeam);
  ensureTactics(awayTeam);
  const fits = new Map([[homeTeam, getCoachTacticalFit(homeTeam, homeLineup).penalty], [awayTeam, getCoachTacticalFit(awayTeam, awayLineup).penalty]]);
  return createMatch(homeTeam, awayTeam, homeLineup, awayLineup, random, { narrate, coachFit: (team) => fits.get(team) });
}

/** Fachada del partido: usa el motor por eventos. `context.narrate = true` activa el modo directo (con texto).
 *  `context.preset` = resultado ya jugado en directo por el usuario: se devuelve tal cual. */
export function simulateMatch(homeTeam, awayTeam, homeLineup, awayLineup, context = {}) {
  if (context.preset) return context.preset;
  return decorateResult(homeTeam, awayTeam, finishMatch(newEngineMatch(homeTeam, awayTeam, homeLineup, awayLineup, context.narrate)), context);
}

/** Completa las estadísticas del motor con goles/tarjetas/lesiones, asistencia y resumen (formato que usa el resto del juego). */
export function decorateResult(homeTeam, awayTeam, stats, context = {}) {
  homeTeam._matchContext = context;
  awayTeam._matchContext = context;
  const attendance = makeAttendance(homeTeam, awayTeam, context.competitionLabel || 'Liga');
  delete homeTeam._matchContext;
  delete awayTeam._matchContext;

  const events = stats.events;
  return {
    ...stats,
    goals: events.filter((event) => event.type === 'goal' || event.type === 'penalty' || event.type === 'ownGoal'),
    cards: events.filter((event) => event.type === 'yellow' || event.type === 'red'),
    injuries: events.filter((event) => event.type === 'injury'),
    attendance,
    summaryText: describeMatch(homeTeam, awayTeam, stats),
  };
}
