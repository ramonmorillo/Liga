import { nationByCode } from '../../data/nations.js';
import { flag } from './nationalFlag.js';
import { nationalBracket } from './nationalBracket.js';
import { tournamentAfterSeason } from '../engine/nationalTournament.js';
import { canManageNation } from '../engine/nationalManage.js';
import { escapeHtml } from './viewHelpers.js';

const nameOf = (code) => nationByCode(code)?.name || code;
const team = (code, strong = false) => `<span class="nt-team ${strong ? 'win' : ''}">${flag(code)}<span>${escapeHtml(nameOf(code))}</span></span>`;

function groupCard(it, g) {
  const rows = g.table.map((r, i) => {
    const q = it.stage === 'groups' && r.p < 3 ? '' : i < 2 ? 'q' : (it.kind === 'worldcup' && i === 2 ? 'q3' : '');
    return `<tr class="${q}"><td>${i + 1}</td><td>${team(r.code)}</td><td>${r.p}</td><td>${r.gf - r.ga > 0 ? '+' : ''}${r.gf - r.ga}</td><td><b>${r.pts}</b></td></tr>`;
  }).join('');
  const played = g.matches.map((m) => `<li>${team(m.home, m.hg > m.ag)} <b>${m.hg}-${m.ag}</b> ${team(m.away, m.ag > m.hg)}</li>`).join('');
  return `<article class="card nt-group"><h4>Grupo ${g.name}</h4>
    <table><thead><tr><th>#</th><th>Selección</th><th>PJ</th><th>DG</th><th>Pts</th></tr></thead><tbody>${rows}</tbody></table>
    ${played ? `<ul class="nt-matches">${played}</ul>` : ''}</article>`;
}

function tournamentBody(it) {
  return `${it.champion ? `<section class="card nt-champion">🏆 <strong>Campeón: ${team(it.champion)}</strong>${it.runnerUp ? ` · Subcampeón: ${team(it.runnerUp)}` : ''}${it.third ? ` · Tercero: ${team(it.third)}` : ''}</section>` : ''}
    ${it.rounds.length ? nationalBracket(it) : ''}
    <h3>Fase de grupos</h3><div class="nt-grid">${it.groups.map((g) => groupCard(it, g)).join('')}</div>`;
}

/** Hero del Inicio mientras dura un torneo de selecciones. */
export function nationalHero(state) {
  const it = state.national.interlude;
  const next = it.stage === 'groups' ? `Jornada ${it.day + 1} de grupos` : (it.rounds.find((r) => !r.played)?.name || '—');
  return `<section class="hero"><div class="hero-top"><span class="pill">Entre temporadas ${state.season - 1} y ${state.season}</span></div>
    <h2 class="hero-title">${it.kind === 'euro' ? '🇪🇺' : '🌍'} ${it.title} ${it.year}</h2>
    <p>Siguiente: <strong>${next}</strong>. Los clubes descansan: la liga empieza cuando acabe el torneo.</p>
    ${it.managed ? `<p>🎽 Diriges a <strong>${escapeHtml(nameOf(it.managed.code))}</strong>.</p>` : ''}
    <div class="hero-actions">${canManageNation(state) ? '<button class="btn big" data-action="nat-pick">🎽 Dirigir una selección</button>' : ''}<button class="btn cta big" data-action="simulate">▶ Jugar día del torneo</button>
    <button class="btn big" data-action="simulate-many">⏩ Continuar</button></div></section>`;
}

function picker(state) {
  const it = state.national.interlude;
  const list = Object.keys(it.ratings).map((code) => ({ code, rating: it.ratings[code] })).sort((a, b) => b.rating - a.rating);
  const level = (i) => (i < list.length * 0.25 ? '★☆☆ Favorita' : i < list.length * 0.65 ? '★★☆ Media' : '★★★ Reto');
  return `<section class="card nt-pick"><h3>🎽 ¿Quieres dirigir una selección?</h3>
    <p class="muted">Empieza la ${it.title}: puedes ser el seleccionador de una de las ${list.length}. Tendrás su plantilla (inventada), tu once y tus tácticas; tu club descansa hasta que acabe el torneo.</p>
    <div class="nt-pick-grid">${list.map((x, i) => `<button class="btn nt-pick-btn" data-action="nat-manage" data-code="${x.code}">${flag(x.code, 30)}<span><strong>${escapeHtml(nameOf(x.code))}</strong><small>${level(i)}</small></span></button>`).join('')}</div>
    <p><button class="btn" data-action="nat-decline">No, seguiré con mi club</button></p></section>`;
}

