// Ojeadores. Para jugadores de OTROS clubes la interfaz solo muestra una franja pública («70-79») hasta que
// el usuario pide un informe. El informe da una estimación con error que depende de la calidad del ojeador
// (`team.staff.scouting`, 1–100). El error se sortea UNA vez y se guarda: repetir el informe no lo promedia.
import { random } from '../core/rng.js';
import { getTeamById } from '../core/state.js';

const MAX_REPORTS = 80;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** Desviación típica (en puntos de valoración) del error de un ojeador de calidad `quality`. */
export function scoutErrorSd(quality) {
  return Math.max(0.8, (100 - quality) * 0.08);
}

/** Franja pública de valoración (sin azar, sin ojeador). */
export function publicTier(overall) {
  const low = Math.floor(overall / 10) * 10;
  return `${low}-${low + 9}`;
}

/** 1–5 estrellas de potencial a partir del valor oculto. */
export function potentialStars(potential) {
  return clamp(Math.round(1 + (potential - 55) / 10), 1, 5);
}

const noise = () => random() + random() + random() - 1.5; // ≈ N(0, 0.5²)

export function reportQuota(team) {
  return 6 + Math.floor((team.staff?.scouting ?? 50) / 10);
}

/** Informe guardado para un jugador, o null. */
export function getReport(team, playerId) {
  return team.scoutReports?.[playerId] || null;
}

/** Pide un informe sobre un jugador de otro club. Gasta cupo de la temporada (ver `reportQuota`). */
export function requestScoutReport(state, playerId) {
  const team = getTeamById(state, state.userTeamId);
  const owner = [...state.firstDivision, ...state.secondDivision].find((t) => t.squad.some((p) => p.id === playerId));
  const player = owner?.squad.find((p) => p.id === playerId);
  if (!team || !player) return { ok: false, message: 'Jugador no encontrado' };
  if (owner.id === team.id) return { ok: false, message: 'A tus propios jugadores los conoces de sobra' };
  team.scoutReports = team.scoutReports || {};
  const existing = team.scoutReports[playerId];
  if (existing && existing.season === state.season) return { ok: false, message: 'Ya tienes un informe de esta temporada sobre este jugador' };
  const quota = team.scoutQuota?.season === state.season ? team.scoutQuota : { season: state.season, used: 0 };
  if (quota.used >= reportQuota(team)) return { ok: false, message: `Tu ojeador no puede hacer más de ${reportQuota(team)} informes por temporada` };

  const quality = team.staff?.scouting ?? 50;
  const sd = scoutErrorSd(quality);
  team.scoutReports[playerId] = {
    season: state.season,
    overall: clamp(Math.round(player.overall + noise() * 2 * sd), 1, 99),
    margin: Math.ceil(sd * 1.5),
    stars: clamp(potentialStars(player.potential) + Math.round(noise() * 2 * ((100 - quality) / 50)), 1, 5),
    quality,
  };
  team.scoutQuota = { season: state.season, used: quota.used + 1 };
  const ids = Object.keys(team.scoutReports);
  if (ids.length > MAX_REPORTS) {
    ids.sort((a, b) => team.scoutReports[a].season - team.scoutReports[b].season).slice(0, ids.length - MAX_REPORTS).forEach((id) => delete team.scoutReports[id]);
  }
  return { ok: true, message: `Informe listo: ≈${team.scoutReports[playerId].overall} (±${team.scoutReports[playerId].margin})` };
}
