// Ligas extranjeras (nivel ligero): clubes reales de data/europeClubs.js, sin jugadores individuales.
// Se juegan FECHA A FECHA junto al calendario del jugador (dateRunner.js) y, al cerrar la temporada, sus tablas
// finales deciden los clubes extranjeros que juegan Europa (tournaments.js lee state.europeExternal).
import { EUROPE_LEAGUES, EUROPEAN_COMPETITION_NAMES } from '../../data/europeClubs.js';
import { countryOf, spainAsEuropeLeague } from '../../data/countries.js';
import { random, randInt, shuffle } from '../core/rng.js';
import { generateDoubleRoundRobin } from './scheduler.js';

const emptyRow = (team) => ({ teamId: team.id, teamName: team.name, points: 0, gf: 0, ga: 0, gd: 0, wins: 0, draws: 0, losses: 0, played: 0 });
const compareRows = (a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf || a.teamName.localeCompare(b.teamName);

/** Ligas que se simulan en versión ligera: todas menos la del país que dirige el jugador (esa va con el motor completo). */
export function foreignMetas(state) {
  const own = countryOf(state).leagueKey;
  return [...EUROPE_LEAGUES, spainAsEuropeLeague()].filter((meta) => meta.key !== own);
}

function buildLeague(meta) {
  // Cada temporada la fuerza varía un poco (forma del año).
  const teams = meta.clubs.map((club, idx) => ({
    id: `${meta.key}-t${idx + 1}`,
    name: club.name,
    strength: Math.max(55, Math.min(86, club.strength + randInt(-3, 3))),
    prestige: club.prestige,
    colors: club.colors,
  }));
  return { key: meta.key, teams, table: teams.map(emptyRow), played: 0, results: {} };
}

/** Crea (o recrea al cambiar de temporada) el estado de las ligas extranjeras. Usa azar: solo desde el motor. */
export function ensureForeignLeagues(state, season = state.season) {
  if (state.foreign?.season === season && state.foreign.leagues) return state.foreign;
  state.foreign = { season, leagues: Object.fromEntries(foreignMetas(state).map((meta) => [meta.key, buildLeague(meta)])) };
  return state.foreign;
}

// Goles con una distribución de Poisson (método de Knuth) usando solo el azar de la partida.
function poisson(lambda) {
  const limit = Math.exp(-lambda);
  let k = 0;
  let p = random();
  while (p > limit && k < 9) {
    k += 1;
    p *= random();
  }
  return k;
}

function playMatch(home, away) {
  const diff = home.strength - away.strength;
  return [poisson(1.45 * Math.exp(diff / 30)), poisson(1.15 * Math.exp(-diff / 30))];
}

function applyResult(rows, home, away, hg, ag) {
  const hr = rows.get(home.id);
  const ar = rows.get(away.id);
  hr.played += 1; ar.played += 1;
  hr.gf += hg; hr.ga += ag; ar.gf += ag; ar.ga += hg;
  hr.gd = hr.gf - hr.ga; ar.gd = ar.gf - ar.ga;
  if (hg > ag) { hr.points += 3; hr.wins += 1; ar.losses += 1; }
  else if (hg < ag) { ar.points += 3; ar.wins += 1; hr.losses += 1; }
  else { hr.points += 1; ar.points += 1; hr.draws += 1; ar.draws += 1; }
}

function sortTable(league) {
  league.table.sort(compareRows);
  league.table.forEach((row, idx) => { row.position = idx + 1; });
}

/** Juega todas las jornadas pendientes hasta `matchday` (inclusive). Idempotente. */
export function playForeignUpTo(state, matchday) {
  const foreign = ensureForeignLeagues(state);
  Object.values(foreign.leagues).forEach((league) => {
    const ids = league.teams.map((t) => t.id);
    const rounds = generateDoubleRoundRobin(ids);
    const byId = new Map(league.teams.map((t) => [t.id, t]));
    const rows = new Map(league.table.map((r) => [r.teamId, r]));
    const idx = new Map(ids.map((id, i) => [id, i]));
    let changed = false;
    while (league.played < rounds.length && league.played < matchday) {
      const round = rounds[league.played];
      league.results[round.matchday] = round.matches.map((m) => {
        const [hg, ag] = playMatch(byId.get(m.home), byId.get(m.away));
        applyResult(rows, byId.get(m.home), byId.get(m.away), hg, ag);
        return [idx.get(m.home), idx.get(m.away), hg, ag];
      });
      league.played += 1;
      changed = true;
    }
    if (changed || !league.table[0].position) sortTable(league);
  });
}

function leagueSummary(meta, league) {
  const { table, teams } = league;
  const cupPool = shuffle(teams).slice(0, 8);
  const cupChampion = [...cupPool].sort((a, b) => b.strength - a.strength + randInt(-4, 4))[0];
  return {
    key: meta.key,
    country: meta.country,
    language: meta.language,
    name: meta.familyName,
    full: Boolean(meta.full),
    cupName: meta.cupName,
    teams: teams.map(({ id, name, strength }) => ({ id, name, strength })),
    table,
    champion: table[0]?.teamName,
    championTeamId: table[0]?.teamId,
    cupChampion: cupChampion?.name,
    cupChampionTeamId: cupChampion?.id,
    europeSlots: {
      champions: [table[0]],
      cupWinners: [table.find((row) => row.teamId === cupChampion?.id) || table[1]],
      continental2: table.slice(1, 4),
    },
  };
}

/** Cierra la temporada de las ligas extranjeras y devuelve el resumen que lee Europa. Prepara la siguiente. */
export function closeForeignSeason(state) {
  playForeignUpTo(state, 999);
  const leagues = foreignMetas(state).map((meta) => leagueSummary(meta, state.foreign.leagues[meta.key]));
  const pick = (row, league) => ({ source: league.name, teamId: row.teamId, teamName: row.teamName });
  const qualifiers = {
    champions: leagues.map((l) => pick(l.europeSlots.champions[0], l)),
    cupWinners: leagues.map((l) => pick(l.europeSlots.cupWinners[0], l)),
    continental2: leagues.flatMap((l) => l.europeSlots.continental2.map((row) => pick(row, l))),
  };
  ensureForeignLeagues(state, state.season + 1);
  return { season: state.season, leagues, qualifiers, competitions: EUROPEAN_COMPETITION_NAMES };
}
