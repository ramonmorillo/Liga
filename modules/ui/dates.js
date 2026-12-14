// Fechas del calendario sin usar el reloj del sistema: números de día desde 1970-01-01 (algoritmo civil de Hinnant).
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const monthName = (m) => MONTHS[m - 1];

export function dayNumber(y, m, d) {
  const yy = y - (m <= 2 ? 1 : 0);
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  return era * 146097 + yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy - 719468;
}

export function civil(day) {
  const z = day + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const m = mp < 10 ? mp + 3 : mp - 9;
  return { y: yoe + era * 400 + (m <= 2 ? 1 : 0), m, d: doy - Math.floor((153 * mp + 2) / 5) + 1 };
}

/** 0 = lunes … 6 = domingo. */
export const weekdayMon = (day) => (((day + 3) % 7) + 7) % 7;

/**
 * Fecha de cada «fecha» (dateIndex) de la temporada en un año normal: la liga se juega los sábados desde mediados de
 * agosto y las demás competiciones entre semana (miércoles). Es solo presentación: el motor no usa fechas reales.
 */
export function seasonDates(state) {
  const indices = [...new Set((state.seasonCalendar || []).map((event) => event.dateIndex))].sort((a, b) => a - b);
  const isLeague = (index) => state.seasonCalendar.some((event) => event.dateIndex === index && event.competitionId === 'league');
  const aug15 = dayNumber(state.year, 8, 15);
  const firstSaturday = aug15 + ((5 - weekdayMon(aug15) + 7) % 7);
  const map = new Map();
  let cursor = firstSaturday - 12;
  indices.forEach((index) => {
    if (isLeague(index)) cursor += ((5 - weekdayMon(cursor) + 7) % 7) || 7;
    else cursor += weekdayMon(cursor) === 5 ? 4 : 1;
    map.set(index, cursor);
  });
  return map;
}
