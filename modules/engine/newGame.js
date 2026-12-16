import { COUNTRIES, rawClubsFor } from '../../data/countries.js';
import { secondDivisionTeams } from '../../data/secondDivision.js';
import { firstDivisionTeams } from '../../data/teams.js';
import { competitions } from '../../data/trophies.js';
import { bindRng, createRngState, freshSeed } from '../core/rng.js';
import { CURRENT_STATE_VERSION, defaultUiState, sortStandings, standingsFromTeams, START_YEAR } from '../core/state.js';
import { DEFAULT_RULES, roundsForTeams } from './rules.js';
import { setSeasonObjective } from './board.js';
import { setupTeam } from './clubs.js';
import { ensureForeignLeagues } from './foreignLeagues.js';
import { createFreeCoachProfile } from './coaches.js';
import { generateDoubleRoundRobin } from './scheduler.js';

/**
 * Crea una partida. `options` permite cambiar los clubes (listas en bruto como las de data/) y las reglas;
 * por defecto usa los datos de data/ (ficticios, modo de pruebas) y DEFAULT_RULES.
 * Otras opciones: `userTeamId` (club que dirige el jugador, p. ej. 'd1-3'), `managerName`,
 * `clubsReviewed` (false = la lista de clubes es un borrador y la interfaz lo avisa).
 */
export function createNewGame(seed = freshSeed(), options = {}) {
  // Otro país (en/it/de/fr): solo 1.ª división, sin ascensos ni descensos y Copa solo de esa división.
  const country = COUNTRIES[options.country] && options.country !== 'es' ? options.country : 'es';
  const pack = country === 'es' ? null : rawClubsFor(country);
  const rules = { ...DEFAULT_RULES, ...(pack ? { promotions: 0, cupDivisions: ['d1'] } : {}), ...(options.rules || {}) };
  const firstRaw = options.firstDivisionTeams || pack?.d1 || firstDivisionTeams;
  const secondRaw = options.secondDivisionTeams || pack?.d2 || secondDivisionTeams;
  const rng = createRngState(seed);
  bindRng({ rng });
  const firstDivision = firstRaw.map((team, idx) => setupTeam(team, idx, 1));
  const secondDivision = secondRaw.map((team, idx) => setupTeam(team, idx, 2));

  const userTeam = [...firstDivision, ...secondDivision].find((team) => team.id === options.userTeamId) || firstDivision[0];

  const state = {
    version: CURRENT_STATE_VERSION,
    rng,
    rules,
    country,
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
  ensureForeignLeagues(state);
  return Object.assign(state, defaultUiState(state));
}
