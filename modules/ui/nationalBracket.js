// Cuadro eliminatorio de selecciones (misma estética que el de las competiciones europeas: columnas con líneas que se unen).
import { nationByCode } from '../../data/nations.js';
import { flag } from './nationalFlag.js';

const SIZES = { euro: [8, 4, 2, 1], worldcup: [16, 8, 4, 2, 1] };
const TITLES = { 16: 'Dieciseisavos', 8: 'Octavos', 4: 'Cuartos', 2: 'Semifinales', 1: 'Final' };
const nameOf = (code) => nationByCode(code)?.name || code;

const winnerSide = (m) => (m.hg === undefined ? null : m.pens ? (m.pens[0] > m.pens[1] ? 'home' : 'away') : m.hg > m.ag ? 'home' : 'away');

function row(it, m, side) {
  const code = m[side];
  if (!code) return '<div class="kb-row"><span class="kb-name tbd">Por determinar</span><span class="kb-nums"></span></div>';
  const win = winnerSide(m);
  const goals = side === 'home' ? m.hg : m.ag;
  const pen = m.pens ? m.pens[side === 'home' ? 0 : 1] : null;
  const cls = `${win === side ? 'win' : ''} ${win && win !== side ? 'lose' : ''} ${it.managed?.code === code ? 'me' : ''}`;
  return `<div class="kb-row ${cls}">${flag(code, 20)}<span class="kb-name">${nameOf(code)}</span>
    <span class="kb-nums"><b>${goals ?? ''}</b>${pen !== null ? `<b class="agg">(${pen})</b>` : m.extra && goals !== undefined ? '<small>pr.</small>' : ''}</span></div>`;
}

const matchHtml = (it, m) => `<div class="kb-match ${m.hg !== undefined ? 'played' : ''}">${row(it, m, 'home')}${row(it, m, 'away')}</div>`;

export function nationalBracket(it) {
  const sizes = SIZES[it.kind];
  const real = it.rounds.filter((r) => r.name !== 'Tercer puesto');
  const cols = sizes.map((n, i) => ({ title: TITLES[n], nodes: real[i]?.matches || Array.from({ length: n }, () => ({})) }));
  const body = cols.map((col, ci) => {
    const last = ci === cols.length - 1;
    const groups = [];
    for (let i = 0; i < col.nodes.length; i += last ? 1 : 2) groups.push(col.nodes.slice(i, i + (last ? 1 : 2)));
    return `<div class="kb-col"><h4>${col.title}</h4><div class="kb-groups">${groups.map((g) => `<div class="kb-group ${last ? 'last' : g.length === 2 ? 'pair' : ''}">${g.map((n) => `<div class="kb-slot">${matchHtml(it, n)}</div>`).join('')}</div>`).join('')}</div></div>`;
  }).join('');
  const champ = it.champion ? `<div class="kb-col kb-champ"><h4>Campeón</h4><div class="kb-groups"><div class="kb-group last"><div class="kb-slot"><div class="kb-trophy">🏆${flag(it.champion, 34)}<strong>${nameOf(it.champion)}</strong></div></div></div></div></div>` : '';
  const bronze = it.rounds.find((r) => r.name === 'Tercer puesto');
  return `<article class="card"><h3>Cuadro eliminatorio</h3><div class="kb-scroll"><div class="kb">${body}${champ}</div></div>
    ${bronze ? `<div class="nt-bronze"><h4>Tercer puesto</h4>${matchHtml(it, bronze.matches[0])}</div>` : ''}</article>`;
}
