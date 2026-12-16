import { shuffle } from '../core/rng.js';
import { getTeamById } from '../core/state.js';
import { buildSeasonCalendar, ensureTournamentCalendarEvents, updateRoundDatesFromCalendar } from './calendar.js';
import { bracketSize, cupTeams } from './rules.js';
import { createTournamentTemplate, getTournament, setTournament, tournamentSpecs } from './tournamentSpecs.js';

const byPrestige = (a, b) => b.prestige - a.prestige || a.id.localeCompare(b.id);

/** Equipos que se saltan la 1.ª ronda de la Copa cuando el nº de equipos no es potencia de 2: los de mayor prestigio. */
function cupByeIds(state) {
  const teams = cupTeams(state);
  const missing = bracketSize(teams.length) - teams.length;
  return [...teams].sort(byPrestige).slice(0, missing).map((team) => team.id);
}

function normalizeCupParticipants(participants, slots = 16) {
  const trimmed = [...participants].slice(0, slots);
  while (trimmed.length < slots) trimmed.push(null);
  return shuffle(trimmed);
}

function deriveTournamentParticipants(state, key) {
  const previousSeason = state.season - 1;
  const previousGlobal = (state.history?.globalBySeason || []).find((entry) => entry.season === previousSeason);
  const finalD1 = (state.history?.finalStandingsBySeason || []).find((entry) => entry.season === previousSeason)?.d1 || [];
  const leagueChampionName = previousGlobal?.leagueChampion || null;
  const cupChampionName = previousGlobal?.cupChampion || null;
  const resolveByName = (name) => state.firstDivision.find((team) => team.name === name) || state.secondDivision.find((team) => team.name === name) || null;

  if (key === 'supercup') {
    if (!leagueChampionName || !cupChampionName) return [];
    const leagueChampion = resolveByName(leagueChampionName);
    let opponent = resolveByName(cupChampionName);
    if (leagueChampion && opponent && leagueChampion.id === opponent.id) {
      const runnerUp = finalD1.find((row) => row.position === 2);
      opponent = runnerUp ? getTeamById(state, runnerUp.teamId) : null;
    }
    if (!leagueChampion || !opponent || leagueChampion.id === opponent.id) return [];
    return [
      { id: leagueChampion.id, name: leagueChampion.name },
      { id: opponent.id, name: opponent.name },
    ];
  }

  if (key === 'internationalSupercup') {
    const champsWinner = (state.history?.internationalPalmares?.champions || []).find((entry) => entry.season === previousSeason)?.champion;
    const cupWinnersWinner = (state.history?.internationalPalmares?.cupWinners || []).find((entry) => entry.season === previousSeason)?.champion;
    if (!champsWinner || !cupWinnersWinner) return [];
    const resolveIntlRef = (name) => {
      const domestic = resolveByName(name);
      if (domestic) return { id: domestic.id, name: domestic.name };
      return { id: `ext:legacy-${name.toLowerCase().replace(/\s+/g, '-')}`, name };
    };
    return [resolveIntlRef(champsWinner), resolveIntlRef(cupWinnersWinner)];
  }

  if (key === 'cup') {
    const teams = cupTeams(state);
    const size = bracketSize(teams.length);
    if (teams.length === size) return normalizeCupParticipants(teams.map((team) => ({ id: team.id, name: team.name })), size);
    return [...teams].sort(byPrestige).map((team) => ({ id: team.id, name: team.name }));
  }

  // Clubes extranjeros: se ordenan por puesto final en su liga (y, a igualdad, por fuerza) y se reparten en cascada:
  // primero Champions, luego Europa League y luego Conference, hasta completar 16 plazas en cada torneo.
  const ext = (state.europeExternal?.leagues || []).flatMap((league) => league.table.map((row, idx) => ({
    id: `ext:${row.teamId}`,
    name: row.teamName,
    idx,
    strength: league.teams?.find((t) => t.id === row.teamId)?.strength || 0,
  }))).sort((a, b) => a.idx - b.idx || b.strength - a.strength);
  const domestic = state.europeSlots || { champions: [], cupWinners: [], continental2: [] };
  const order = ['champions', 'cupWinners', 'continental2'];
  const size = 16;
  let cursor = 0;
  const picked = {};
  order.forEach((name) => {
    const need = Math.max(0, size - domestic[name].length);
    picked[name] = ext.slice(cursor, cursor + need).map(({ id, name: teamName }) => ({ id, name: teamName }));
    cursor += need;
  });
  if (picked[key]) return [...domestic[key], ...picked[key]].slice(0, size);
  return [];
}

