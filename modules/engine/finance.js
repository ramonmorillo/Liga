import { uid } from '../core/rng.js';
import { getTeamById } from '../core/state.js';
import { addNews } from './news.js';
import { getTournament } from './tournamentSpecs.js';

export function registerFinancialEvent(state, team, payload) {
  if (!team) return;
  const event = {
    id: payload.id || uid(`fin-${state.season}-${team.id}`),
    season: state.season,
    year: state.year,
    matchday: state.currentMatchday,
    teamId: team.id,
    teamName: team.name,
    type: payload.type,
    amount: payload.amount,
    text: payload.text,
    meta: payload.meta || {},
  };
  team.financialHistory = team.financialHistory || [];
  team.financialHistory.unshift(event);
  team.financialHistory = team.financialHistory.slice(0, 120);
  state.history.financialEvents = state.history.financialEvents || [];
  state.history.financialEvents.unshift(event);
  state.history.financialEvents = state.history.financialEvents.slice(0, 300);
}

// Premios a escala del presupuesto de un club de Primera (≈ 55-150 M€): un título de Liga vale ~½ presupuesto medio.
const PRIZE_AMOUNTS = {
  league: 60000000,
  cup: 20000000,
  supercup: 5000000,
  internationalSupercup: 10000000,
  champions: 100000000,
  internationalSecondary: 40000000,
  promotion: 12000000,
};

function grantPrizeOnce(state, team, amount, typeKey, text, meta = {}) {
  if (!team) return null;
  const ledgerKey = `S${state.season}:${typeKey}:${team.id}`;
  state.prizeLedger = state.prizeLedger || {};
  if (state.prizeLedger[ledgerKey]) return null;
  state.prizeLedger[ledgerKey] = true;
  team.budget += amount;
  team.finances.prizes += amount;
  registerFinancialEvent(state, team, { id: ledgerKey, type: 'prize', amount, text, meta });
  addNews(state, 'economy', `${team.name} recibe ${Math.round(amount / 1000000)}M€ por ${text}.`, 'media');
  return { teamId: team.id, teamName: team.name, amount, text, typeKey };
}

export function assignSeasonPrizeMoney(state, summary, promotedTeams = []) {
  const prizeEvents = [];
  const leagueChampion = getTeamById(state, state.firstStandings[0]?.teamId);
  const cupChampion = getTeamById(state, getTournament(state, 'cup')?.championTeamId);
  const supercupWinner = getTeamById(state, getTournament(state, 'supercup')?.championTeamId);
  const internationalSupercupWinner = getTeamById(state, getTournament(state, 'internationalSupercup')?.championTeamId);
  const championsWinner = getTeamById(state, getTournament(state, 'champions')?.championTeamId);
  const cupWinnersWinner = getTeamById(state, getTournament(state, 'cupWinners')?.championTeamId);
  const continentalWinner = getTeamById(state, getTournament(state, 'continental2')?.championTeamId);

  const pushIf = (event) => { if (event) prizeEvents.push(event); };
  pushIf(grantPrizeOnce(state, leagueChampion, PRIZE_AMOUNTS.league, 'league-title', 'ganar la Liga', { competition: 'league' }));
  pushIf(grantPrizeOnce(state, cupChampion, PRIZE_AMOUNTS.cup, 'cup-title', 'ganar la Copa Nacional', { competition: 'cup' }));
  pushIf(grantPrizeOnce(state, supercupWinner, PRIZE_AMOUNTS.supercup, 'supercup-title', 'ganar la Supercopa Nacional', { competition: 'supercup' }));
  pushIf(grantPrizeOnce(state, internationalSupercupWinner, PRIZE_AMOUNTS.internationalSupercup, 'international-supercup-title', 'ganar la Supercopa de Europa', { competition: 'internationalSupercup' }));
  pushIf(grantPrizeOnce(state, championsWinner, PRIZE_AMOUNTS.champions, 'international-champions', 'ganar la UEFA Champions League', { competition: 'champions' }));
  pushIf(grantPrizeOnce(state, cupWinnersWinner, PRIZE_AMOUNTS.internationalSecondary, 'international-cupwinners', 'ganar la UEFA Europa League', { competition: 'cupWinners' }));
  pushIf(grantPrizeOnce(state, continentalWinner, PRIZE_AMOUNTS.internationalSecondary, 'international-continental2', 'ganar la Copa Continental', { competition: 'continental2' }));
  promotedTeams.forEach((team) => {
    pushIf(grantPrizeOnce(state, team, PRIZE_AMOUNTS.promotion, 'promotion', 'ascenso a Primera División', { competition: 'promotion' }));
  });
  summary.prizeEvents = prizeEvents;
  return prizeEvents;
}
