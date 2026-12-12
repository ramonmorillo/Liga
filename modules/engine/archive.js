// Archivo de partidos: mantiene el tamaño de la partida acotado.
// Los partidos de temporadas antiguas pasan a formato compacto (marcador, ids de los rivales y competición);
// se pierden goles, tarjetas, eventos y estadísticas, que ninguna pantalla consulta de temporadas pasadas.

// Los nombres y etiquetas se reconstruyen a partir de los ids de equipo y de la competición.
const KEEP_FIELDS = [
  'season', 'matchday', 'division', 'competition', 'round', 'leg',
  'homeTeamId', 'awayTeamId', 'homeGoals', 'awayGoals', 'extraTime', 'penalties',
];

export function compactMatchRecord(record) {
  if (record.compact) return record;
  const slim = { compact: true };
  KEEP_FIELDS.forEach((field) => {
    if (record[field] !== undefined && record[field] !== null) slim[field] = record[field];
  });
  return slim;
}

/** Compacta los partidos con temporada < state.season - (keepSeasons - 1). Devuelve cuántos compactó. */
export function compactOldMatches(state, keepSeasons = 1) {
  const firstFull = state.season - (keepSeasons - 1);
  let count = 0;
  Object.entries(state.matchArchive).forEach(([id, record]) => {
    if (record.season < firstFull && !record.compact) {
      state.matchArchive[id] = compactMatchRecord(record);
      count += 1;
    }
  });
  return count;
}
