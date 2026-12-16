import { settleGate } from './gate.js';
import { randInt, random, shuffle } from '../core/rng.js';
import { getTeamById } from '../core/state.js';
import { getExternalTournamentTeam } from './externalTeams.js';
import { simulateMatch } from './match.js';
import { applyMatchInjuries, createMatchRecord } from './matchRecord.js';
import { addNews } from './news.js';
import { getRoundByEvent } from './tournamentSpecs.js';

function ensureTieBreak(baseResult) {
  if (baseResult.homeGoals !== baseResult.awayGoals) {
    return {
      ...baseResult,
      extraTime: false,
      penalties: null,
      winnerSide: baseResult.homeGoals > baseResult.awayGoals ? 'home' : 'away',
      resolutionText: 'Tiempo reglamentario',
    };
  }

  const extraHome = random() < 0.35 ? 1 : 0;
  const extraAway = extraHome === 0 && random() < 0.35 ? 1 : 0;
  if (extraHome !== extraAway) {
    return {
      ...baseResult,
      homeGoals: baseResult.homeGoals + extraHome,
      awayGoals: baseResult.awayGoals + extraAway,
      score: `${baseResult.homeGoals + extraHome}-${baseResult.awayGoals + extraAway}`,
      extraTime: true,
      penalties: null,
      winnerSide: extraHome > extraAway ? 'home' : 'away',
      resolutionText: 'Resuelto en prórroga',
    };
  }

  const homePens = 3 + randInt(0, 2);
  const awayPens = homePens + (random() < 0.5 ? 1 : -1);
  return {
    ...baseResult,
    extraTime: true,
    penalties: { home: Math.max(0, homePens), away: Math.max(0, awayPens) },
    winnerSide: homePens > awayPens ? 'home' : 'away',
    resolutionText: 'Resuelto en penaltis',
  };
}

function resolveTwoLeggedWinner(pair) {
  const [firstLeg, secondLeg] = pair.legs;
  const homeAgg = firstLeg.homeGoals + secondLeg.awayGoals;
  const awayAgg = firstLeg.awayGoals + secondLeg.homeGoals;
  if (homeAgg > awayAgg) return { winnerRef: pair.homeRef, aggregate: `${homeAgg}-${awayAgg}` };
  if (awayAgg > homeAgg) return { winnerRef: pair.awayRef, aggregate: `${homeAgg}-${awayAgg}` };

  const tie = ensureTieBreak({ ...secondLeg, homeGoals: secondLeg.homeGoals, awayGoals: secondLeg.awayGoals });
  secondLeg.extraTime = tie.extraTime;
  secondLeg.penalties = tie.penalties;
  secondLeg.resolutionText = tie.resolutionText;
  if (tie.winnerSide === 'home') return { winnerRef: pair.awayRef, aggregate: `${homeAgg}-${awayAgg}` };
  return { winnerRef: pair.homeRef, aggregate: `${homeAgg}-${awayAgg}` };
}

function createPairingsFromEntrants(entrants) {
  const pairs = [];
  for (let i = 0; i < entrants.length; i += 2) {
    const homeRef = entrants[i];
    const awayRef = entrants[i + 1];
    if (!homeRef && !awayRef) continue;
    if (!awayRef || !homeRef) {
      pairs.push({ homeRef, awayRef, byeWinner: homeRef || awayRef, legs: [] });
      continue;
    }
    pairs.push({ homeRef, awayRef, legs: [], winnerRef: null, aggregate: null });
  }
  return pairs;
}

function getTournamentTeam(state, ref) {
  if (!ref) return null;
  if (ref.id?.startsWith('ext:')) return getExternalTournamentTeam(state, ref);
  return getTeamById(state, ref.id);
}

