import { applyInsolvency } from './solvency.js';
import { expireYouth, generateYouthProspect } from './youth.js';
import { compactOldMatches } from './archive.js';
import { evaluateSeasonObjective, setSeasonObjective } from './board.js';
import { allTeams, getTeamById, sortStandings } from '../core/state.js';
import { getSeasonAwards } from './awards.js';
import { priorityByType } from './calendar.js';
import { simulateDateByEvent } from './dateRunner.js';
import { closeForeignSeason } from './foreignLeagues.js';
import { startNationalTournament, tournamentAfterSeason } from './nationalTournament.js';
import { computeEuropeSlots } from './europeSlots.js';
import { assignSeasonPrizeMoney, registerFinancialEvent } from './finance.js';
import { archivePlayers, pushSeasonHistory, registerClubSeasonSnapshot, registerTeamTitle } from './history.js';
import { getLeagueTopScorerTable } from './league.js';
import { autoPickLineup } from './lineups.js';
import { ageAndEvolveSquads, resetSeasonStats } from './players.js';
import { generateDoubleRoundRobin } from './scheduler.js';
import { generateSponsorshipOffers, payRecurringSponsorships } from './sponsorships.js';
import { totalLeagueRounds } from './rules.js';
import { getTournament, getTournamentSpec, tournamentSpecs } from './tournamentSpecs.js';
import { ensureTournamentInventory, rebuildSeasonCompetitionState } from './tournaments.js';

function registerInternationalPalmares(state, competitionKey, competitionName, championName, runnerUpName = null, finalScore = null) {
  if (!championName) throw new Error(`No se puede registrar palmarés de ${competitionName} sin campeón en temporada ${state.season}.`);
  state.history.internationalPalmares = state.history.internationalPalmares || {};
  const list = Array.isArray(state.history.internationalPalmares[competitionKey]) ? [...state.history.internationalPalmares[competitionKey]] : [];
  const duplicateSeason = list.find((entry) => entry.season === state.season);
  if (duplicateSeason) {
    throw new Error(`Palmarés duplicado detectado para ${competitionName} en temporada ${state.season}.`);
  }
  const snapshot = {
    season: state.season,
    year: state.year,
    competition: competitionName,
    champion: championName,
    runnerUp: runnerUpName || null,
    finalScore: finalScore || null,
  };
  list.push(typeof structuredClone === 'function' ? structuredClone(snapshot) : JSON.parse(JSON.stringify(snapshot)));
  state.history.internationalPalmares[competitionKey] = list;
}

function runnerUpAndScoreFromFinal(finalMatch, championTeamId) {
  if (!finalMatch || !championTeamId) return { runnerUpName: null, finalScore: null };
  const runnerUpName = finalMatch.winnerId === finalMatch.homeTeamId ? finalMatch.awayName : finalMatch.homeName;
  const baseScore = finalMatch.leg1?.score || null;
  return { runnerUpName, finalScore: baseScore };
}

function validateInternationalEditionForHistory(state, key) {
  const tournament = getTournament(state, key);
  const spec = getTournamentSpec(key, state);
  if (!spec || state.season < spec.requiredFromSeason) return { shouldRegister: false };
  if (tournament?.skipped) return { shouldRegister: false };
  if (!tournament?.championTeamId || !tournament?.championName) {
    throw new Error(`Competición ${spec.title} sin campeón resuelto en temporada ${state.season}.`);
  }
  const finalRound = tournament.rounds?.find((round) => round.round === 'Final');
  const finalMatch = finalRound?.matches?.[0] || null;
  if (!finalRound?.done || !finalMatch?.winnerId) {
    throw new Error(`Final no resuelta en ${spec.title} (temporada ${state.season}).`);
  }
  return { shouldRegister: true, tournament, finalMatch, spec };
}

function freezeDivisionStandings(state, divisionKey, standings) {
  return standings.map((row) => {
    const team = getTeamById(state, row.teamId);
    return {
      position: row.position,
      teamId: row.teamId,
      teamName: team?.name || row.teamId,
      points: row.points,
      gf: row.gf,
      ga: row.ga,
      gd: row.gd,
      wins: row.wins,
      draws: row.draws,
      losses: row.losses,
      division: divisionKey,
    };
  });
}

