// Atributos de jugador al estilo FM (1–20) y valoración por posición.
// Los atributos se guardan como lista de enteros (`player.attrs`, mismo orden que ATTRIBUTES) para ocupar poco.
// `player.overall` (escala ~40–95) es un valor DERIVADO y cacheado: se recalcula con `refreshOverall` cuando cambian los atributos.
import { randInt } from '../core/rng.js';

export const ATTRIBUTES = [
  { key: 'fin', label: 'Finalización', group: 'Técnicos' },
  { key: 'pas', label: 'Pase', group: 'Técnicos' },
  { key: 'reg', label: 'Regate', group: 'Técnicos' },
  { key: 'con', label: 'Control', group: 'Técnicos' },
  { key: 'cab', label: 'Cabeceo', group: 'Técnicos' },
  { key: 'ent', label: 'Entradas', group: 'Técnicos' },
  { key: 'cen', label: 'Centros', group: 'Técnicos' },
  { key: 'mar', label: 'Marcaje', group: 'Técnicos' },
  { key: 'vis', label: 'Visión', group: 'Mentales' },
  { key: 'des', label: 'Desmarque', group: 'Mentales' },
  { key: 'col', label: 'Colocación', group: 'Mentales' },
  { key: 'dec', label: 'Decisiones', group: 'Mentales' },
  { key: 'cnc', label: 'Concentración', group: 'Mentales' },
  { key: 'agr', label: 'Agresividad', group: 'Mentales' },
  { key: 'vel', label: 'Velocidad', group: 'Físicos' },
  { key: 'ace', label: 'Aceleración', group: 'Físicos' },
  { key: 'res', label: 'Resistencia', group: 'Físicos' },
  { key: 'fue', label: 'Fuerza', group: 'Físicos' },
  { key: 'agi', label: 'Agilidad', group: 'Físicos' },
  { key: 'sal', label: 'Salto', group: 'Físicos' },
  { key: 'ref', label: 'Reflejos', group: 'Portero' },
  { key: 'man', label: 'Manejo', group: 'Portero' },
  { key: 'sli', label: 'Salidas', group: 'Portero' },
  { key: 'dis', label: 'Distribución', group: 'Portero' },
];

const IDX = Object.fromEntries(ATTRIBUTES.map((a, i) => [a.key, i]));
const GK_FROM = IDX.ref;

// Peso de cada atributo en la valoración por posición específica (los no listados pesan 0).
const WEIGHTS = {
  POR: { ref: 4, man: 3, sli: 2, dis: 1, col: 2, cnc: 2, dec: 1, agi: 2 },
  DFC: { mar: 4, ent: 3, cab: 3, col: 3, fue: 2, sal: 2, cnc: 2, agr: 1, dec: 1, vel: 1 },
  LI: { ent: 3, mar: 3, vel: 3, cen: 2, res: 2, ace: 2, col: 1, pas: 1 },
  LD: { ent: 3, mar: 3, vel: 3, cen: 2, res: 2, ace: 2, col: 1, pas: 1 },
  MCD: { ent: 3, col: 3, pas: 2, mar: 2, res: 2, dec: 2, fue: 1, cnc: 1 },
  MC: { pas: 4, vis: 3, con: 2, dec: 3, res: 2, ent: 1, des: 1, reg: 1 },
  MCO: { vis: 4, pas: 3, reg: 3, con: 3, fin: 2, des: 2, dec: 2, ace: 1 },
  EI: { reg: 4, vel: 3, ace: 3, cen: 2, fin: 2, des: 2, con: 1, agi: 1 },
  ED: { reg: 4, vel: 3, ace: 3, cen: 2, fin: 2, des: 2, con: 1, agi: 1 },
  DC: { fin: 5, des: 3, cab: 2, con: 2, ace: 1, fue: 2, col: 2, dec: 1, vel: 1 },
  CAI: { cen: 3, res: 3, vel: 2, pas: 2, ent: 2, reg: 1, dec: 1, ace: 1 },
  CAD: { cen: 3, res: 3, vel: 2, pas: 2, ent: 2, reg: 1, dec: 1, ace: 1 },
};

const weightList = Object.fromEntries(Object.entries(WEIGHTS).map(([pos, w]) => [
  pos,
  Object.entries(w).map(([key, weight]) => [IDX[key], weight]),
]));
const weightSum = Object.fromEntries(Object.entries(WEIGHTS).map(([pos, w]) => [pos, Object.values(w).reduce((a, b) => a + b, 0)]));

/** Valoración 1–20 de los atributos para una posición específica (p. ej. 'DFC'). */
export function positionRating(attrs, specificPosition) {
  const list = weightList[specificPosition] || weightList.MC;
  return list.reduce((acc, [i, w]) => acc + attrs[i] * w, 0) / weightSum[specificPosition || 'MC'];
}

/** Valoración global en escala de partido (≈ 40–95) para la posición propia del jugador. */
export function overallFromAttrs(attrs, specificPosition) {
  return Math.round(positionRating(attrs, specificPosition) * 5);
}

/** Recalcula `player.overall` a partir de los atributos. Llamar siempre que cambien. */
export function refreshOverall(player) {
  player.overall = overallFromAttrs(player.attrs, player.specificPosition);
  return player.overall;
}

const clamp = (value) => Math.max(1, Math.min(20, Math.round(value)));

/** Genera atributos coherentes con una posición y una valoración objetivo (escala de partido). Usa el RNG de la partida. */
export function generateAttributes(specificPosition, targetOverall) {
  const list = weightList[specificPosition] || weightList.MC;
  const total = weightSum[specificPosition];
  const base = targetOverall / 5;
  const maxWeight = Math.max(...list.map(([, w]) => w));
  const relMean = list.reduce((acc, [, w]) => acc + (w / maxWeight) * w, 0) / total;
  const attrs = ATTRIBUTES.map((_, i) => {
    const entry = list.find(([j]) => j === i);
    if (entry) return clamp(base + 4 * (entry[1] / maxWeight - relMean) + randInt(-2, 2));
    if (i >= GK_FROM && specificPosition !== 'POR') return randInt(1, 4);
    return clamp(base * 0.55 + randInt(-2, 2));
  });
  // Corrección: acerca la valoración al objetivo desplazando los atributos que cuentan.
  for (let pass = 0; pass < 4; pass += 1) {
    const diff = Math.round(base - positionRating(attrs, specificPosition));
    if (diff === 0) break;
    list.forEach(([i]) => {
      attrs[i] = clamp(attrs[i] + diff);
    });
  }
  return attrs;
}
