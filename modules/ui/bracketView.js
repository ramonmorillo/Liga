import { getTeamById } from '../core/state.js';
import { EUROPE_LEAGUES } from '../../data/europeClubs.js';
import { spainAsEuropeLeague } from '../../data/countries.js';
import { crestSvg } from './renderers.js';

const REAL = new Map([...EUROPE_LEAGUES, spainAsEuropeLeague()].flatMap((l) => l.clubs.map((club) => [club.name, club])));
const GREY = ['#475569', '#94a3b8'];

export function crestFor(state, id, name, size = 20) {
  const team = id && getTeamById(state, id);
  if (team) return crestSvg(team, size);
  return crestSvg({ name: name || '?', colors: REAL.get(name)?.colors || GREY }, size);
}

const split = (score) => (score || '').split('-').map((n) => n.trim());

/** Una fila de equipo: escudo, nombre y marcadores (ida, vuelta, global). */
function row(state, side, node) {
  const { id, name } = node[side];
  const other = side === 'home' ? 'away' : 'home';
  const mine = node.winnerId && node.winnerId === id;
  const idx = side === 'home' ? 0 : 1;
  const leg1 = split(node.leg1)[idx];
  // En la vuelta juega de local el otro equipo: sus goles van en orden inverso.
  const leg2 = split(node.leg2)[1 - idx];
  const agg = split(node.aggregate)[idx];
  const nums = node.twoLegged ? [leg1, leg2, agg] : [leg1];
  const lost = node.winnerId && !mine && node[other].id === node.winnerId;
  return `<div class="kb-row ${mine ? 'win' : ''} ${lost ? 'lose' : ''} ${id && id === state.userTeamId ? 'me' : ''}">
    ${name ? `${crestFor(state, id, name)}<span class="kb-name">${name}</span>` : '<span class="kb-name tbd">Por determinar</span>'}
    <span class="kb-nums">${nums.map((n, i) => `<b class="${node.twoLegged && i === 2 ? 'agg' : ''}">${n ?? ''}</b>`).join('')}</span>
  </div>`;
}

function nodeHtml(state, node) {
  if (node.bye) {
    return `<div class="kb-match bye">${row(state, 'home', { ...node, away: {}, winnerId: node.home.id })}<small>Pasa directo</small></div>`;
  }
  return `<div class="kb-match ${node.winnerId ? 'played' : ''}">${row(state, 'home', node)}${row(state, 'away', node)}</div>`;
}

/** Convierte las rondas del motor en nodos del cuadro; las rondas aún sin sorteo se rellenan con huecos. */
function buildColumns(t) {
  const cols = [];
  let expected = Math.ceil((t.participants?.length || 2) / 2);
  (t.rounds || []).forEach((round, i) => {
    const pairs = round.pairs || [];
    const nodes = pairs.length
      ? pairs.map((pair, idx) => {
        if (pair.byeWinner) return { bye: true, home: pair.homeRef || pair.byeWinner, away: {}, winnerId: pair.byeWinner.id };
        const m = (round.matches || []).find((x) => x.pairIndex === idx);
        const home = m ? { id: m.homeTeamId, name: m.homeName } : pair.homeRef || {};
        const away = m ? { id: m.awayTeamId, name: m.awayName } : pair.awayRef || {};
        return { home, away, twoLegged: round.twoLegged, leg1: m?.leg1?.score, leg2: m?.leg2?.score, aggregate: m?.aggregate, winnerId: m?.winnerId };
      })
      : (round.matches || []).length
        ? round.matches.map((m) => ({ home: { id: m.homeTeamId, name: m.homeName }, away: { id: m.awayTeamId, name: m.awayName }, twoLegged: round.twoLegged, leg1: m.leg1?.score, leg2: m.leg2?.score, aggregate: m.aggregate, winnerId: m.winnerId }))
        : Array.from({ length: i === (t.rounds.length - 1) ? 1 : expected }, () => ({ home: {}, away: {}, twoLegged: round.twoLegged }));
    cols.push({ title: round.round, nodes });
    expected = Math.max(1, Math.ceil(nodes.length / 2));
  });
  return cols;
}

export function bracketView(state, t) {
  if (!t) return '<article class="card"><p>No disponible en esta temporada.</p></article>';
  if (t.skipped) return `<article class="card"><h3>${t.title}</h3><p class="small">No disputada: ${t.skipReason}.</p></article>`;
  const cols = buildColumns(t);
  const body = cols.map((col, ci) => {
    const last = ci === cols.length - 1;
    const groups = [];
    for (let i = 0; i < col.nodes.length; i += last ? 1 : 2) groups.push(col.nodes.slice(i, i + (last ? 1 : 2)));
    return `<div class="kb-col"><h4>${col.title}</h4><div class="kb-groups">${groups.map((g) => `<div class="kb-group ${last ? 'last' : g.length === 2 ? 'pair' : ''}">${g.map((n) => `<div class="kb-slot">${nodeHtml(state, n)}</div>`).join('')}</div>`).join('')}</div></div>`;
  }).join('');
  const champ = t.championName
    ? `<div class="kb-col kb-champ"><h4>Campeón</h4><div class="kb-groups"><div class="kb-group last"><div class="kb-slot"><div class="kb-trophy">🏆<strong>${t.championName}</strong></div></div></div></div></div>`
    : '';
  return `<article class="card"><h3>${t.title}</h3><div class="kb-scroll"><div class="kb">${body}${champ}</div></div></article>`;
}
