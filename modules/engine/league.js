import { countryOf } from '../../data/countries.js';
import { settleGate } from './gate.js';
import { sortStandings } from '../core/state.js';
import { moodFromMomentum } from './clubs.js';
import { evaluateCoachStatus } from './coaches.js';
import { autoPickLineup } from './lineups.js';
import { simulateMatch } from './match.js';
import { applyMatchInjuries, createMatchRecord } from './matchRecord.js';

function applyResult(standings, homeTeam, awayTeam, result, homeLineup = null, awayLineup = null) {
  const home = standings.find((row) => row.teamId === homeTeam.id);
  const away = standings.find((row) => row.teamId === awayTeam.id);

  home.gf += result.homeGoals;
  home.ga += result.awayGoals;
  away.gf += result.awayGoals;
  away.ga += result.homeGoals;

  homeTeam.seasonStats.gf += result.homeGoals;
  homeTeam.seasonStats.ga += result.awayGoals;
  awayTeam.seasonStats.gf += result.awayGoals;
  awayTeam.seasonStats.ga += result.homeGoals;

  if (result.homeGoals > result.awayGoals) {
    home.wins += 1;
    home.points += 3;
    away.losses += 1;
    homeTeam.seasonStats.wins += 1;
    awayTeam.seasonStats.losses += 1;
    homeTeam.supporterMomentum += 5;
    awayTeam.supporterMomentum -= 5;
    homeTeam.lastResult = 'W';
    awayTeam.lastResult = 'L';
  } else if (result.homeGoals < result.awayGoals) {
    away.wins += 1;
    away.points += 3;
    home.losses += 1;
    awayTeam.seasonStats.wins += 1;
    homeTeam.seasonStats.losses += 1;
    awayTeam.supporterMomentum += 5;
    homeTeam.supporterMomentum -= 5;
    homeTeam.lastResult = 'L';
    awayTeam.lastResult = 'W';
  } else {
    homeTeam.lastResult = 'D';
    awayTeam.lastResult = 'D';
    home.draws += 1;
    away.draws += 1;
    home.points += 1;
    away.points += 1;
    homeTeam.seasonStats.draws += 1;
    awayTeam.seasonStats.draws += 1;
    homeTeam.supporterMomentum += 1;
    awayTeam.supporterMomentum += 1;
  }

  home.gd = home.gf - home.ga;
  away.gd = away.gf - away.ga;

  homeTeam.seasonStats.points = home.points;
  awayTeam.seasonStats.points = away.points;
  homeTeam.seasonStats.gd = home.gd;
  awayTeam.seasonStats.gd = away.gd;

  result.goals.forEach((event) => {
    const team = event.side === 'home' ? homeTeam : awayTeam;
    const player = team.squad.find((item) => item.id === event.playerId);
    if (player) {
      player.seasonGoals += 1;
      player.leagueGoals = (player.leagueGoals || 0) + 1;
    }
  });
  [homeLineup, awayLineup].forEach((lineup, idx) => {
    if (!lineup?.starters?.length) return;
    const team = idx === 0 ? homeTeam : awayTeam;
    lineup.starters.forEach((playerId) => {
      const player = team.squad.find((item) => item.id === playerId);
      if (player) player.leagueMatches = (player.leagueMatches || 0) + 1;
    });
  });

  homeTeam.stadium.lastAttendance = result.attendance.attendance;
  homeTeam.stadium.lastOccupancy = result.attendance.occupancy;
  homeTeam.stadium.seasonAttendanceTotal += result.attendance.attendance;
  homeTeam.stadium.seasonHomeMatches += 1;

  homeTeam.fanMood = moodFromMomentum(homeTeam.supporterMomentum);
  awayTeam.fanMood = moodFromMomentum(awayTeam.supporterMomentum);
}