function managedCard(state) {
  const it = state.national?.interlude;
  if (!it?.managed) return '';
  return `<section class="card nt-champion">🎽 Diriges a <strong>${team(it.managed.code)}</strong>. Ajusta tu once y tus tácticas en «Mi club» antes de cada partido.</section>`;
}

function honoursTab(state, kind) {
  const title = kind === 'euro' ? 'Eurocopa' : 'Copa del Mundo';
  const eds = (state.national?.history || []).filter((h) => h.kind === kind);
  if (!eds.length) return `<section class="card"><h3>Palmarés de la ${title}</h3><p class="muted">Todavía no se ha jugado ninguna edición en esta partida. Solo cuentan las ediciones jugadas aquí (no hay datos reales anteriores).</p></section>`;
  const count = {};
  eds.forEach((h) => {
    [['champion', 'gold'], ['runnerUp', 'silver'], ['third', 'bronze']].forEach(([key, medal]) => {
      if (!h[key]) return;
      count[h[key]] = count[h[key]] || { gold: 0, silver: 0, bronze: 0 };
      count[h[key]][medal] += 1;
    });
  });
  const rank = Object.entries(count).sort(([, a], [, b]) => b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze);
  const medals = rank.map(([code, m], i) => `<tr><td>${i + 1}</td><td>${team(code)}</td><td><b>${m.gold}</b></td><td>${m.silver}</td><td>${m.bronze}</td></tr>`).join('');
  const rows = [...eds].reverse().map((h) => `<tr><td>${h.year}</td><td>${team(h.champion)}</td><td>${team(h.runnerUp)}</td><td>${h.third ? team(h.third) : '—'}</td><td>${h.finalScore}</td><td>${h.managed ? `🎽 ${escapeHtml(nameOf(h.managed.code))}: ${escapeHtml(h.managed.result)}` : ''}</td></tr>`).join('');
  return `<div class="grid"><section class="card"><h3>Palmarés de la ${title}</h3><div class="table-wrap"><table><thead><tr><th>Año</th><th>Campeón</th><th>Subcampeón</th><th>Tercero</th><th>Final</th><th>Tu selección</th></tr></thead><tbody>${rows}</tbody></table></div></section>
    <section class="card"><h3>Medallero</h3><div class="table-wrap"><table class="compact"><thead><tr><th>#</th><th>Selección</th><th>🥇</th><th>🥈</th><th>🥉</th></tr></thead><tbody>${medals}</tbody></table></div></section></div>`;
}

export function nationalView(state) {
  const nat = state.national || {};
  const tab = ['euro', 'worldcup'].includes(state.ui.nationalTab) ? state.ui.nationalTab : 'now';
  const tabs = `<div class="subtabs">${[['now', 'Torneo'], ['euro', '🏆 Palmarés Eurocopa'], ['worldcup', '🏆 Palmarés Mundial']].map(([k, label]) => `<button class="subtab ${k === tab ? 'active' : ''}" data-action="nat-tab" data-tab="${k}">${label}</button>`).join('')}</div>`;
  if (tab !== 'now') return `<div class="nt-wrap">${tabs}${honoursTab(state, tab)}</div>`;
  const it = nat.interlude || nat.last;
  const closing = state.season % 2 === 0 ? state.season : state.season + 1;
  const nextKind = tournamentAfterSeason(closing) === 'euro' ? 'la Eurocopa' : 'el Mundial';
  const upcoming = nat.interlude ? '' : `<section class="card"><p class="muted">Próximo torneo: ${nextKind} al acabar la temporada ${closing}.</p></section>`;
  return `<div class="nt-wrap">${tabs}${canManageNation(state) ? picker(state) : managedCard(state)}${it ? `<h2>${it.title} ${it.year}${nat.interlude ? ' · en juego' : ' · última edición'}</h2>${tournamentBody(it)}` : '<section class="card"><h2>Selecciones</h2><p class="muted">Eurocopa al acabar la temporada 2, Mundial al acabar la 4, y así cada cuatro temporadas.</p></section>'}
    ${upcoming}</div>`;
}
