// Día a día (1 fecha = 1 semana): entrenamiento, condición física, forma, moral y lesiones por carga.
// Provisional (ROADMAP, pregunta 7): se mantiene «1 fecha = 1 evento»; cada fecha es una semana de entrenamiento.
import { chance, randInt } from '../core/rng.js';
import { addInbox } from './inbox.js';
import { autoPickLineup } from './lineups.js';
import { applyPlayerInjury, ensurePlayerStatus } from './playerStatus.js';

export const FOCUS = ['equilibrado', 'físico', 'técnico', 'táctico', 'porteros'];
export const INTENSITY = ['baja', 'media', 'alta'];
export const LOW_ENERGY = 55; // por debajo de esta condición, un titular se considera cansado (aviso / rotación)

const FOCUS_GROUPS = { físico: ['Físicos'], técnico: ['Técnicos'], táctico: ['Mentales'], porteros: ['Portero'], equilibrado: ['Físicos', 'Técnicos', 'Mentales', 'Portero'] };
const STYLE_FOCUS = { Posesión: 'técnico', 'Ataque directo': 'físico', 'Presión alta': 'físico', Contraataque: 'táctico', 'Bloque bajo': 'táctico', Transiciones: 'equilibrado', 'Juego físico': 'físico' };
const INTENSITY_VALUE = { baja: 0.6, media: 1, alta: 1.45 };
const TRAIN_COST = { baja: 2, media: 5, alta: 9 };

/** Cuerpo técnico: calidad 1–100 (preparación física, técnica, porteros) según el prestigio del club. */
export function createStaff(raw) {
  const base = 32 + raw.prestige * 0.62;
  return { fitness: Math.round(base + randInt(-7, 7)), technical: Math.round(base + randInt(-7, 7)), goalkeeping: Math.round(base + randInt(-7, 7)), scouting: Math.round(base + randInt(-7, 7)) };
}

/** Rellena lo que falte (partidas guardadas antes de la Fase 4). No usa azar si el club ya tiene cuerpo técnico. */
export function ensureTraining(team) {
  team.training = { focus: STYLE_FOCUS[team.style] || 'equilibrado', intensity: 'media', ...team.training };
  team.staff = team.staff || createStaff(team);
  team.staff.scouting ??= Math.round(32 + team.prestige * 0.62);
  team.trainLog = team.trainLog || { weeks: 0, 'Físicos': 0, 'Técnicos': 0, 'Mentales': 0, 'Portero': 0 };
  return team.training;
}

const staffFor = (team, group) => (group === 'Físicos' ? team.staff.fitness : group === 'Portero' ? team.staff.goalkeeping : team.staff.technical);

/** Multiplicador del crecimiento anual por grupo de atributos según lo entrenado durante la temporada. */
export function trainingBoost(team) {
  ensureTraining(team);
  const log = team.trainLog;
  const weeks = Math.max(1, log.weeks);
  return Object.fromEntries(['Físicos', 'Técnicos', 'Mentales', 'Portero'].map((group) => [group, 1 + 0.5 * (log[group] / weeks) * (0.7 + staffFor(team, group) / 150)]));
}

function leaderBonus(team) {
  return team.squad.some((p) => (p.personality === 'Leal' || p.personality === 'Profesional') && p.age >= 27 && (p.attrs ? p.attrs[12] : 10) >= 14) ? 0.7 : 1;
}

function updatePlayer(team, player, intensity, leader) {
  const status = ensurePlayerStatus(player);
  const minutes = player.minutesWeek || 0;
  const res = player.attrs ? player.attrs[16] : 12;
  const cost = (minutes / 90) * (17 - (res - 10) * 0.5) + TRAIN_COST[intensity];
  const recovery = 17 + (team.staff.fitness - 60) / 15 + (player.age <= 24 ? 2 : player.age >= 32 ? -2 : 0);
  player.energy = Math.round(Math.max(20, Math.min(100, player.energy - cost + recovery)));

  player.form = Math.round(Math.max(40, Math.min(100, player.form + (minutes >= 60 ? 1.2 : minutes > 0 ? 0.3 : -0.8) + (intensity === 'alta' ? 0.4 : 0) - (player.energy < 50 ? 1.5 : 0))));

  const swing = player.personality === 'Temperamental' ? 1.5 : 1;
  let moraleChange = (70 - player.morale) * 0.04; // vuelve hacia 70 poco a poco
  if (minutes >= 45 && team.lastResult) moraleChange += team.lastResult === 'W' ? 2.5 * swing : team.lastResult === 'L' ? -2.5 * swing * leader : 0.3;
  if (minutes === 0 && status.injuryGamesRemaining <= 0) moraleChange -= (player.personality === 'Leal' ? 0.25 : 0.5);
  player.morale = Math.round(Math.max(30, Math.min(100, player.morale + moraleChange)));

  // Lesión por carga: más intensidad y más cansancio, más riesgo.
  if (status.injuryGamesRemaining <= 0) {
    const risk = 0.0025 * INTENSITY_VALUE[intensity] * (1 + Math.max(0, LOW_ENERGY + 10 - player.energy) / 25);
    if (chance(risk)) applyPlayerInjury(player, ['leve', 'leve', 'moderada'][randInt(0, 2)]);
  }
  player.minutesWeek = 0;
}

