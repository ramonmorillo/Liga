// Textos de los eventos del partido. SIN azar: la variante se elige con una huella del minuto y del jugador,
// así el modo directo (con texto) y el rápido (sin texto) consumen el mismo azar y dan el mismo partido.
const hash = (text) => [...text].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
const choose = (options, seed) => options[hash(seed) % options.length];

const TEXTS = {
  goal: [
    (n, c) => `¡Gol de ${n}!${c}`,
    (n, c) => `${n} bate al portero y marca.${c}`,
    (n, c) => `Remate de ${n} que se cuela en la red.${c}`,
  ],
  penalty: [(n) => `Gol de penalti de ${n}.`, (n) => `${n} no perdona desde los once metros.`],
  ownGoal: [(n) => `Autogol de ${n}.`, (n) => `${n} desvía el balón a su propia portería.`],
  yellow: [(n) => `Amarilla para ${n}.`, (n) => `El árbitro amonesta a ${n}.`],
  red: [(n, c) => `Roja para ${n}${c}.`],
  penaltyMiss: [(n) => `¡${n} falla el penalti!`, (n) => `Penalti fallado por ${n}.`],
  save: [(n, c) => `¡Paradón de ${n}!${c}`, (n, c) => `${n} se estira y evita el gol.${c}`],
  injury: [(n) => `${n} se duele y tendrá que retirarse.`, (n) => `Lesión de ${n}.`],
};

/** Texto del evento. `event.assistName` se añade a los goles; `event.reason` a las rojas. */
export function narrate(event) {
  const list = TEXTS[event.type] || TEXTS.goal;
  const extra = event.type === 'save' ? (event.shooterName ? ` Tiraba ${event.shooterName}.` : '') : event.type === 'red' ? (event.reason ? ` (${event.reason})` : '') : (event.assistName ? ` Asistencia de ${event.assistName}.` : '');
  return choose(list, `${event.minute}${event.playerId}${event.type}`)(event.playerName, extra);
}

/** Para la interfaz: usa el texto guardado o lo genera al vuelo (los partidos del modo rápido no lo guardan). */
export function eventText(event) {
  return event.text || narrate(event);
}
