// Generador de números aleatorios con semilla (mulberry32).
// ÚNICO sitio del proyecto donde se permite generar azar. Math.random y Date.now están prohibidos fuera de aquí.
//
// Cómo funciona: el estado del generador vive DENTRO de la partida (state.rng) para que se guarde y se cargue
// con ella. Con `bindRng(state)` se le dice al módulo qué partida está en marcha; a partir de ahí todas las
// llamadas (random, randInt, pick...) avanzan ese mismo estado. Misma semilla => misma temporada.

let active = null;

/** Semilla para una partida nueva. Único punto del proyecto que usa el reloj y Math.random. */
export function freshSeed() {
  return ((Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0) || 1;
}

/** Crea el bloque de estado del generador. `seq` alimenta los identificadores únicos (uid). */
export function createRngState(seed) {
  const s = (Number(seed) >>> 0) || 1;
  return { seed: s, s, seq: 0 };
}

/** Activa el generador de una partida. Hay que llamarlo al crear, cargar o importar una partida. */
export function bindRng(state) {
  if (!state?.rng || typeof state.rng.s !== 'number') throw new Error('La partida no tiene generador aleatorio (state.rng)');
  active = state.rng;
  return state;
}

function ensureActive() {
  if (!active) throw new Error('RNG sin enlazar: llama a bindRng(state) antes de usar azar');
  return active;
}

/** Número real en [0, 1). Algoritmo mulberry32. */
export function random() {
  const r = ensureActive();
  r.s = (r.s + 0x6d2b79f5) >>> 0;
  let t = r.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Real en [min, max). */
export function randFloat(min, max) {
  return random() * (max - min) + min;
}

/** Entero en [min, max], ambos incluidos. */
export function randInt(min, max) {
  return Math.floor(random() * (max - min + 1)) + min;
}

/** true con probabilidad p (0..1). */
export function chance(p) {
  return random() < p;
}

/** Elemento aleatorio de una lista. */
export function pick(list) {
  return list[Math.floor(random() * list.length)];
}

/** Copia barajada (Fisher-Yates). No modifica la lista original. */
export function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Identificador único y reproducible: prefijo + contador de la partida. */
export function uid(prefix) {
  const r = ensureActive();
  r.seq += 1;
  return `${prefix}-${r.seq.toString(36)}`;
}