function warnUser(state, team) {
  const lineup = team.lineup?.starters || [];
  const byId = new Map(team.squad.map((p) => [p.id, p]));
  const tired = lineup.map((id) => byId.get(id)).filter((p) => p && p.energy < LOW_ENERGY && ensurePlayerStatus(p).injuryGamesRemaining <= 0);
  const hurt = lineup.map((id) => byId.get(id)).filter((p) => p && ensurePlayerStatus(p).injuryGamesRemaining > 0);
  if (!tired.length && !hurt.length) return;
  const names = (list) => list.map((p) => `${p.surname} (${p.energy})`).join(', ');
  addInbox(state, {
    type: 'plantilla',
    title: 'Revisa tu alineación',
    text: `${tired.length ? `Cansados (condición < ${LOW_ENERGY}): ${names(tired)}. ` : ''}${hurt.length ? `Lesionados en el once: ${hurt.map((p) => p.surname).join(', ')}.` : ''}`.trim(),
    action: { view: 'teams', label: 'Ir a equipos' },
  });
}

/** Una semana para todos los clubes. Se llama tras jugarse cada fecha. */
export function runWeek(state) {
  [...state.firstDivision, ...state.secondDivision].forEach((team) => {
    ensureTraining(team);
    const { focus, intensity } = team.training;
    const leader = leaderBonus(team);
    team.squad.forEach((player) => updatePlayer(team, player, intensity, leader));
    team.trainLog.weeks += 1;
    updateSharpness(team);
    FOCUS_GROUPS[focus].forEach((group) => {
      team.trainLog[group] += INTENSITY_VALUE[intensity] / FOCUS_GROUPS[focus].length;
    });
    team.lastResult = null;
    if (team.id === state.userTeamId) {
      warnUser(state, team);
      return;
    }
    const starters = (team.lineup?.starters || []).map((id) => team.squad.find((p) => p.id === id));
    if (starters.some((p) => !p || p.energy < LOW_ENERGY || ensurePlayerStatus(p).injuryGamesRemaining > 0)) {
      team.lineup = autoPickLineup(team, team.tactics.formation);
    }
  });
}

const SHARP_TARGET = { baja: 40, media: 62, alta: 78 };
export const sharpnessOf = (team) => team.sharpness ?? 60;

/**
 * Puesta a punto (0–100): el entrenamiento sube o baja el rendimiento de TODOS los clubes. Suave hacia un objetivo
 * que depende de la intensidad y de la calidad del cuerpo técnico; entrenar fuerte con la plantilla cansada la hunde.
 */
function updateSharpness(team) {
  const { intensity } = team.training;
  const staff = (team.staff.fitness + team.staff.technical) / 2;
  const target = SHARP_TARGET[intensity] + (staff - 60) / 4;
  const lineup = (team.lineup?.starters || []).map((id) => team.squad.find((p) => p.id === id)).filter(Boolean);
  const tiredShare = lineup.length ? lineup.filter((p) => p.energy < LOW_ENERGY).length / lineup.length : 0;
  const penalty = intensity === 'alta' ? tiredShare * 14 : 0;
  team.sharpness = Math.round(Math.max(10, Math.min(100, sharpnessOf(team) + (target - penalty - sharpnessOf(team)) * 0.25)) * 10) / 10;
}

/** Multiplicadores de rendimiento en partido por el entrenamiento: global (≈ −8 % a +8 %) y un extra del foco elegido (hasta ~+5 %). */
export function trainingMatchEffect(team) {
  const sharp = sharpnessOf(team);
  const all = 1 + (sharp - 60) * 0.002;
  const extra = 0.03 * (sharp / 60);
  const focus = team.training?.focus || 'equilibrado';
  return {
    all,
    creation: 1 + (focus === 'técnico' ? extra : 0),
    finishing: 1 + (focus === 'técnico' ? extra : 0),
    defense: 1 + (focus === 'táctico' ? extra : 0),
    press: 1 + (focus === 'físico' ? extra : 0),
    keeper: 1 + (focus === 'porteros' ? extra : 0),
  };
}

export function resetTrainingLog(team) {
  team.trainLog = { weeks: 0, 'Físicos': 0, 'Técnicos': 0, 'Mentales': 0, 'Portero': 0 };
}
