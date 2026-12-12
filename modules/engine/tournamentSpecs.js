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

export function getTournamentSpec(key) {
  return TOURNAMENT_SPECS[key] || null;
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
