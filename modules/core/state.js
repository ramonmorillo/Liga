export const CURRENT_STATE_VERSION = 17;

export const START_YEAR = 2026;

export function standingsFromTeams(teams) {
  return teams.map((team) => ({
    teamId: team.id,
    points: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    gf: 0,
    ga: 0,
    gd: 0,
    position: 0,
  }));
}

export function sortStandings(rows) {
  rows.sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf);
  rows.forEach((row, idx) => {
    row.position = idx + 1;
  });
}

export function allTeams(state) {
  return [...state.firstDivision, ...state.secondDivision];
}

export function getTeamById(state, teamId) {
  return allTeams(state).find((team) => team.id === teamId);
}

export function contractSeasonsLeft(player, currentYear) {
  if (!player || typeof player.contractEndYear !== 'number') return 0;
  return Math.max(0, player.contractEndYear - currentYear);
}

/** Estado de interfaz (pestañas, selección): vive en la partida en memoria pero NO se guarda. */
export const UI_KEYS = ['ui', 'selectedTeamId', 'selectedMatchId', 'selectedCalendarWeek'];

export function defaultUiState(state) {
  return {
    selectedTeamId: state.userTeamId,
    selectedMatchId: null,
    selectedCalendarWeek: 1,
    ui: { teamDetailTab: 'squad', selectedPlayerId: null, historyDivision: 'd1', historySeason: null, marketPosition: '', marketSort: 'value' },
  };
}

export function validateState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.version !== CURRENT_STATE_VERSION) return null;
  if (!raw.firstDivision || !raw.secondDivision || !raw.rng || !raw.rules) return null;
  return raw;
}
