// Partido en directo del club del jugador (solo liga). El motor es el mismo que en modo rápido, pero se juega por tramos.
// El objeto del partido vive en la interfaz (no se guarda); al terminar, el resultado queda en `state.presetResults`
// y la siguiente `simulateMatchday` lo usa en lugar de simular ese partido.
import { getTeamById } from '../core/state.js';
import { listDateEvents } from './calendar.js';
import { autoPickLineup } from './lineups.js';
import { decorateResult, newEngineMatch } from './match.js';
import { finishMatch } from './matchEngine.js';

/** Partido de liga del club del jugador en la fecha actual (o null si no juega o ya está jugado). */
export function findLiveFixture(state) {
  const event = listDateEvents(state, state.currentMatchday).find((item) => item.type === 'league' && item.status === 'pending');
  if (!event) return null;
  const team = getTeamById(state, state.userTeamId);
  const divisionKey = team.division === 1 ? 'd1' : 'd2';
  const schedule = divisionKey === 'd1' ? state.firstSchedule : state.secondSchedule;
  const match = schedule.find((day) => day.matchday === event.matchday)?.matches.find((m) => m.home === team.id || m.away === team.id);
  if (!match || state.results[divisionKey]?.[event.matchday]?.[`${match.home}-${match.away}`]) return null;
  return { key: `${match.home}-${match.away}`, home: match.home, away: match.away, matchday: event.matchday, divisionKey, userSide: match.home === team.id ? 0 : 1 };
}

export function startLive(state, fixture) {
  const homeTeam = getTeamById(state, fixture.home);
  const awayTeam = getTeamById(state, fixture.away);
  [homeTeam, awayTeam].forEach((team) => {
    if (!team.lineup?.starters?.length) team.lineup = autoPickLineup(team, team.tactics.formation);
  });
  const match = newEngineMatch(homeTeam, awayTeam, homeTeam.lineup, awayTeam.lineup, true);
  return { match, fixture, homeTeam, awayTeam };
}

/** Termina el partido y deja el resultado preparado para la siguiente fecha. */
export function completeLive(state, live) {
  const stats = finishMatch(live.match);
  const result = decorateResult(live.homeTeam, live.awayTeam, stats, { competitionLabel: 'Liga' });
  state.presetResults = { ...(state.presetResults || {}), [live.fixture.key]: result };
  return result;
}
