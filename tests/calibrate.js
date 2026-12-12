// Calibración del motor de partido: simula N temporadas de Primera (clubes reales, 20 equipos) y compara con rangos objetivo.
// Uso: node tests/calibrate.js [temporadas=100] [semilla=1]
// ⚠ Los rangos objetivo son ESTIMACIONES propuestas, NO verificadas con datos oficiales de la liga (ver ROADMAP, Fase 3).
import { realFirstDivision, realSecondDivision } from '../data/clubs.js';
import { K } from '../modules/engine/matchEngine.js';
import { createNewGame } from '../modules/engine/newGame.js';
import { initializeSeasonStructures } from '../modules/engine/season.js';
import { playSeason, playUntilLastDay } from './helpers.js';

const seasons = Number(process.argv[2] || 100);
const seed = Number(process.argv[3] || 1);

const TARGETS = {
  goalsPerMatch: [2.4, 2.9],
  homeWin: [40, 48],
  draw: [22, 29],
  awayWin: [25, 33],
  championPoints: [80, 95],
  lastPoints: [20, 35],
  strongestWins: [30, 60],
};

// Para probar constantes sin editar el motor: K='{"CHANCE_BASE":0.33}' node tests/calibrate.js
if (process.env.K) Object.assign(K, JSON.parse(process.env.K));

const state = createNewGame(seed, { firstDivisionTeams: realFirstDivision, secondDivisionTeams: realSecondDivision });
initializeSeasonStructures(state);

let matches = 0;
let goals = 0;
let home = 0;
let draw = 0;
let away = 0;
let champPoints = 0;
let lastPoints = 0;
let strongestChamp = 0;
const blocks = [];
const t0 = performance.now();

for (let s = 0; s < seasons; s += 1) {
  const strongest = [...state.firstDivision].sort((a, b) => b.strength - a.strength)[0].id;
  playUntilLastDay(state);
  Object.values(state.results.d1).forEach((day) => Object.values(day).forEach((m) => {
    matches += 1;
    goals += m.homeGoals + m.awayGoals;
    if (m.homeGoals > m.awayGoals) home += 1; else if (m.homeGoals === m.awayGoals) draw += 1; else away += 1;
  }));
  const rows = [...state.firstStandings].sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf);
  if (s % 100 === 0) blocks.push({ from: s + 1, champ: 0, last: 0, n: 0 });
  const block = blocks.at(-1);
  block.champ += rows[0].points;
  block.last += rows.at(-1).points;
  block.n += 1;
  champPoints += rows[0].points;
  lastPoints += rows.at(-1).points;
  if (rows[0].teamId === strongest) strongestChamp += 1;
  playSeason(state);
}

const ms = performance.now() - t0;
const metrics = {
  goalsPerMatch: goals / matches,
  homeWin: (100 * home) / matches,
  draw: (100 * draw) / matches,
  awayWin: (100 * away) / matches,
  championPoints: champPoints / seasons,
  lastPoints: lastPoints / seasons,
  strongestWins: (100 * strongestChamp) / seasons,
};
console.log(`Calibración · ${seasons} temporadas · semilla ${seed} · ${matches} partidos de Primera · ${(ms / 1000).toFixed(1)} s`);
let failures = 0;
Object.entries(metrics).forEach(([key, value]) => {
  const [lo, hi] = TARGETS[key];
  const ok = value >= lo && value <= hi;
  if (!ok) failures += 1;
  console.log(`${ok ? '✔' : '✘'} ${key.padEnd(15)} ${value.toFixed(2).padStart(7)}   objetivo ${lo}–${hi}`);
});
if (seasons >= 200) blocks.forEach((b) => console.log(`  temporadas ${b.from}–${b.from + b.n - 1}: campeón ${(b.champ / b.n).toFixed(1)} pts · último ${(b.last / b.n).toFixed(1)} pts`));
console.log(failures ? `${failures} métrica(s) fuera de rango (objetivos NO verificados con datos reales).` : 'Todas las métricas dentro de rango.');
