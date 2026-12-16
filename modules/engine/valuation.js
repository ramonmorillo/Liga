// Valor de mercado, cláusula y salario. Todo es DERIVADO de atributos, edad, contrato y posición.
// Los factores son estimaciones de diseño (no datos reales de mercado): se ajustan aquí.
// `potential` entra solo en jugadores jóvenes y NUNCA se muestra en la interfaz.

const POSITION_FACTOR = { POR: 0.85, DEF: 0.95, MED: 1, DEL: 1.1 };

function ageFactor(age) {
  if (age <= 21) return 1.15;
  if (age <= 24) return 1.08;
  if (age <= 28) return 1;
  if (age <= 30) return 0.8;
  if (age <= 32) return 0.6;
  return 0.4;
}

function contractFactor(yearsLeft) {
  if (yearsLeft <= 0) return 0.75;
  if (yearsLeft === 1) return 0.9;
  return 1;
}

/** Presupuesto inicial según el nivel del club (fuerza 1-100): ~6 M€ en lo más bajo de Segunda, ~55 M€ en la cola de Primera, ~150 M€ en la cima. */
export const levelBudget = (strength) => Math.round(6e6 * Math.exp(0.115 * (strength - 52)));

/** Valor de mercado en euros. `yearsLeft` = temporadas de contrato que le quedan. */
export function marketValue(player, yearsLeft = 2) {
  const youthWeight = player.age <= 23 ? (24 - player.age) / 7 : 0;
  const effective = player.overall + Math.max(0, (player.potential ?? player.overall) - player.overall) * 0.35 * youthWeight;
  // Curva exponencial por nivel (media 1-20 → 1-100 del juego): ~0,2 M€ con 45, ~4 M€ con 65, ~20 M€ con 75, ~90 M€ con 85.
  const base = 200000 * Math.exp(0.1528 * (effective - 45));
  const value = base * ageFactor(player.age) * contractFactor(yearsLeft) * (POSITION_FACTOR[player.position] ?? 1);
  return Math.max(150000, Math.round(value));
}

/** Salario anual orientativo (≈ 7 % del valor, con mínimo). No se descuenta del presupuesto: ver ROADMAP, pregunta 10. */
export function wageFor(player) {
  return Math.max(60000, Math.round(player.value * 0.07));
}

/** Precio que pide un club IA: sube con la calidad, baja con la edad y con el contrato corto. */
export function askingPrice(player, yearsLeft) {
  const pressure = (player.age >= 30 ? 0.08 : 0) + (yearsLeft <= 0 ? 0.17 : yearsLeft === 1 ? 0.08 : 0);
  const star = player.overall >= 84 ? 0.08 : 0;
  return Math.round(player.value * (1.03 + star - pressure));
}
