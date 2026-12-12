import { secondDivisionTeams } from '../../data/secondDivision.js';
import { firstDivisionTeams } from '../../data/teams.js';
import { competitions } from '../../data/trophies.js';
import { bindRng, createRngState, freshSeed } from '../core/rng.js';
import { CURRENT_STATE_VERSION, sortStandings, standingsFromTeams, START_YEAR } from '../core/state.js';
import { DEFAULT_RULES, roundsForTeams } from './rules.js';
import { setSeasonObjective } from './board.js';
import { setupTeam } from './clubs.js';
import { createFreeCoachProfile } from './coaches.js';
import { generateDoubleRoundRobin } from './scheduler.js';

/**
 * Crea una partida. `options` permite cambiar los clubes (listas en bruto como las de data/) y las reglas;
 * por defecto usa los datos de data/ (ficticios, modo de pruebas) y DEFAULT_RULES.
 * Otras opciones: `userTeamId` (club que dirige el jugador, p. ej. 'd1-3'), `managerName`,
 * `clubsReviewed` (false = la lista de clubes es un borrador y la interfaz lo avisa).
 */
export function createNewGame(seed = freshSeed(), options = {}) {
  const rules = { ...DEFAULT_RULES, ...(options.rules || {}) };
  const firstRaw = options.firstDivisionTeams || firstDivisionTeams;
  const secondRaw = options.secondDivisionTeams || secondDivisionTeams;
  const rng = createRngState(seed);
  bindRng({ rng });
  const firstDivision = firstRaw.map((team, idx) => setupTeam(team, idx, 1));
  const secondDivision = secondRaw.map((team, idx) => setupTeam(team, idx, 2));

  const userTeam = [...firstDivision, ...secondDivision].find((team) => team.id === options.userTeamId) || firstDivision[0];

  const state = {
    version: CURRENT_STATE_VERSION,
    rng,
    rules,
    manager: { name: String(options.managerName || 'Mánager').trim().slice(0, 40) || 'Mánager' },
    clubsReviewed: options.clubsReviewed !== false,
    inbox: [],
    inboxCounter: 0,
    board: null,
    calendarVersion: 4,
    season: 1,
    year: START_YEAR,
    currentMatchday: 1,
    maxMatchday: Math.max(roundsForTeams(firstDivision.length), roundsForTeams(secondDivision.length)),
    winterWindowOpened: false,
    firstDivision,
    secondDivision,
    firstSchedule: generateDoubleRoundRobin(firstDivision.map((team) => team.id)),
    secondSchedule: generateDoubleRoundRobin(secondDivision.map((team) => team.id)),
    firstStandings: standingsFromTeams(firstDivision),
    secondStandings: standingsFromTeams(secondDivision),
    results: { d1: {}, d2: {} },
    userTeamId: userTeam.id,
    transferWindow: 'summer',
    transferHistory: [],
    transferOffers: [],
    freeCoaches: Array.from({ length: Math.max(10, Math.round((firstDivision.length + secondDivision.length) * 0.4)) }, () => createFreeCoachProfile()),
    recentNews: [],
    matchdaySummaries: [],
    selectedTeamId: userTeam.id,
    selectedMatchId: null,
    selectedCalendarWeek: 1,
    ui: { teamDetailTab: 'squad', selectedPlayerId: null, historyDivision: 'd1', historySeason: null },
    matchArchive: {},
    seasonCalendar: [],
    history: {
      seasons: [],
      clubTitles: {},
      clubTitleLog: [],
      clubSeasonStats: {},
      playerArchive: {},
      topScorers: [],
      trophies: competitions,
      europe: [],
      transfersBySeason: {},
      coachChanges: [],
      globalBySeason: [],
      financialEvents: [],
      internationalPalmares: {},
      finalStandingsBySeason: [],
      pastMatches: {},
      leagueTopScorerWinners: [],
    },
    prizeLedger: {},
    europeSlots: { champions: [], cupWinners: [], continental2: [] },
    cup: { championTeamId: null, runnerUpTeamId: null, rounds: [] },
    tournaments: {},
    europeExternal: { leagues: [], history: [] },
    lastSeasonSummary: null,
    supercups: { domestic: null, international: null },
    sponsorshipMarket: { offers: [], lastSeasonGenerated: 0 },
  };

  sortStandings(state.firstStandings);
  sortStandings(state.secondStandings);
  setSeasonObjective(state);
  return state;
}
