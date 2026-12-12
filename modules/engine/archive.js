// Archivo de partidos: mantiene el tamaño de la partida acotado.
// Al cerrar una temporada, sus partidos salen de `matchArchive` (detalle completo) y pasan a
// `history.pastMatches[temporada]` como tuplas cortas: solo competición, jornada/ronda, división,
// ids de los equipos, marcador y penaltis. Se pierden goles, tarjetas, eventos y estadísticas,
// que ninguna pantalla consulta de temporadas pasadas. Los nombres se reconstruyen con los ids.

/** Registro completo -> tupla [competición, jornada|ronda, división, local, visitante, golesL, golesV, penaltis|0]. */
export function packMatch(record) {
  return [
    record.competition,
    record.matchday ?? record.round ?? null,
    record.division ?? null,
    record.homeTeamId,
    record.awayTeamId,
    record.homeGoals,
    record.awayGoals,
    record.penalties ? [record.penalties.home, record.penalties.away] : 0,
  ];
}

/** Tupla -> objeto legible. */
export function unpackMatch(season, tuple) {
  const [competition, where, division, homeTeamId, awayTeamId, homeGoals, awayGoals, penalties] = tuple;
  return {
    season,
    competition,
    matchday: typeof where === 'number' ? where : null,
    round: typeof where === 'string' ? where : null,
    division,
    homeTeamId,
    awayTeamId,
    homeGoals,
    awayGoals,
    penalties: penalties ? { home: penalties[0], away: penalties[1] } : null,
  };
}

/** Todos los partidos de una temporada (detallados o archivados), como objetos. */
export function matchesOfSeason(state, season) {
  const current = Object.values(state.matchArchive).filter((record) => record.season === season);
  const past = (state.history.pastMatches?.[season] || []).map((tuple) => unpackMatch(season, tuple));
  return [...current, ...past];
}

/** Emergencia (cuota llena): vacía el detalle de los partidos de la temporada en curso sin quitarlos del archivo. */
export function stripMatchDetail(state) {
  Object.values(state.matchArchive).forEach((record) => {
    record.goals = [];
    record.cards = [];
    record.injuries = [];
    record.events = [];
    record.summaryText = '';
    record.stats = { possession: [0, 0], shots: [0, 0], shotsOnTarget: [0, 0] };
  });
}

/** Archiva los partidos de temporadas anteriores a la actual (o a `keepFrom`). Devuelve cuántos archivó. */
export function compactOldMatches(state, keepFrom = state.season) {
  state.history.pastMatches = state.history.pastMatches || {};
  let count = 0;
  Object.entries(state.matchArchive).forEach(([id, record]) => {
    if (record.season >= keepFrom) return;
    (state.history.pastMatches[record.season] = state.history.pastMatches[record.season] || []).push(packMatch(record));
    delete state.matchArchive[id];
    count += 1;
  });
  return count;
}
