import { secondDivisionTeams } from '../../data/secondDivision.js';
import { firstDivisionTeams } from '../../data/teams.js';
import { competitions } from '../../data/trophies.js';
import { bindRng, createRngState, freshSeed } from '../core/rng.js';
import { CURRENT_STATE_VERSION, sortStandings, standingsFromTeams, START_YEAR } from '../core/state.js';
import { setupTeam } from './clubs.js';
import { createFreeCoachProfile } from './coaches.js';
import { generateDoubleRoundRobin } from './scheduler.js';

export function createNewGame(seed = freshSeed()) {
  const rng = createRngState(seed);
  bindRng({ rng });
  const firstDivision = firstDivisionTeams.map((team, idx) => setupTeam(team, idx, 1));
  const secondDivision = secondDivisionTeams.map((team, idx) => setupTeam(team, idx, 2));

  const state = {
    version: CURRENT_STATE_VERSION,
    rng,
    calendarVersion: 4,
    season: 1,
    year: START_YEAR,
    currentMatchday: 1,
    maxMatchday: (firstDivision.length - 1) * 2,
    winterWindowOpened: false,
    firstDivision,
    secondDivision,
    firstSchedule: generateDoubleRoundRobin(firstDivision.map((team) => team.id)),
    secondSchedule: generateDoubleRoundRobin(secondDivision.map((team) => team.id)),
    firstStandings: standingsFromTeams(firstDivision),
    secondStandings: standingsFromTeams(secondDivision),
    results: { d1: {}, d2: {} },
    userTeamId: firstDivision[0].id,
    transferWindow: 'summer',
    transferHistory: [],
    transferOffers: [],
    freeCoaches: Array.from({ length: Math.max(10, Math.round((firstDivision.length + secondDivision.length) * 0.4)) }, () => createFreeCoachProfile()),
    recentNews: [],
    matchdaySummaries: [],
    selectedTeamId: firstDivision[0].id,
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
      matchdays: [],
      transfersBySeason: {},
      coachChanges: [],
      globalBySeason: [],
      financialEvents: [],
      internationalPalmares: {},
      finalStandingsBySeason: [],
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
  return state;
}
