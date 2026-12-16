import { checkSolvency } from './solvency.js';
import { bindRng } from '../core/rng.js';
import { allTeams } from '../core/state.js';
import { listDateEvents, mapCompetitionLabel } from './calendar.js';
import { ensureFreeCoachPool, resolveAiCoachVacancies } from './coaches.js';
import { simulateDateByEvent } from './dateRunner.js';
import { autoPickLineup, ensureLineupSlots } from './lineups.js';
import { addNews, registerMatchdaySummary } from './news.js';
import { tickInjuries } from './playerStatus.js';
import { ensureCompetitionsResolvedBeforeClosure, finalizeSeason, repairStuckSeasonTransition } from './seasonClose.js';
import { ensureSponsorshipState, generateSponsorshipOffers, payRecurringSponsorships } from './sponsorships.js';
import { updateBoard } from './board.js';
import { runWeek } from './training.js';
import { ensureSeasonSetup } from './tournaments.js';
import { runAiTransferWindow } from './marketAI.js';
import { playNationalDay } from './nationalTournament.js';

export function simulateMatchday(state) {
  bindRng(state); // cada punto de entrada usa el azar de SU partida
  // Entre temporadas puede haber un torneo de selecciones: mientras dura, cada «fecha» es un día del torneo.
  if (state.national?.interlude) return { ...playNationalDay(state), done: false, national: true };
  ensureSeasonSetup(state);
  ensureSponsorshipState(state);
  repairStuckSeasonTransition(state);
  resolveAiCoachVacancies(state);
  if (state.currentMatchday > state.maxMatchday) return { done: true, message: 'Temporada ya finalizada' };

  tickInjuries(state);
  allTeams(state).forEach((team) => {
    if (!team.lineup?.starters?.length) team.lineup = autoPickLineup(team, team.tactics.formation);
    ensureLineupSlots(team);
  });

  const dayEvents = listDateEvents(state, state.currentMatchday);
  const activeEvent = dayEvents[0];
  const allReports = [];
  if (activeEvent) simulateDateByEvent(state, activeEvent, allReports);

  state.presetResults = {};
  runWeek(state);
  const matchdaySummary = registerMatchdaySummary(state, allReports);
  updateBoard(state);
  checkSolvency(state);

  if (!state.winterWindowOpened && state.currentMatchday >= Math.ceil(state.maxMatchday / 2)) {
    state.transferWindow = 'winter';
    state.winterWindowOpened = true;
    runAiTransferWindow(state);
    addNews(state, 'market', 'Se abre el mercado de invierno.', 'media');
  }

  const simulatedDate = state.currentMatchday;
  state.currentMatchday += 1;

  if (state.currentMatchday > state.maxMatchday) {
    const seasonCheck = ensureCompetitionsResolvedBeforeClosure(state);
    if (!seasonCheck.ok) {
      const names = seasonCheck.unresolved.map((item) => item.title).join(', ');
      state.currentMatchday = state.maxMatchday;
      return { done: false, message: `Cierre bloqueado: competiciones pendientes (${names})`, summary: matchdaySummary };
    }
    finalizeSeason(state);
    return { done: true, message: 'Fin de temporada completado', summary: matchdaySummary };
  }

  state.transferWindow = state.currentMatchday < 3 ? 'summer' : state.winterWindowOpened && state.currentMatchday < Math.ceil(state.maxMatchday / 2) + 2 ? 'winter' : 'closed';
  if (state.transferWindow !== 'closed') runAiTransferWindow(state);

  const labels = activeEvent ? mapCompetitionLabel(activeEvent) : '';
  return { done: false, message: `Fecha ${simulatedDate} simulada (${labels || 'sin competición'})`, summary: matchdaySummary };
}

export function initializeSeasonStructures(state) {
  bindRng(state);
  ensureSeasonSetup(state);
  ensureSponsorshipState(state);
  payRecurringSponsorships(state);
  generateSponsorshipOffers(state);
  repairStuckSeasonTransition(state);
  ensureFreeCoachPool(state, Math.max(10, Math.round(allTeams(state).length * 0.35)));
  resolveAiCoachVacancies(state);
}
