import { hasEventPlayableDetail } from './calendar.js';
import { playTournamentEvent } from './cups.js';
import { playForeignUpTo } from './foreignLeagues.js';
import { playLeagueDate } from './league.js';
import { getTournament } from './tournamentSpecs.js';

export function simulateDateByEvent(state, event, allReports) {
  if (event.type === 'league') {
    const firstReport = playLeagueDate(state, event, 'd1');
    const secondReport = playLeagueDate(state, event, 'd2');
    allReports.push(...firstReport, ...secondReport);
    playForeignUpTo(state, event.matchday);
    event.status = 'completed';
    return;
  }

  if (event.type === 'cup') {
    playTournamentEvent(state, getTournament(state, 'cup'), event);
    event.status = hasEventPlayableDetail(state, event) ? 'completed' : 'pending';
    return;
  }

  if (event.type === 'international') {
    playTournamentEvent(state, getTournament(state, event.competitionId), event);
    event.status = hasEventPlayableDetail(state, event) ? 'completed' : 'pending';
    return;
  }

  if (event.type === 'supercup') {
    playTournamentEvent(state, getTournament(state, event.competitionId), event);
    event.status = hasEventPlayableDetail(state, event) ? 'completed' : 'idle';
    return;
  }

  event.status = 'idle';
}
