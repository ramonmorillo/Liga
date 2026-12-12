import { euNationalities, namePools } from '../../data/names.js';
import { pick, randInt, uid } from '../core/rng.js';
import { allTeams, getTeamById } from '../core/state.js';
import { registerFinancialEvent } from './finance.js';
import { addNews } from './news.js';

const coachStyles = ['posesión ofensiva', 'bloque medio', 'pressing intenso', 'transiciones rápidas', 'defensa táctica'];

export function coachId() {
  return uid('coach');
}

export function createCoachProfile() {
  const nationality = pick(euNationalities);
  const pools = namePools[nationality] || namePools.España;
  return {
    id: coachId(),
    name: `${pick(pools.first)} ${pick(pools.last)}`,
    nationality,
    age: randInt(38, 67),
    style: pick(coachStyles),
    rating: randInt(60, 88),
    profile: 'Entrenador con enfoque competitivo y gestión de vestuario.',
    status: 'estable',
    pressure: 0,
    changes: [],
    employmentStatus: 'contracted',
    currentTeamId: null,
    salary: randInt(450000, 4200000),
  };
}

export function createFreeCoachProfile() {
  const coach = createCoachProfile();
  coach.status = 'libre';
  coach.employmentStatus = 'free';
  coach.currentTeamId = null;
  return coach;
}

export function ensureFreeCoachPool(state, minimum = 10) {
  state.freeCoaches = Array.isArray(state.freeCoaches) ? state.freeCoaches : [];
  while (state.freeCoaches.length < minimum) {
    state.freeCoaches.push(createFreeCoachProfile());
  }
}

/** Valida una partida cargada. Solo se aceptan partidas de la versión actual (no hay migraciones). */

const coachStates = ['estable', 'observado', 'en peligro', 'destituido'];

export function evaluateCoachStatus(team, standings, state) {
  if (!team.coach) return;
  const row = standings.find((item) => item.teamId === team.id);
  const total = standings.length;
  const pointsTrend = team.seasonStats.wins - team.seasonStats.losses;
  const expectedRank = Math.max(1, Math.round(total - team.prestige / 6));
  const pressure = Math.max(0, (row.position - expectedRank) * 4 - pointsTrend * 2 - team.supporterMomentum / 4);

  team.coach.pressure = pressure;
  let status = coachStates[0];
  if (pressure > 14) status = coachStates[1];
  if (pressure > 26) status = coachStates[2];

  const was = team.coach.status;
  team.coach.status = status;

  if (was !== status && status !== 'estable') addNews(state, 'coach-pressure', `${team.name}: ${team.coach.name} está ${status}.`, 'alta');
}

function normalizeFreeCoach(coach) {
  if (!coach) return null;
  return {
    ...coach,
    status: 'libre',
    employmentStatus: 'free',
    currentTeamId: null,
    changes: Array.isArray(coach.changes) ? coach.changes : [],
    pressure: 0,
  };
}

function pushCoachToFreePool(state, coach, reason = 'fin de ciclo') {
  if (!coach) return;
  ensureFreeCoachPool(state, 0);
  const normalized = normalizeFreeCoach(coach);
  const alreadyExists = state.freeCoaches.some((item) => item.id === normalized.id);
  if (alreadyExists) return;
  normalized.changes.push({ season: state.season, week: state.currentMatchday, reason });
  state.freeCoaches.unshift(normalized);
}

function hireCoachFromPool(state, team, coachId) {
  if (!team) return { ok: false, message: 'Equipo no válido' };
  ensureFreeCoachPool(state, 6);
  if (team.coach) return { ok: false, message: 'El club ya tiene entrenador contratado' };

  const coachIndex = state.freeCoaches.findIndex((coach) => coach.id === coachId);
  if (coachIndex < 0) return { ok: false, message: 'Entrenador no disponible en bolsa' };
  const [coach] = state.freeCoaches.splice(coachIndex, 1);
  coach.employmentStatus = 'contracted';
  coach.currentTeamId = team.id;
  coach.status = 'estable';
  coach.pressure = 0;
  coach.changes = Array.isArray(coach.changes) ? coach.changes : [];
  coach.changes.push({ season: state.season, week: state.currentMatchday, reason: 'nuevo contrato', teamId: team.id });
  team.coach = coach;
  return { ok: true, coach };
}

