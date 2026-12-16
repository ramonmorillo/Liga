import { bracketSize, cupTeams, totalLeagueRounds } from './rules.js';

const cupRoundFormat = [
  { round: 'Octavos', slots: 1, twoLegged: false, anchors: [4] },
  { round: 'Cuartos', slots: 1, twoLegged: false, anchors: [9] },
  { round: 'Semifinal', slots: 2, twoLegged: true, anchors: [14, 15] },
  { round: 'Final', slots: 1, twoLegged: false, anchors: [19] },
];

// Las tres competiciones europeas se juegan igual: 16 clubes, desde octavos (ida y vuelta; final a partido único).
// `offset` escalona las fechas para que no coincidan los tres torneos el mismo día.
const europeFormat = (offset) => [
  { round: 'Octavos', slots: 2, twoLegged: true, anchors: [5 + offset, 6 + offset] },
  { round: 'Cuartos', slots: 2, twoLegged: true, anchors: [10 + offset, 11 + offset] },
  { round: 'Semifinal', slots: 2, twoLegged: true, anchors: [15 + offset, 16 + offset] },
  { round: 'Final', slots: 1, twoLegged: false, anchors: [21 + offset] },
];
export const euroRoundFormat = europeFormat(0);
export const europaRoundFormat = europeFormat(0.3);
export const continentalRoundFormat = europeFormat(0.6);

const supercupRoundFormat = [
  { round: 'Final', slots: 1, twoLegged: false, anchors: [1] },
];

const internationalSupercupRoundFormat = [
  { round: 'Final', slots: 1, twoLegged: false, anchors: [2] },
];

const TOURNAMENT_SPECS = {
  supercup: { key: 'supercup', title: 'Supercopa Nacional', type: 'supercup', roundFormat: supercupRoundFormat, requiredFromSeason: 2, slots: 2 },
  internationalSupercup: { key: 'internationalSupercup', title: 'Supercopa de Europa', type: 'supercup', roundFormat: internationalSupercupRoundFormat, requiredFromSeason: 2, slots: 2 },
  cup: { key: 'cup', title: 'Copa Nacional', type: 'cup', roundFormat: cupRoundFormat, requiredFromSeason: 1, slots: 16 },
  champions: { key: 'champions', title: 'UEFA Champions League', type: 'international', roundFormat: euroRoundFormat, requiredFromSeason: 2, slots: 16 },
  cupWinners: { key: 'cupWinners', title: 'UEFA Europa League', type: 'international', roundFormat: europaRoundFormat, requiredFromSeason: 2, slots: 16 },
  continental2: { key: 'continental2', title: 'UEFA Conference League', type: 'international', roundFormat: continentalRoundFormat, requiredFromSeason: 2, slots: 16 },
};

export function createTournamentTemplate(key, title, roundFormat, participants) {
  return {
    key,
    title,
    season: null,
    editionId: null,
    participants,
    championTeamId: null,
    championName: null,
    runnerUpName: null,
    finalScore: null,
    skipped: false,
    skipReason: null,
    currentRound: roundFormat[0]?.round || null,
    rounds: roundFormat.map((entry) => ({
      round: entry.round,
      dates: [],
      twoLegged: entry.twoLegged,
      done: false,
      pairs: [],
      matches: [],
      winners: [],
    })),
  };
}

const CUP_ROUND_NAMES = { 2: 'Final', 4: 'Semifinal', 8: 'Cuartos', 16: 'Octavos', 32: 'Dieciseisavos', 64: 'Treintaidosavos', 128: 'Ronda de 128' };

/**
 * Formato de la Copa para un cuadro de `bracketSize` equipos y una liga de `leagueRounds` jornadas.
 * Cuadro de 16 con liga de 30 jornadas = formato original. En otro caso, las rondas se reparten a lo largo del calendario
 * (la 1.ª tras la jornada 1 y la final al ~63 % de la liga, como en el formato original); la semifinal es a doble partido.
 */
export function cupFormatFor(bracketSize, leagueRounds) {
  if (bracketSize === 16 && leagueRounds === 30) return cupRoundFormat;
  const rounds = [];
  for (let size = bracketSize; size >= 2; size /= 2) rounds.push({ round: CUP_ROUND_NAMES[size] || `Ronda de ${size}`, twoLegged: size === 4 });
  const units = rounds.reduce((sum, r) => sum + (r.twoLegged ? 2 : 1), 0);
  const first = 3.5;
  const last = Math.max(first + units, (19 * leagueRounds) / 30);
  const step = units > 1 ? (last - first) / (units - 1) : 0;
  let unit = 0;
  return rounds.map((r) => {
    const anchors = Array.from({ length: r.twoLegged ? 2 : 1 }, () => Math.round((first + step * unit++) * 100) / 100);
    return { round: r.round, slots: 1, twoLegged: r.twoLegged, anchors };
  });
}

/** Especificaciones de torneo de ESTA partida (la Copa depende de cuántos equipos juegan y de la longitud de la liga). */
export function tournamentSpecs(state) {
  const size = bracketSize(cupTeams(state).length);
  return { ...TOURNAMENT_SPECS, cup: { ...TOURNAMENT_SPECS.cup, roundFormat: cupFormatFor(size, totalLeagueRounds(state)), slots: size } };
}

export function getTournamentSpec(key, state) {
  return tournamentSpecs(state)[key] || null;
}

export function getTournament(state, key) {
  return state.tournaments?.[key] || null;
}

export function setTournament(state, key, tournament) {
  state.tournaments[key] = tournament;
}

export function getRoundByEvent(tournament, dateEvent) {
  return tournament?.rounds?.find((round) => round.round === dateEvent.round && round.dates.includes(dateEvent.dateIndex));
}
