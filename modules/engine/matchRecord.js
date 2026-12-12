import { uid } from '../core/rng.js';
import { applyPlayerInjury } from './playerStatus.js';

export function createMatchRecord(state, payload) {
  const id = payload.id || uid(`S${state.season}-D${payload.dateIndex}-${payload.competition}-${payload.homeTeamId}-${payload.awayTeamId}`);
  const record = {
    id,
    season: state.season,
    dateIndex: payload.dateIndex,
    week: payload.dateIndex,
    matchday: payload.matchday ?? null,
    division: payload.division || null,
    competition: payload.competition,
    competitionLabel: payload.competitionLabel,
    round: payload.round || null,
    leg: payload.leg || null,
    homeTeamId: payload.homeTeamId,
    awayTeamId: payload.awayTeamId,
    homeName: payload.homeName,
    awayName: payload.awayName,
    homeGoals: payload.result.homeGoals,
    awayGoals: payload.result.awayGoals,
    score: `${payload.result.homeGoals}-${payload.result.awayGoals}`,
    goals: payload.result.goals || [],
    cards: payload.result.cards || [],
    injuries: payload.result.injuries || [],
    events: payload.result.events || [],
    stats: {
      possession: [payload.result.homePossession, payload.result.awayPossession],
      shots: [payload.result.homeShots, payload.result.awayShots],
      shotsOnTarget: [payload.result.homeShotsOnTarget, payload.result.awayShotsOnTarget],
    },
    mvp: payload.result.mvp,
    attendance: payload.result.attendance,
    summaryText: payload.result.summaryText,
    extraTime: payload.extraTime || false,
    penalties: payload.penalties || null,
    resolutionText: payload.resolutionText || null,
  };

  state.matchArchive[id] = record;
  return record;
}

export function applyMatchInjuries(homeTeam, awayTeam, injuries = []) {
  injuries.forEach((injury) => {
    const team = injury.side === 'home' ? homeTeam : awayTeam;
    const player = team?.squad?.find((item) => item.id === injury.playerId);
    if (!player) return;
    applyPlayerInjury(player, injury.severity);
  });
}
