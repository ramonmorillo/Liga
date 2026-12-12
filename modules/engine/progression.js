// Progresión anual de los jugadores: edad, potencial oculto, minutos jugados y personalidad.
// (El entrenamiento día a día llega en la Fase 4; aquí la ayuda de la personalidad hace de sustituto.)
import { chance, random } from '../core/rng.js';
import { ATTRIBUTES, refreshOverall } from './attributes.js';

export const PERSONALITIES = ['Profesional', 'Ambicioso', 'Leal', 'Temperamental', 'Despreocupado'];

const GROWTH_MULTIPLIER = { Profesional: 1.2, Ambicioso: 1.1, Leal: 1, Temperamental: 0.95, Despreocupado: 0.8 };

/** Cambio esperado por temporada (puntos de atributo) según edad y grupo. */
function ageDelta(group, age) {
  if (group === 'Físicos') {
    if (age <= 21) return 0.9;
    if (age <= 25) return 0.3;
    if (age <= 28) return 0;
    if (age <= 31) return -0.3;
    return -0.7;
  }
  if (group === 'Mentales') {
    if (age <= 21) return 0.7;
    if (age <= 29) return 0.4;
    if (age <= 33) return 0.15;
    return -0.2;
  }
  if (group === 'Portero') {
    if (age <= 22) return 0.8;
    if (age <= 30) return 0.3;
    if (age <= 34) return 0;
    return -0.4;
  }
  if (age <= 21) return 0.9;
  if (age <= 26) return 0.4;
  if (age <= 30) return 0;
  if (age <= 33) return -0.2;
  return -0.5;
}

/**
 * Desarrolla un jugador un año (se llama tras sumar la edad).
 * `playedShare` (0–1) = partidos de liga jugados / jornadas: más minutos, más crecimiento.
 * El crecimiento se frena al acercarse al potencial oculto (`potential`, escala de partido); el declive no depende de él.
 */
export function developPlayer(player, playedShare, boost = {}) {
  const room = Math.max(0, (player.potential - player.overall) / 5); // en puntos de atributo
  const growthFactor = Math.min(1, room / 2.5) * (0.7 + 0.6 * Math.max(0, Math.min(1, playedShare))) * (GROWTH_MULTIPLIER[player.personality] || 1);
  ATTRIBUTES.forEach((attr, i) => {
    const base = ageDelta(attr.group, player.age);
    const expected = base > 0 ? base * growthFactor * (boost[attr.group] ?? 1) : base;
    const raw = expected + (random() - 0.5) * 0.9;
    const step = Math.floor(raw) + (chance(raw - Math.floor(raw)) ? 1 : 0);
    player.attrs[i] = Math.max(1, Math.min(20, player.attrs[i] + step));
  });
  refreshOverall(player);
  // El potencial no puede quedar por debajo de lo ya conseguido y se agota con los años.
  player.potential = player.age >= 29 ? player.overall : Math.max(player.potential, player.overall);
}
