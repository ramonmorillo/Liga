import { euNationalities, namePools, nonEuNationalities } from '../../data/names.js';
import { pick, randInt, random, uid } from '../core/rng.js';
import { allTeams, START_YEAR } from '../core/state.js';
import { generateAttributes, overallFromAttrs } from './attributes.js';
import { autoPickLineup } from './lineups.js';
import { computePlayerStatus, ensurePlayerStatus } from './playerStatus.js';
import { developPlayer, PERSONALITIES } from './progression.js';
import { resetTrainingLog, trainingBoost } from './training.js';
import { createSpecificPosition } from './positions.js';
import { roundsForTeams } from './rules.js';
import { marketValue } from './valuation.js';

function createContractEndYear(currentYear = START_YEAR) {
  return currentYear + randInt(1, 5);
}

export function createPlayer(teamId, idx, position, base, nonEuRemaining, age = randInt(17, 35), currentYear = START_YEAR) {
  const isNonEu = nonEuRemaining > 0 && random() < 0.14;
  const nationality = isNonEu ? pick(nonEuNationalities) : pick(euNationalities);
  const pools = namePools[nationality] || namePools.España;
  const target = Math.max(47, Math.min(92, Math.round(base + randInt(-8, 8))));
  const id = uid(`${teamId}-p`);
  const specificPosition = createSpecificPosition(position, id);
  const attrs = generateAttributes(specificPosition, target);
  const overall = overallFromAttrs(attrs, specificPosition);
  const potential = Math.max(overall, Math.min(95, overall + randInt(1, 9)));
  const contractEndYear = createContractEndYear(currentYear);
  const value = Math.max(250000, Math.round(marketValue({ overall, potential, age, position }, contractEndYear - currentYear) + randInt(-220000, 220000)));
  const clause = Math.round(value * randInt(3, 9));

  return {
    id,
    name: pick(pools.first),
    surname: pick(pools.last),
    age,
    nationality,
    position,
    specificPosition,
    attrs,
    overall,
    potential,
    form: randInt(60, 90),
    energy: randInt(68, 100),
    morale: randInt(62, 95),
    value,
    clause,
    nonEu: isNonEu,
    personality: pick(PERSONALITIES),
    seasonGoals: 0,
    leagueGoals: 0,
    leagueMatches: 0,
    seasonConceded: 0,
    contractEndYear,
    history: { seasons: 0, clubs: [], goals: 0, titles: [] },
    previousOverall: overall,
    previousForm: null,
    previousMorale: null,
    playerStatus: { trend: 'stable', injurySeverity: null, injuryGamesRemaining: 0, current: 'stable', lastUpdatedSeason: 1 },
  };
}

export function createYouthPlayer(team, stateYear, position = 'MED') {
  const youth = createPlayer(
    team.id,
    team.squad.length + 1,
    position,
    Math.max(49, team.strength - 10),
    0,
    17,
    stateYear,
  );
  youth.potential = Math.max(youth.overall + 4, Math.min(84, youth.overall + randInt(6, 12)));
  youth.contractEndYear = stateYear + 3;
  youth.history.clubs.push(team.id);
  return youth;
}

export function resetSeasonStats(team) {
  team.seasonStats = { points: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, gd: 0 };
  team.stadium.seasonAttendanceTotal = 0;
  team.stadium.seasonHomeMatches = 0;
  team.stadium.lastAttendance = null;
  team.stadium.lastOccupancy = null;
  team.finances.transferIn = 0;
  team.finances.transferOut = 0;
  team.finances.prizes = 0;
  team.finances.gate = 0;

  team.squad.forEach((player) => {
    player.seasonGoals = 0;
    player.leagueGoals = 0;
    player.leagueMatches = 0;
    player.seasonConceded = 0;
    player.energy = randInt(76, 100);
    player.form = Math.min(100, Math.max(50, player.form + randInt(-6, 6)));
    player.morale = Math.min(100, Math.max(45, player.morale + randInt(-5, 7)));
    player.previousForm = player.form;
    player.previousMorale = player.morale;
    ensurePlayerStatus(player);
    computePlayerStatus(player);
  });
}