export function playLeagueDate(state, dateEvent, divisionKey) {
  const schedule = divisionKey === 'd1' ? state.firstSchedule : state.secondSchedule;
  const standings = divisionKey === 'd1' ? state.firstStandings : state.secondStandings;
  const teams = divisionKey === 'd1' ? state.firstDivision : state.secondDivision;
  const byId = Object.fromEntries(teams.map((team) => [team.id, team]));
  const day = schedule.find((entry) => entry.matchday === dateEvent.matchday);
  if (!day) return [];

  state.results[divisionKey][dateEvent.matchday] = state.results[divisionKey][dateEvent.matchday] || {};
  const report = [];

  day.matches.forEach((match) => {
    const key = `${match.home}-${match.away}`;
    if (state.results[divisionKey][dateEvent.matchday][key]) return;

    const homeTeam = byId[match.home];
    const awayTeam = byId[match.away];
    if (!homeTeam.lineup?.starters?.length) homeTeam.lineup = autoPickLineup(homeTeam, homeTeam.tactics.formation);
    if (!awayTeam.lineup?.starters?.length) awayTeam.lineup = autoPickLineup(awayTeam, awayTeam.tactics.formation);

    const homeStanding = standings.find((row) => row.teamId === homeTeam.id)?.position || null;
    const awayStanding = standings.find((row) => row.teamId === awayTeam.id)?.position || null;
    const isBigMatch = Boolean(
      (homeStanding && awayStanding && homeStanding <= 6 && awayStanding <= 6)
      || Math.abs(homeTeam.prestige - awayTeam.prestige) <= 8,
    );
    const result = simulateMatch(homeTeam, awayTeam, homeTeam.lineup, awayTeam.lineup, {
      competitionLabel: 'Liga',
      matchday: dateEvent.matchday,
      maxMatchday: state.leagueMatchdays || state.firstSchedule.length,
      homeStanding,
      awayStanding,
      isBigMatch,
      preset: state.presetResults?.[key],
    });
    settleGate(state, homeTeam, result, { competitionKey: 'league', isBigMatch });
    applyMatchInjuries(homeTeam, awayTeam, result.injuries);
    const record = createMatchRecord(state, {
      dateIndex: dateEvent.dateIndex,
      matchday: dateEvent.matchday,
      division: divisionKey,
      competition: 'league',
      competitionLabel: divisionKey === 'd1' ? `Liga ${countryOf(state).firstShort}` : `Liga ${countryOf(state).secondShort || 'Segunda'}`,
      homeTeamId: homeTeam.id,
      awayTeamId: awayTeam.id,
      homeName: homeTeam.name,
      awayName: awayTeam.name,
      result,
    });

    state.results[divisionKey][dateEvent.matchday][key] = { ...result, matchId: record.id };
    applyResult(standings, homeTeam, awayTeam, result, homeTeam.lineup, awayTeam.lineup);
    dateEvent.matches.push(record.id);

    report.push({
      key,
      division: divisionKey,
      homeTeamId: homeTeam.id,
      awayTeamId: awayTeam.id,
      homeName: homeTeam.name,
      awayName: awayTeam.name,
      score: `${result.homeGoals}-${result.awayGoals}`,
      topScorers: result.goals.map((goal) => ({ name: goal.playerName, minute: goal.minute, teamName: goal.side === 'home' ? homeTeam.name : awayTeam.name })),
      cards: result.cards.map((card) => ({ name: card.playerName, minute: card.minute, kind: card.type, teamName: card.side === 'home' ? homeTeam.name : awayTeam.name })),
      injuries: result.injuries.map((injury) => ({ name: injury.playerName, minute: injury.minute, teamName: injury.side === 'home' ? homeTeam.name : awayTeam.name })),
      mvp: result.mvp,
      attendance: result.attendance,
    });
  });

  sortStandings(standings);
  teams.forEach((team) => evaluateCoachStatus(team, standings, state));
  return report;
}

export function getLeagueTopScorerTable(state, division = 1, limit = 10) {
  const teams = division === 1 ? state.firstDivision : state.secondDivision;
  const rows = teams
    .flatMap((team) => team.squad.map((player) => ({ player, team })))
    .filter(({ player }) => (player.leagueGoals || 0) > 0)
    .sort((a, b) => (b.player.leagueGoals || 0) - (a.player.leagueGoals || 0)
      || (b.player.leagueMatches || 0) - (a.player.leagueMatches || 0)
      || b.player.overall - a.player.overall)
    .slice(0, limit)
    .map(({ player, team }, idx) => ({
      position: idx + 1,
      playerId: player.id,
      teamId: team.id,
      playerName: `${player.name} ${player.surname}`,
      teamName: team.name,
      goals: player.leagueGoals || 0,
      matches: player.leagueMatches || 0,
      ratio: player.leagueMatches ? Number((player.leagueGoals / player.leagueMatches).toFixed(2)) : 0,
    }));
  return rows;
}
