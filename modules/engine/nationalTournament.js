// Torneos de selecciones: se juegan como un «intermedio» entre temporadas (state.national.interlude).
// Eurocopa: tras las temporadas 2, 6, 10… · Mundial: tras las 4, 8, 12… Mientras dura, «Jugar fecha» avanza un día del torneo.
// Nivel ligero: las selecciones rivales son solo una valoración (sin plantilla). Todo el azar sale de core/rng.js.
import { random } from '../core/rng.js';
import { nationByCode } from '../../data/nations.js';
import { addInbox } from './inbox.js';
import { playManagedMatch, releaseManagedNation } from './nationalManage.js';
import { drawGroups, euroRound16, GROUP_DAYS, qualifyTeams, sortRows, worldCupRound32 } from './nationalDraw.js';

const poisson = (lambda) => {
  const limit = Math.exp(-lambda);
  let k = 0;
  let p = random();
  while (p > limit && k < 9) { k += 1; p *= random(); }
  return k;
};

export function ensureNational(state) {
  if (!state.national) state.national = { interlude: null, last: null, history: [] };
  return state.national;
}

/** Torneo que toca al cerrar la temporada `closedSeason` (2 → Eurocopa, 4 → Mundial, 6 → Eurocopa…). */
export function tournamentAfterSeason(closedSeason) {
  if (closedSeason < 2 || closedSeason % 2 !== 0) return null;
  return closedSeason % 4 === 2 ? 'euro' : 'worldcup';
}

const ROUND_BY_TIES = { 16: 'Dieciseisavos', 8: 'Octavos', 4: 'Cuartos', 2: 'Semifinales', 1: 'Final' };

export function startNationalTournament(state, kind) {
  const national = ensureNational(state);
  const teams = qualifyTeams(kind);
  const groups = drawGroups(teams).map((g) => ({ ...g, table: g.codes.map((code) => ({ code, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 })), matches: [] }));
  national.interlude = {
    kind,
    year: state.year,
    afterSeason: state.season - 1,
    title: kind === 'euro' ? 'Eurocopa' : 'Copa del Mundo',
    ratings: Object.fromEntries(teams.map((t) => [t.code, t.rating])),
    groups,
    rounds: [],
    day: 0,
    stage: 'groups',
    champion: null,
    runnerUp: null,
    third: null,
  };
  return national.interlude;
}

const ratingOf = (it) => (code) => it.ratings[code] || 50;

/** Un partido a neutral. Devuelve {hg, ag, pens?: [a, b]}; en eliminatoria nunca hay empate. */
function playTie(state, it, home, away, knockout) {
  const diff = (it.ratings[home] - it.ratings[away]) / 25;
  const managed = it.managed && (it.managed.code === home || it.managed.code === away);
  let { hg, ag } = managed ? playManagedMatch(state, it, home, away) : { hg: poisson(1.3 * Math.exp(diff)), ag: poisson(1.3 * Math.exp(-diff)) };
  const result = { hg, ag };
  if (knockout && hg === ag) {
    hg += poisson(0.45 * Math.exp(diff));
    ag += poisson(0.45 * Math.exp(-diff));
    result.hg = hg; result.ag = ag;
    if (hg === ag) {
      result.extra = true;
      let a = 0; let b = 0;
      for (let i = 0; i < 5 || a === b; i += 1) {
        if (random() < 0.5 + diff / 12) a += 1;
        if (random() < 0.5 - diff / 12) b += 1;
        if (i >= 9) { if (a === b) a += 1; break; }
      }
      result.pens = [a, b];
    } else result.extra = true;
  }
  return result;
}

const winnerOf = (m) => (m.pens ? (m.pens[0] > m.pens[1] ? m.home : m.away) : m.hg > m.ag ? m.home : m.away);

function playGroupDay(state, it, dayIndex) {
  it.groups.forEach((g) => {
    GROUP_DAYS[dayIndex].forEach(([i, j]) => {
      const home = g.codes[i];
      const away = g.codes[j];
      const r = playTie(state, it, home, away, false);
      g.matches.push({ home, away, ...r, day: dayIndex });
      reportManaged(state, it, { home, away, ...r }, `Grupo ${g.name}, jornada ${dayIndex + 1}`);
      const rows = [g.table.find((x) => x.code === home), g.table.find((x) => x.code === away)];
      [[rows[0], r.hg, r.ag], [rows[1], r.ag, r.hg]].forEach(([row, gf, ga]) => {
        row.p += 1; row.gf += gf; row.ga += ga;
        if (gf > ga) { row.w += 1; row.pts += 3; } else if (gf === ga) { row.d += 1; row.pts += 1; } else row.l += 1;
      });
    });
    sortRows(g.table, ratingOf(it));
  });
}