function hasValidTournamentShape(tournament, spec) {
  if (!tournament || !spec) return false;
  if (!Array.isArray(tournament.rounds) || tournament.rounds.length !== spec.roundFormat.length) return false;
  const roundsValid = spec.roundFormat.every((roundSpec, index) => {
    const round = tournament.rounds[index];
    return round?.round === roundSpec.round && typeof round.twoLegged === 'boolean' && round.twoLegged === roundSpec.twoLegged;
  });
  return roundsValid;
}

export function ensureTournamentInventory(state) {
  Object.values(tournamentSpecs(state)).forEach((spec) => {
    const required = state.season >= spec.requiredFromSeason;
    if (!required) {
      setTournament(state, spec.key, null);
      state.seasonCalendar = (state.seasonCalendar || []).filter((event) => event.competitionId !== spec.key);
      return;
    }

    let tournament = getTournament(state, spec.key);
    const mustRegenerateSeasonEdition = !tournament || tournament.season !== state.season;
    if (mustRegenerateSeasonEdition || !hasValidTournamentShape(tournament, spec)) {
      const participants = deriveTournamentParticipants(state, spec.key);
      tournament = createTournamentTemplate(spec.key, spec.title, spec.roundFormat, participants);
      tournament.season = state.season;
      tournament.editionId = `${spec.key}:S${state.season}`;
      const byeIds = spec.key === 'cup' ? cupByeIds(state) : [];
      if (byeIds.length) tournament.byeIds = byeIds;
      setTournament(state, spec.key, tournament);
    } else {
      tournament.title = spec.title;
      tournament.key = spec.key;
      tournament.season = state.season;
      tournament.editionId = tournament.editionId || `${spec.key}:S${state.season}`;
      tournament.participants = Array.isArray(tournament.participants) ? tournament.participants.filter(Boolean) : [];
      if (!tournament.participants.length) tournament.participants = deriveTournamentParticipants(state, spec.key);
    }

    if (spec.type === 'supercup' && tournament.participants.length < 2) {
      tournament.skipped = true;
      tournament.skipReason = tournament.participants.length === 1
        ? 'Solo hay un campeón válido de la temporada anterior'
        : 'No hay campeones válidos de la temporada anterior';
      tournament.rounds.forEach((round) => {
        round.done = true;
        round.matches = [];
        round.winners = [];
      });
    } else {
      tournament.skipped = false;
      tournament.skipReason = null;
    }

    ensureTournamentCalendarEvents(state, spec.key);
    updateRoundDatesFromCalendar(state, tournament);
    if (tournament.skipped) {
      (state.seasonCalendar || [])
        .filter((event) => event.competitionId === spec.key)
        .forEach((event) => {
          event.status = 'idle';
          event.matches = [];
        });
    }
  });
}

function setupSeasonTournaments(state) {
  ensureTournamentInventory(state);
}

function dedupeAndFreezeInternationalPalmares(state) {
  state.history = state.history || {};
  state.history.internationalPalmares = state.history.internationalPalmares || {};
  Object.keys(state.history.internationalPalmares).forEach((competitionKey) => {
    const source = Array.isArray(state.history.internationalPalmares[competitionKey]) ? state.history.internationalPalmares[competitionKey] : [];
    const bySeason = new Map();
    source.forEach((entry) => {
      if (!entry || typeof entry.season !== 'number') return;
      const normalized = {
        season: entry.season,
        year: entry.year ?? null,
        competition: entry.competition || competitionKey,
        champion: entry.champion || null,
        runnerUp: entry.runnerUp || null,
        finalScore: entry.finalScore || null,
      };
      const existing = bySeason.get(entry.season);
      if (!existing || (!existing.finalScore && normalized.finalScore) || (!existing.runnerUp && normalized.runnerUp)) {
        bySeason.set(entry.season, normalized);
      }
    });
    const rebuilt = [...bySeason.values()].sort((a, b) => a.season - b.season);
    state.history.internationalPalmares[competitionKey] = typeof structuredClone === 'function' ? structuredClone(rebuilt) : JSON.parse(JSON.stringify(rebuilt));
  });
}

export function rebuildSeasonCompetitionState(state, { forceCalendar = false } = {}) {
  const needsCalendar = forceCalendar || !Array.isArray(state.seasonCalendar) || !state.seasonCalendar.length || !state.seasonCalendar[0]?.type || state.calendarVersion !== 4;
  if (needsCalendar) buildSeasonCalendar(state);
  setupSeasonTournaments(state);
  ensureTournamentInventory(state);
  dedupeAndFreezeInternationalPalmares(state);
}

export function ensureSeasonSetup(state) {
  rebuildSeasonCompetitionState(state);
  if (state.cup?.championTeamId && !getTournament(state, 'cup')?.championTeamId) {
    const cup = getTournament(state, 'cup');
    cup.championTeamId = state.cup.championTeamId;
    const champion = getTeamById(state, state.cup.championTeamId);
    cup.championName = champion?.name || state.cup.championName || null;
  }
}