export function playTournamentEvent(state, tournament, dateEvent) {
  if (!tournament) return;
  const round = getRoundByEvent(tournament, dateEvent);
  if (!round || round.done) return;

  const legIndex = round.dates.indexOf(dateEvent.dateIndex) + 1;
  const isFirstLegOfRound = legIndex === 1;

  if (isFirstLegOfRound && !round.pairs.length) {
    const previousRound = tournament.rounds[tournament.rounds.indexOf(round) - 1];
    let entrants = previousRound?.winners?.length ? previousRound.winners : tournament.participants;
    // Equipos exentos de la 1.ª ronda (Copa con cuadro incompleto): pasan directamente a la siguiente.
    const exempt = new Set(previousRound ? [] : tournament.byeIds || []);
    const byes = (entrants || []).filter((team) => team && exempt.has(team.id));
    entrants = shuffle((entrants || []).filter((team) => team && !exempt.has(team.id)));
    round.pairs = [
      ...createPairingsFromEntrants(entrants),
      ...byes.map((team) => ({ homeRef: team, awayRef: null, byeWinner: team, legs: [] })),
    ];
    round.matches = [];
  }

  round.pairs.forEach((pair, pairIndex) => {
    if (!pair.awayRef) {
      pair.winnerRef = pair.byeWinner;
      return;
    }

    if (round.twoLegged && legIndex === 2 && !pair.legs[0]) return;

    const homeRef = !round.twoLegged || legIndex === 1 ? pair.homeRef : pair.awayRef;
    const awayRef = !round.twoLegged || legIndex === 1 ? pair.awayRef : pair.homeRef;
    const homeTeam = getTournamentTeam(state, homeRef);
    const awayTeam = getTournamentTeam(state, awayRef);
    const homeLineup = homeTeam?.lineup?.starters?.length ? homeTeam.lineup : { starters: [], bench: [] };
    const awayLineup = awayTeam?.lineup?.starters?.length ? awayTeam.lineup : { starters: [], bench: [] };

    if (!homeTeam || !awayTeam) return;
    const raw = simulateMatch(homeTeam, awayTeam, homeLineup, awayLineup, { competitionLabel: tournament.title });
    settleGate(state, homeTeam, raw, { competitionKey: tournament.key, round: round.round });
    applyMatchInjuries(homeTeam, awayTeam, raw.injuries);

    let resolved = { ...raw, extraTime: false, penalties: null, resolutionText: null };
    if (!round.twoLegged && (!round.twoLegged || round.round === 'Final')) {
      resolved = ensureTieBreak(raw);
    }

    const record = createMatchRecord(state, {
      dateIndex: dateEvent.dateIndex,
      competition: tournament.key,
      competitionLabel: tournament.title,
      round: round.round,
      leg: round.twoLegged ? legIndex : 1,
      homeTeamId: homeRef.id,
      awayTeamId: awayRef.id,
      homeName: homeRef.name,
      awayName: awayRef.name,
      result: resolved,
      extraTime: resolved.extraTime,
      penalties: resolved.penalties,
      resolutionText: resolved.resolutionText,
    });

    dateEvent.matches.push(record.id);
    pair.legs[legIndex - 1] = {
      matchId: record.id,
      homeGoals: resolved.homeGoals,
      awayGoals: resolved.awayGoals,
      homeName: homeRef.name,
      awayName: awayRef.name,
      extraTime: resolved.extraTime,
      penalties: resolved.penalties,
      resolutionText: resolved.resolutionText,
      playedAs: { homeRef, awayRef },
    };

    const existing = round.matches.find((m) => m.pairIndex === pairIndex);
    const scoreLabel = `${resolved.homeGoals}-${resolved.awayGoals}${resolved.penalties ? ` (p. ${resolved.penalties.home}-${resolved.penalties.away})` : ''}`;
    if (existing) {
      existing[`leg${legIndex}`] = { score: scoreLabel, matchId: record.id };
    } else {
      round.matches.push({
        pairIndex,
        homeTeamId: pair.homeRef.id,
        awayTeamId: pair.awayRef.id,
        homeName: pair.homeRef.name,
        awayName: pair.awayRef.name,
        leg1: legIndex === 1 ? { score: scoreLabel, matchId: record.id } : null,
        leg2: legIndex === 2 ? { score: scoreLabel, matchId: record.id } : null,
        winnerId: null,
        winnerName: null,
        aggregate: null,
      });
    }

    if (!round.twoLegged) {
      pair.winnerRef = resolved.winnerSide === 'home' ? homeRef : awayRef;
      const matchEntry = round.matches.find((m) => m.pairIndex === pairIndex);
      matchEntry.winnerId = pair.winnerRef.id;
      matchEntry.winnerName = pair.winnerRef.name;
    } else if (legIndex === 2) {
      const winnerData = resolveTwoLeggedWinner(pair);
      pair.winnerRef = winnerData.winnerRef;
      pair.aggregate = winnerData.aggregate;
      const matchEntry = round.matches.find((m) => m.pairIndex === pairIndex);
      matchEntry.winnerId = pair.winnerRef.id;
      matchEntry.winnerName = pair.winnerRef.name;
      matchEntry.aggregate = winnerData.aggregate;
    }
  });

  const roundFinished = !round.twoLegged || legIndex === 2 || round.dates.length === 1;
  if (!roundFinished) return;

  round.winners = round.pairs.map((pair) => pair.winnerRef).filter(Boolean);
  round.done = true;
  tournament.currentRound = round.round;

  if (round.winners.length === 1) {
    tournament.championTeamId = round.winners[0].id;
    tournament.championName = round.winners[0].name;
    const finalMatch = round.matches[0];
    if (finalMatch) {
      tournament.runnerUpName = finalMatch.winnerId === finalMatch.homeTeamId ? finalMatch.awayName : finalMatch.homeName;
      tournament.finalScore = finalMatch.leg1?.score || null;
    }
    if (tournament.key === 'cup') {
      state.cup = state.cup || {};
      state.cup.championTeamId = tournament.championTeamId;
      state.cup.championName = tournament.championName;
    }
    addNews(state, 'title', `${round.winners[0].name} conquista ${tournament.title}.`, 'alta');
  }
}