export function resolveAiCoachVacancies(state) {
  const aiVacancies = allTeams(state).filter((team) => !team.coach && team.id !== state.userTeamId);
  if (!aiVacancies.length) return;
  ensureFreeCoachPool(state, Math.max(8, aiVacancies.length + 3));
  aiVacancies.forEach((team) => {
    const ordered = [...state.freeCoaches].sort((a, b) => b.rating - a.rating);
    const target = ordered[0];
    if (!target) return;
    const hired = hireCoachFromPool(state, team, target.id);
    if (!hired.ok) return;
    state.history.coachChanges.push({
      season: state.season,
      week: state.currentMatchday,
      teamId: team.id,
      teamName: team.name,
      outCoach: 'Vacante',
      inCoach: hired.coach.name,
      compensation: 0,
      source: 'pool',
      byAi: true,
    });
    addNews(state, 'coach-change', `${team.name} contrata a ${hired.coach.name} desde entrenadores libres.`, 'media');
  });
}

export function dismissCoach(state, teamId) {
  const team = getTeamById(state, teamId);
  if (!team) return { ok: false, message: 'Equipo no encontrado' };
  if (!team.coach) return { ok: false, message: 'El club ya está sin entrenador' };
  const previousCoach = team.coach || createCoachProfile();
  const indemnizacion = Math.max(3000000, Math.round(team.budget * 0.04));

  team.budget -= indemnizacion;
  registerFinancialEvent(state, team, {
    id: `S${state.season}:coach-dismiss:${team.id}:${previousCoach.id || previousCoach.name}`,
    type: 'coach-dismissal',
    amount: -indemnizacion,
    text: `Indemnización por cese de ${previousCoach.name}`,
    meta: { previousCoach: previousCoach.name },
  });

  pushCoachToFreePool(state, previousCoach, 'cesado');
  team.coach = null;
  state.history.coachChanges.push({
    season: state.season,
    week: state.currentMatchday,
    teamId: team.id,
    teamName: team.name,
    outCoach: previousCoach.name,
    inCoach: null,
    compensation: indemnizacion,
    source: 'dismissal',
  });
  addNews(state, 'coach-change', `${team.name} cesa a ${previousCoach.name} y abre una vacante en el banquillo.`, 'alta');

  if (team.id !== state.userTeamId) {
    resolveAiCoachVacancies(state);
    const hiredCoach = getTeamById(state, team.id)?.coach;
    if (hiredCoach) {
      return {
        ok: true,
        message: `${team.name} cesa a ${previousCoach.name}. La IA contrata a ${hiredCoach.name} desde la bolsa de libres.`,
        compensation: indemnizacion,
      };
    }
  }

  return {
    ok: true,
    message: `${team.name} cesa a ${previousCoach.name}. El club queda en vacante hasta contratar desde entrenadores libres.`,
    compensation: indemnizacion,
    vacancy: true,
  };
}

export function getFreeCoaches(state) {
  ensureFreeCoachPool(state, 8);
  return state.freeCoaches;
}

export function hireCoach(state, teamId, coachId) {
  const team = getTeamById(state, teamId);
  if (!team) return { ok: false, message: 'Equipo no encontrado' };
  const hired = hireCoachFromPool(state, team, coachId);
  if (!hired.ok) return hired;
  state.history.coachChanges.push({
    season: state.season,
    week: state.currentMatchday,
    teamId: team.id,
    teamName: team.name,
    outCoach: 'Vacante',
    inCoach: hired.coach.name,
    compensation: 0,
    source: 'pool',
    byAi: team.id !== state.userTeamId,
  });
  addNews(state, 'coach-change', `${team.name} contrata a ${hired.coach.name} desde la bolsa de entrenadores libres.`, 'media');
  return { ok: true, message: `${hired.coach.name} firma por ${team.name}.`, coach: hired.coach };
}