export function ageAndEvolveSquads(state) {
  const marketSeasonKey = `S${state.season}`;
  state.history.transfersBySeason[marketSeasonKey] = state.history.transfersBySeason[marketSeasonKey] || [];

  const logSquadMovement = (team, payload) => {
    const move = {
      season: state.season,
      year: state.year,
      teamId: team.id,
      teamName: team.name,
      ...payload,
    };
    team.marketHistory = team.marketHistory || [];
    team.marketHistory.unshift(move);
    team.marketHistory = team.marketHistory.slice(0, 220);
    state.history.transfersBySeason[marketSeasonKey].unshift(move);
    state.history.transfersBySeason[marketSeasonKey] = state.history.transfersBySeason[marketSeasonKey].slice(0, 500);
  };

  const requiredByPosition = { POR: 2, DEF: 6, MED: 6, DEL: 4 };
  const renewalCost = (player) => Math.max(180000, Math.round(player.value * 0.04));

  allTeams(state).forEach((team) => {
    const leftByContract = [];
    const boost = trainingBoost(team);
    const divisionRounds = roundsForTeams((team.division === 1 ? state.firstDivision : state.secondDivision).length);
    team.squad.forEach((player) => {
      player.age += 1;
      player.previousOverall = player.overall;
      player.previousForm = player.form;
      player.previousMorale = player.morale;
      developPlayer(player, player.leagueMatches / divisionRounds, boost);
      if (player.age > 33 && random() < 0.18) player.retired = true;
      player.history.seasons += 1;
      player.history.goals += player.seasonGoals;
      ensurePlayerStatus(player);
      computePlayerStatus(player);
      if (!player.contractEndYear || player.contractEndYear <= state.year) {
        const renewAmount = renewalCost(player);
        if (team.budget >= renewAmount) {
          team.budget -= renewAmount;
          player.contractEndYear = state.year + randInt(1, 4);
        } else {
          player.leftByContract = true;
          leftByContract.push(player);
          logSquadMovement(team, {
            type: 'contract-expired',
            operation: 'Salida',
            playerName: `${player.name} ${player.surname}`,
            role: player.position,
            cost: 0,
            note: 'No renovado por falta de presupuesto',
          });
        }
      }
      player.value = marketValue(player, Math.max(0, (player.contractEndYear || state.year) - state.year));
      player.clause = Math.round(player.value * randInt(3, 10));
    });

    resetTrainingLog(team);
    team.squad = team.squad.filter((player) => !player.retired && !player.leftByContract);

    leftByContract.forEach((departed) => {
      const cannotAffordMarket = team.budget < Math.max(2000000, departed.value * 0.45);
      if (!cannotAffordMarket) return;
      const promoted = createYouthPlayer(team, state.year, departed.position);
      team.squad.push(promoted);
      logSquadMovement(team, {
        type: 'youth-promotion',
        operation: 'Promoción',
        playerName: `${promoted.name} ${promoted.surname}`,
        role: promoted.position,
        cost: 0,
        note: `Ascenso juvenil automático (17 años) para cubrir baja de ${departed.name} ${departed.surname}`,
      });
    });

    const byPosition = (pos) => team.squad.filter((p) => p.position === pos).length;
    Object.entries(requiredByPosition).forEach(([position, minimum]) => {
      while (byPosition(position) < minimum) {
        const promoted = createYouthPlayer(team, state.year, position);
        team.squad.push(promoted);
        logSquadMovement(team, {
          type: 'youth-promotion',
          operation: 'Promoción',
          playerName: `${promoted.name} ${promoted.surname}`,
          role: position,
          cost: 0,
          note: 'Promoción para mantener mínimo funcional de plantilla',
        });
      }
    });

    while (team.squad.length < 24) {
      const posPool = ['POR', 'DEF', 'DEF', 'MED', 'MED', 'DEL'];
      const position = pick(posPool);
      const youth = createYouthPlayer(team, state.year, position);
      team.squad.push(youth);
      logSquadMovement(team, {
        type: 'youth-promotion',
        operation: 'Promoción',
        playerName: `${youth.name} ${youth.surname}`,
        role: position,
        cost: 0,
        note: 'Promoción de cantera para completar plantilla',
      });
    }

    team.lineup = autoPickLineup(team, team.tactics.formation);
  });
}
