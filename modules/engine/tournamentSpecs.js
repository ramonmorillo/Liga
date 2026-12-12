import { bracketSize, cupTeams, totalLeagueRounds } from './rules.js';

export const cupRoundFormat = [
  { round: 'Octavos', slots: 1, twoLegged: false, anchors: [4] },
  { round: 'Cuartos', slots: 1, twoLegged: false, anchors: [9] },
  { round: 'Semifinal', slots: 2, twoLegged: true, anchors: [14, 15] },
  { round: 'Final', slots: 1, twoLegged: false, anchors: [19] },
];

export const euroRoundFormat = [
  { round: 'Cuartos', slots: 2, twoLegged: true, anchors: [8, 9] },
  { round: 'Semifinal', slots: 2, twoLegged: true, anchors: [13, 14] },
  { round: 'Final', slots: 1, twoLegged: false, anchors: [18] },
];

export const continentalRoundFormat = [
  { round: 'Octavos', slots: 2, twoLegged: true, anchors: [6, 7] },
  { round: 'Cuartos', slots: 2, twoLegged: true, anchors: [11, 12] },
  { round: 'Semifinal', slots: 2, twoLegged: true, anchors: [16, 17] },
  { round: 'Final', slots: 1, twoLegged: false, anchors: [20] },
];

const supercupRoundFormat = [
  { round: 'Final', slots: 1, twoLegged: false, anchors: [1] },
];

const internationalSupercupRoundFormat = [
  { round: 'Final', slots: 1, twoLegged: false, anchors: [2] },
];

const TOURNAMENT_ALIASES = {
  cup: ['cup', 'domesticCup', 'nationalCup'],
  champions: ['champions', 'championsCup', 'europeChampions'],
  cupWinners: ['cupWinners', 'cup_winners', 'europeCupWinners'],
  continental2: ['continental2', 'continental', 'europe'],
  supercup: ['supercup', 'domesticSupercup'],
  internationalSupercup: ['internationalSupercup', 'intSupercup'],
};

export const TOURNAMENT_SPECS = {
  supercup: { key: 'supercup', title: 'Supercopa Nacional', type: 'supercup', roundFormat: supercupRoundFormat, requiredFromSeason: 2, slots: 2 },
  internationalSupercup: { key: 'internationalSupercup', title: 'Supercopa Internacional', type: 'supercup', roundFormat: internationalSupercupRoundFormat, requiredFromSeason: 2, slots: 2 },
  cup: { key: 'cup', title: 'Copa Nacional', type: 'cup', roundFormat: cupRoundFormat, requiredFromSeason: 1, slots: 16 },
  champions: { key: 'champions', title: 'Copa de Campeones', type: 'international', roundFormat: euroRoundFormat, requiredFromSeason: 2, slots: 8 },
  cupWinners: { key: 'cupWinners', title: 'Copa de Campeones de Copa', type: 'international', roundFormat: euroRoundFormat, requiredFromSeason: 2, slots: 8 },
  continental2: { key: 'continental2', title: 'Copa Continental Secundaria', type: 'international', roundFormat: continentalRoundFormat, requiredFromSeason: 2, slots: 16 },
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
  const aliases = TOURNAMENT_ALIASES[key] || [key];
  for (const alias of aliases) {
    if (state.tournaments?.[alias]) return state.tournaments[alias];
  }
  return null;
}

export function setTournament(state, key, tournament) {
  state.tournaments[key] = tournament;
  const aliases = TOURNAMENT_ALIASES[key] || [];
  aliases.forEach((alias) => {
    if (alias !== key && state.tournaments?.[alias]) delete state.tournaments[alias];
  });
}

export function getRoundByEvent(tournament, dateEvent) {
  return tournament?.rounds?.find((round) => round.round === dateEvent.round && round.dates.includes(dateEvent.dateIndex));
}
