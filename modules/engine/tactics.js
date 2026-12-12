// Tácticas de equipo: mentalidad, presión, línea defensiva, ritmo y anchura. Sin azar.
export const TACTIC_OPTIONS = {
  mentality: ['defensiva', 'equilibrada', 'ofensiva'],
  pressing: ['baja', 'media', 'alta'],
  line: ['baja', 'media', 'alta'],
  tempo: ['lento', 'normal', 'rápido'],
  width: ['estrecha', 'normal', 'ancha'],
};

export const TACTIC_LABELS = { mentality: 'Mentalidad', pressing: 'Presión', line: 'Línea defensiva', tempo: 'Ritmo', width: 'Anchura' };

// Táctica por defecto según el estilo del club (el estilo sigue siendo la etiqueta que ve el jugador).
const STYLE_TACTICS = {
  Posesión: { mentality: 'equilibrada', pressing: 'media', line: 'alta', tempo: 'lento', width: 'ancha' },
  'Ataque directo': { mentality: 'ofensiva', pressing: 'media', line: 'media', tempo: 'rápido', width: 'ancha' },
  'Presión alta': { mentality: 'ofensiva', pressing: 'alta', line: 'alta', tempo: 'rápido', width: 'normal' },
  Contraataque: { mentality: 'defensiva', pressing: 'baja', line: 'baja', tempo: 'rápido', width: 'normal' },
  'Bloque bajo': { mentality: 'defensiva', pressing: 'baja', line: 'baja', tempo: 'lento', width: 'estrecha' },
  Transiciones: { mentality: 'equilibrada', pressing: 'media', line: 'media', tempo: 'normal', width: 'normal' },
  'Juego físico': { mentality: 'equilibrada', pressing: 'alta', line: 'media', tempo: 'normal', width: 'normal' },
};

export function defaultTactics(style) {
  return { ...(STYLE_TACTICS[style] || STYLE_TACTICS.Transiciones) };
}

/** Rellena los campos tácticos que falten (sin pisar la formación ni lo que el jugador ya eligió). */
export function ensureTactics(team) {
  team.tactics = { ...defaultTactics(team.style), ...team.tactics };
  return team.tactics;
}

const idx = (list, value) => list.indexOf(value) - 1; // -1, 0, +1

/**
 * Efecto de una táctica como multiplicadores sobre el perfil del equipo.
 * attack/defense/build/press: ×; pace: cambia la frecuencia de ataques; fatigue: pérdida de rendimiento en la 2.ª parte.
 */
export function tacticEffects(t) {
  const m = idx(TACTIC_OPTIONS.mentality, t.mentality);
  const p = idx(TACTIC_OPTIONS.pressing, t.pressing);
  const l = idx(TACTIC_OPTIONS.line, t.line);
  const r = idx(TACTIC_OPTIONS.tempo, t.tempo);
  const w = idx(TACTIC_OPTIONS.width, t.width);
  return {
    attack: 1 + 0.07 * m + 0.015 * w + 0.01 * r,
    defense: 1 - 0.06 * m - 0.025 * l - 0.01 * w + 0.02 * p,
    build: 1 + 0.03 * l - 0.03 * r + 0.01 * m,
    press: 1 + 0.08 * p,
    pace: 1 + 0.07 * r + 0.02 * p,
    fatigue: 0.04 * Math.max(0, p) + 0.02 * Math.max(0, r),
  };
}