function storeSeasonFinalStandings(state) {
  state.history.finalStandingsBySeason = state.history.finalStandingsBySeason || [];
  const payload = {
    season: state.season,
    year: state.year,
    d1: freezeDivisionStandings(state, 'd1', state.firstStandings),
    d2: freezeDivisionStandings(state, 'd2', state.secondStandings),
  };
  const index = state.history.finalStandingsBySeason.findIndex((item) => item.season === state.season);
  const snapshot = typeof structuredClone === 'function' ? structuredClone(payload) : JSON.parse(JSON.stringify(payload));
  if (index >= 0) state.history.finalStandingsBySeason[index] = snapshot;
  else state.history.finalStandingsBySeason.push(snapshot);
}

function requiredTournaments(state) {
  return Object.values(tournamentSpecs(state))
    .filter((spec) => state.season >= spec.requiredFromSeason)
    .map((spec) => ({ key: spec.key, exists: true }))
    .filter(({ key }) => !getTournament(state, key)?.skipped);
}

function isTournamentResolved(tournament) {
  if (!tournament) return false;
  if (tournament.championTeamId && tournament.championName) return true;
  const finalRound = tournament.rounds?.find((round) => round.round === 'Final');
  return Boolean(finalRound?.done && finalRound?.winners?.length === 1);
}

function resolvePendingTournamentEvents(state) {
  ensureTournamentInventory(state);
  const mandatory = requiredTournaments(state).map((item) => item.key);
  mandatory.forEach((key) => {
    const tournament = getTournament(state, key);
    if (!tournament || isTournamentResolved(tournament)) return;
    const unresolvedRounds = (tournament.rounds || []).filter((round) => !round.done).map((round) => round.round);
    (state.seasonCalendar || []).forEach((event) => {
      if (event.competitionId === key && unresolvedRounds.includes(event.round)) event.status = 'pending';
    });
  });

  const pendingEvents = (state.seasonCalendar || [])
    .filter((event) => event.status !== 'completed' && (event.type === 'cup' || event.type === 'international' || event.type === 'supercup'))
    .sort((a, b) => a.dateIndex - b.dateIndex || priorityByType(a.type) - priorityByType(b.type));

  pendingEvents.forEach((event) => {
    const reports = [];
    simulateDateByEvent(state, event, reports);
  });
}

export function ensureCompetitionsResolvedBeforeClosure(state) {
  resolvePendingTournamentEvents(state);
  const unresolved = requiredTournaments(state)
    .map(({ key }) => ({ key, tournament: getTournament(state, key) }))
    .filter(({ tournament }) => !isTournamentResolved(tournament))
    .map(({ key, tournament }) => ({
      key,
      title: tournament?.title || key,
    }));
  return { ok: unresolved.length === 0, unresolved };
}