const nameOf = (code) => nationByCode(code)?.name || code;

/** Aviso en la bandeja con el resultado de la selección del usuario (hace que «Continuar» se detenga). */
function reportManaged(state, it, m, label) {
  if (!it.managed || (m.home !== it.managed.code && m.away !== it.managed.code)) return;
  const mine = m.home === it.managed.code;
  const won = m.pens ? (m.pens[0] > m.pens[1]) === mine : (m.hg > m.ag) === mine;
  const draw = !m.pens && m.hg === m.ag;
  addInbox(state, {
    type: 'selección',
    title: `${label}: ${draw ? 'empate' : won ? 'victoria' : 'derrota'}`,
    text: `${nameOf(m.home)} ${m.hg}-${m.ag} ${nameOf(m.away)}${m.pens ? ` (penaltis ${m.pens[0]}-${m.pens[1]})` : m.extra ? ' (tras prórroga)' : ''}.`,
    action: { view: 'national', label: 'Ver el torneo' },
  });
}

function managedSummary(it, code) {
  const area = it.kind === 'euro' ? 'de Europa' : 'del mundo';
  if (it.champion === code) return `¡Campeón ${area}!`;
  const played = [...it.rounds].reverse().find((r) => r.matches.some((m) => m.home === code || m.away === code));
  if (!played) return 'Eliminado en la fase de grupos';
  const m = played.matches.find((x) => x.home === code || x.away === code);
  const won = m.pens ? (m.pens[0] > m.pens[1]) === (m.home === code) : (m.hg > m.ag) === (m.home === code);
  if (played.name === 'Final') return `Subcampeón ${area}`;
  if (played.name === 'Tercer puesto') return won ? 'Tercer puesto' : 'Cuarto puesto';
  return `Eliminado en ${played.name.toLowerCase()}`;
}

function addRound(it, name, pairs) {
  it.rounds.push({ name, played: false, matches: pairs.map(([home, away]) => ({ home, away })) });
}

function finishTournament(state) {
  const national = ensureNational(state);
  const it = national.interlude;
  const final = it.rounds.find((r) => r.name === 'Final').matches[0];
  it.champion = winnerOf(final);
  it.runnerUp = it.champion === final.home ? final.away : final.home;
  const bronze = it.rounds.find((r) => r.name === 'Tercer puesto')?.matches[0];
  it.third = bronze ? winnerOf(bronze) : null;
  it.stage = 'done';
  national.history.push({ kind: it.kind, title: it.title, year: it.year, afterSeason: it.afterSeason, champion: it.champion, runnerUp: it.runnerUp, third: it.third, finalScore: `${final.hg}-${final.ag}${final.pens ? ` (pen. ${final.pens[0]}-${final.pens[1]})` : ''}` });
  national.last = it;
  national.interlude = null;
  const managed = releaseManagedNation(state, it, (code) => managedSummary(it, code));
  if (managed) national.history.at(-1).managed = { code: it.managed.code, result: managed };
}

/** Avanza un día del torneo. Devuelve { done, message }; al terminar deja el torneo en `national.last`. */
export function playNationalDay(state) {
  const national = ensureNational(state);
  const it = national.interlude;
  if (!it) return { done: true, message: 'No hay torneo en curso' };
  let message;

  if (it.stage === 'groups') {
    playGroupDay(state, it, it.day);
    message = `${it.title}: jornada ${it.day + 1} de grupos`;
    it.day += 1;
    if (it.day === 3) {
      it.stage = 'knockout';
      const pairs = it.kind === 'euro' ? euroRound16(it.groups) : worldCupRound32(it.groups, ratingOf(it));
      addRound(it, ROUND_BY_TIES[pairs.length], pairs);
    }
  } else {
    const round = it.rounds.find((r) => !r.played);
    message = `${it.title}: ${round.name}`;
    round.matches.forEach((m) => { Object.assign(m, playTie(state, it, m.home, m.away, true)); reportManaged(state, it, m, round.name); });
    round.played = true;
    const winners = round.matches.map(winnerOf);
    if (round.name === 'Semifinales') {
      if (it.kind === 'worldcup') addRound(it, 'Tercer puesto', [round.matches.map((m, i) => (winners[i] === m.home ? m.away : m.home))]);
      addRound(it, 'Final', [winners]);
    } else if (round.name !== 'Final' && round.name !== 'Tercer puesto') {
      const pairs = [];
      for (let i = 0; i < winners.length; i += 2) pairs.push([winners[i], winners[i + 1]]);
      addRound(it, ROUND_BY_TIES[pairs.length], pairs);
    }
    if (it.rounds.every((r) => r.played) && it.rounds.some((r) => r.name === 'Final')) finishTournament(state);
  }
  return { done: !national.interlude, message };
}
