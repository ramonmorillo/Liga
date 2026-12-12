// Reglas configurables de la competición (viven en state.rules, así que se guardan con la partida).
// DECISIONES DE DISEÑO (ROADMAP, preguntas 1 y 2, "usa tu recomendación"):
//   - 3 ascensos y 3 descensos directos, sin playoff.
//   - La Copa la juegan Primera y Segunda juntas; los equipos mejor clasificados por prestigio se saltan la 1.ª ronda si no cuadra el cuadro.

export const DEFAULT_RULES = { promotions: 3, cupDivisions: ['d1', 'd2'] };

/** Jornadas de liga ida y vuelta para n equipos (con número impar, uno descansa cada jornada). */
export function roundsForTeams(n) {
  return (n % 2 === 0 ? n - 1 : n) * 2;
}

/** Jornadas del calendario: la división más larga manda; la más corta termina antes. */
export function totalLeagueRounds(state) {
  return Math.max(roundsForTeams(state.firstDivision.length), roundsForTeams(state.secondDivision.length));
}

/** Equipos que juegan la Copa según state.rules.cupDivisions. */
export function cupTeams(state) {
  return state.rules.cupDivisions.flatMap((division) => (division === 'd1' ? state.firstDivision : state.secondDivision));
}

/** Menor potencia de 2 que cabe n equipos (mínimo 2). */
export function bracketSize(n) {
  let size = 2;
  while (size < n) size *= 2;
  return size;
}
