// Mide cuánto tarda en simularse una temporada completa.
// Uso: node tests/benchmark.js [temporadas=5] [semilla=42]
import { newSeededGame, playSeason } from './helpers.js';

const seasons = Number(process.argv[2] || 5);
const seed = Number(process.argv[3] || 42);

const t0 = performance.now();
const state = newSeededGame(seed);
const setupMs = performance.now() - t0;

const times = [];
for (let i = 0; i < seasons; i += 1) {
  const start = performance.now();
  const days = playSeason(state);
  times.push({ season: state.season - 1, ms: performance.now() - start, days });
}

const matches = Object.keys(state.matchArchive).length;
const total = times.reduce((sum, t) => sum + t.ms, 0);
const sorted = times.map((t) => t.ms).sort((a, b) => a - b);

console.log(`Benchmark Liga Manager · semilla ${seed} · ${seasons} temporadas`);
console.log(`Crear partida: ${setupMs.toFixed(0)} ms`);
times.forEach((t) => console.log(`  Temporada ${t.season}: ${t.ms.toFixed(0)} ms (${t.days} fechas)`));
console.log(`Media por temporada: ${(total / seasons).toFixed(0)} ms · mediana: ${sorted[Math.floor(sorted.length / 2)].toFixed(0)} ms`);
console.log(`Partidos archivados: ${matches} · ~${(total / matches).toFixed(2)} ms por partido`);
console.log(`Tamaño del estado: ${(JSON.stringify(state).length / 1e6).toFixed(1)} MB`);