export function finalizeSeason(state) {
  expireYouth(state);
  sortStandings(state.firstStandings);
  sortStandings(state.secondStandings);
  evaluateSeasonObjective(state);

  const firstChampion = getTeamById(state, state.firstStandings[0].teamId);
  const { promotions } = state.rules;
  const promoted = state.secondStandings.slice(0, promotions).map((row) => getTeamById(state, row.teamId));
  const relegated = state.firstStandings.slice(state.firstStandings.length - promotions).map((row) => getTeamById(state, row.teamId));
  const secondChampion = getTeamById(state, state.secondStandings[0]?.teamId);

  const cup = getTournament(state, 'cup');
  const supercup = getTournament(state, 'supercup');
  const internationalSupercup = getTournament(state, 'internationalSupercup');
  const champions = getTournament(state, 'champions');
  const cupWinners = getTournament(state, 'cupWinners');
  const continental2 = getTournament(state, 'continental2');

  computeEuropeSlots(state, cup?.championTeamId);

  const awards = getSeasonAwards(state);
  const leagueTopScorers = getLeagueTopScorerTable(state, 1, 10);

  const summary = {
    season: state.season,
    year: state.year,
    leagueChampion: firstChampion.name,
    secondDivisionChampion: secondChampion?.name || 'Pendiente',
    cupChampion: cup?.championName || 'Pendiente',
    supercupWinner: supercup?.championName || (supercup?.skipped ? 'No disputada' : 'Pendiente'),
    internationalSupercupWinner: internationalSupercup?.championName || (internationalSupercup?.skipped ? 'No disputada' : 'Pendiente'),
    championsWinner: state.season > 1 ? (champions?.championName || 'Pendiente') : 'No disputada',
    cupWinnersWinner: state.season > 1 ? (cupWinners?.championName || 'Pendiente') : 'No disputada',
    continental2Winner: state.season > 1 ? (continental2?.championName || 'Pendiente') : 'No disputada',
    relegated: relegated.map((team) => team.name),
    promoted: promoted.map((team) => team.name),
    europeQualified: {
      champions: state.europeSlots.champions.map((t) => t.name),
      cupWinners: state.europeSlots.cupWinners.map((t) => t.name),
      continental2: state.europeSlots.continental2.map((t) => t.name),
    },
    awards,
  };

  assignSeasonPrizeMoney(state, summary, promoted);
  summary.insolvent = applyInsolvency(state, promoted, relegated);
  summary.relegated = relegated.map((team) => team.name);
  summary.promoted = promoted.map((team) => team.name);
  storeSeasonFinalStandings(state);

  ['supercup', 'internationalSupercup', 'champions', 'cupWinners', 'continental2'].forEach((competitionKey) => {
    const validation = validateInternationalEditionForHistory(state, competitionKey);
    if (!validation.shouldRegister) return;
    const { runnerUpName, finalScore } = runnerUpAndScoreFromFinal(validation.finalMatch, validation.tournament.championTeamId);
    registerInternationalPalmares(
      state,
      competitionKey,
      validation.spec.title,
      validation.tournament.championName,
      runnerUpName,
      finalScore,
    );
  });

  registerTeamTitle(state, firstChampion.id, 'league', state.season);
  if (state.secondStandings[0]?.teamId) registerTeamTitle(state, state.secondStandings[0].teamId, 'league2', state.season);
  if (cup?.championTeamId) registerTeamTitle(state, cup.championTeamId, 'cup', state.season);
  if (supercup?.championTeamId && !String(supercup.championTeamId).startsWith('ext:')) registerTeamTitle(state, supercup.championTeamId, 'supercup', state.season);
  if (internationalSupercup?.championTeamId && !String(internationalSupercup.championTeamId).startsWith('ext:')) registerTeamTitle(state, internationalSupercup.championTeamId, 'internationalSupercup', state.season);
  if (champions?.championTeamId && !String(champions.championTeamId).startsWith('ext:')) registerTeamTitle(state, champions.championTeamId, 'champions', state.season);
  if (cupWinners?.championTeamId && !String(cupWinners.championTeamId).startsWith('ext:')) registerTeamTitle(state, cupWinners.championTeamId, 'cupWinners', state.season);
  if (continental2?.championTeamId && !String(continental2.championTeamId).startsWith('ext:')) registerTeamTitle(state, continental2.championTeamId, 'continental2', state.season);

  [...state.firstStandings, ...state.secondStandings].forEach((row) => {
    const team = getTeamById(state, row.teamId);
    registerClubSeasonSnapshot(state, team, row, state.season, state.year);
  });

  state.history.globalBySeason.push({
    season: state.season,
    year: state.year,
    leagueChampion: summary.leagueChampion,
    cupChampion: summary.cupChampion,
    europeQualified: summary.europeQualified,
    promoted: summary.promoted,
    relegated: summary.relegated,
    pichichi: awards.pichichi,
    zamora: awards.zamora,
  });
  state.history.leagueTopScorerWinners = state.history.leagueTopScorerWinners || [];
  if (leagueTopScorers[0]) {
    state.history.leagueTopScorerWinners.push({
      season: state.season,
      year: state.year,
      ...leagueTopScorers[0],
    });
  }

  pushSeasonHistory(state, summary);
  if (!state.history.seasons.some((entry) => entry.season === summary.season)) {
    throw new Error(`No se pudo persistir el histórico de la temporada ${summary.season}`);
  }

  const external = closeForeignSeason(state);
  state.europeExternal.leagues = external.leagues;
  // Historial compacto (las tablas completas solo se guardan de la última temporada).
  state.europeExternal.history.push({
    season: external.season,
    leagues: external.leagues.map((l) => ({ key: l.key, name: l.name, champion: l.champion, cupChampion: l.cupChampion })),
    qualifiers: external.qualifiers,
  });

  const stayFirst = state.firstStandings.map((row) => getTeamById(state, row.teamId)).filter((team) => !relegated.includes(team));
  const staySecond = state.secondStandings.map((row) => getTeamById(state, row.teamId)).filter((team) => !promoted.includes(team));

  state.firstDivision = [...stayFirst, ...promoted].map((team) => ({ ...team, division: 1 }));
  state.secondDivision = [...relegated, ...staySecond].map((team) => ({ ...team, division: 2 }));

  const userClub = getTeamById(state, state.userTeamId);
  if (userClub?.finances?.gate) registerFinancialEvent(state, userClub, { type: 'gate', amount: userClub.finances.gate, text: `Taquilla de la temporada ${state.season} (ya cobrada partido a partido)` });
  ageAndEvolveSquads(state);
  allTeams(state).forEach((team) => {
    resetSeasonStats(team);
    team.lineup = autoPickLineup(team, team.tactics.formation);
  });

  const seasonKey = `S${state.season}`;
  const existingMoves = state.history.transfersBySeason[seasonKey] || [];
  state.history.transfersBySeason[seasonKey] = [...state.transferHistory, ...existingMoves].slice(0, 250);
  state.transferHistory = [];
  // Las ofertas ya resueltas de temporadas pasadas no hacen falta: solo se guardan las abiertas.
  state.transferOffers = (state.transferOffers || []).filter((offer) => ['pending', 'counter'].includes(offer.status) && offer.season >= state.season);

  state.season += 1;
  state.year += 1;
  compactOldMatches(state);
  state.currentMatchday = 1;
  state.maxMatchday = totalLeagueRounds(state);
  state.transferWindow = 'summer';
  state.winterWindowOpened = false;
  state.results = { d1: {}, d2: {} };
  state.firstSchedule = generateDoubleRoundRobin(state.firstDivision.map((team) => team.id));
  state.secondSchedule = generateDoubleRoundRobin(state.secondDivision.map((team) => team.id));
  state.firstStandings = state.firstDivision.map((team) => ({ teamId: team.id, points: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, gd: 0, position: 0 }));
  state.secondStandings = state.secondDivision.map((team) => ({ teamId: team.id, points: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, gd: 0, position: 0 }));
  sortStandings(state.firstStandings);
  sortStandings(state.secondStandings);

  rebuildSeasonCompetitionState(state, { forceCalendar: true });
  payRecurringSponsorships(state);
  generateSponsorshipOffers(state);
  archivePlayers(state);
  setSeasonObjective(state);
  generateYouthProspect(state);
  const kind = tournamentAfterSeason(state.season - 1);
  if (kind) startNationalTournament(state, kind);
}

export function repairStuckSeasonTransition(state) {
  if (state.currentMatchday <= state.maxMatchday) return { repaired: false };
  const hasSnapshot = state.history?.seasons?.some((entry) => entry.season === state.season);
  if (hasSnapshot) return { repaired: false };

  const seasonCheck = ensureCompetitionsResolvedBeforeClosure(state);
  if (!seasonCheck.ok) {
    state.currentMatchday = state.maxMatchday;
    return { repaired: true, blocked: true, unresolved: seasonCheck.unresolved };
  }

  finalizeSeason(state);
  return { repaired: true, finalized: true };
}
