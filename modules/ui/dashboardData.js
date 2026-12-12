// Datos para la pantalla de inicio (funciones puras sobre el estado; sin DOM).
import { getTeamById } from '../core/state.js';
import { listDateEvents } from '../engine/calendar.js';
import { findLiveFixture } from '../engine/liveMatch.js';

const divisionKey = (team) => (team.division === 1 ? 'd1' : 'd2');

/** Próximo partido de liga del usuario: { home, away, matchday, now } o null. `now` = se juega en esta fecha. */
export function nextUserFixture(state) {
  const live = findLiveFixture(state);
  if (live) return { home: live.home, away: live.away, matchday: live.matchday, now: true };
  const team = getTeamById(state, state.userTeamId);
  const key = divisionKey(team);
  const schedule = key === 'd1' ? state.firstSchedule : state.secondSchedule;
  for (const day of schedule) {
    if (day.matchday < state.currentMatchday) continue;
    const match = day.matches.find((m) => m.home === team.id || m.away === team.id);
    if (!match || state.results[key]?.[day.matchday]?.[`${match.home}-${match.away}`]) continue;
    return { home: match.home, away: match.away, matchday: day.matchday, now: false };
  }
  return null;
}

/** Qué otra competición se juega en la fecha actual (Copa, internacional…), o null. */
export function otherCompetitionNow(state) {
  const event = listDateEvents(state, state.currentMatchday).find((item) => item.type !== 'league' && item.status !== 'completed');
  return event ? (event.label || event.type) : null;
}

/** Últimos resultados de liga del usuario (más reciente primero): { opponent, home, gf, ga, letter }. */
export function recentResults(state, count = 5) {
  const team = getTeamById(state, state.userTeamId);
  const results = state.results[divisionKey(team)] || {};
  const out = [];
  const days = Object.keys(results).map(Number).sort((a, b) => b - a);
  for (const day of days) {
    for (const [key, r] of Object.entries(results[day])) {
      const parts = key.split('-'); // «d1-3-d1-12»: ids con la misma forma a cada lado
      const homeId = parts.slice(0, parts.length / 2).join('-');
      const awayId = parts.slice(parts.length / 2).join('-');
      if (homeId !== team.id && awayId !== team.id) continue;
      const isHome = homeId === team.id;
      const gf = isHome ? r.homeGoals : r.awayGoals;
      const ga = isHome ? r.awayGoals : r.homeGoals;
      out.push({ opponentId: isHome ? awayId : homeId, home: isHome, gf, ga, letter: gf > ga ? 'W' : gf < ga ? 'L' : 'D', matchday: day });
      if (out.length >= count) return out;
    }
  }
  return out;
}

/** Filas de la clasificación centradas en el usuario (hasta `size`). */
export function miniTable(state, size = 7) {
  const team = getTeamById(state, state.userTeamId);
  const rows = team.division === 1 ? state.firstStandings : state.secondStandings;
  const index = Math.max(0, rows.findIndex((r) => r.teamId === team.id));
  const start = Math.max(0, Math.min(index - Math.floor(size / 2), rows.length - size));
  return rows.slice(start, start + size).map((row, i) => ({ ...row, position: row.position || start + i + 1 }));
}
