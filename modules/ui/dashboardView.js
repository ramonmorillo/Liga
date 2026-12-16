import { getTeamById } from '../core/state.js';
import { findLiveFixture } from '../engine/liveMatch.js';
import { ensureTraining, LOW_ENERGY } from '../engine/training.js';
import { boardCard } from './inboxView.js';
import { miniTable, nextUserFixture, otherCompetitionNow, recentResults } from './dashboardData.js';
import { crestSvg, money } from './renderers.js';
import { nationalHero } from './nationalView.js';
import { escapeHtml } from './viewHelpers.js';

const LETTER = { W: ['G', 'good'], D: ['E', 'warn'], L: ['P', 'bad'] };
const formPills = (list) => list.map((r) => `<span class="form-pill ${LETTER[r.letter][1]}" title="${r.gf}-${r.ga}">${LETTER[r.letter][0]}</span>`).join('') || '<span class="small">Sin partidos</span>';

function heroCard(state, user) {
  if (state.national?.interlude) return nationalHero(state);
  const fixture = nextUserFixture(state);
  const other = otherCompetitionNow(state);
  const live = findLiveFixture(state);
  const head = `<div class="hero-top"><span class="pill">Temporada ${state.season} · Fecha ${state.currentMatchday}/${state.maxMatchday}</span>${other ? `<span class="pill accent">Esta fecha: ${escapeHtml(other)}</span>` : ''}</div>`;
  const actions = `<div class="hero-actions">
      <button class="btn cta big" data-action="simulate">▶ Jugar fecha</button>
      ${live ? '<button class="btn big" data-action="live-start">🎮 Mi partido en directo</button>' : ''}
      <button class="btn big" data-action="simulate-many" title="Simula hasta 5 fechas; se detiene si llega un mensaje nuevo">⏩ Continuar</button>
    </div>`;
  if (!fixture) {
    return `<section class="hero">${head}<h2 class="hero-title">Sin más partidos de liga esta temporada</h2><p>Pulsa «Jugar fecha» para terminar el calendario.</p>${actions}</section>`;
  }
  const home = getTeamById(state, fixture.home);
  const away = getTeamById(state, fixture.away);
  const rival = home.id === user.id ? away : home;
  const rows = user.division === 1 ? state.firstStandings : state.secondStandings;
  const rivalRow = rows.find((r) => r.teamId === rival.id);
  const side = (team, role) => `<div class="hero-side ${team.id === user.id ? 'me' : ''}">${crestSvg(team, 84)}<strong>${escapeHtml(team.name)}</strong><small class="side-tag ${role}">${role === 'home' ? 'Local' : 'Visitante'}</small></div>`;
  return `<section class="hero">${head}
    <p class="hero-greet">Mánager ${escapeHtml(state.manager?.name || '')} · ${escapeHtml(user.name)}</p>
    <p class="hero-label">${fixture.now ? 'Tu próximo partido' : `Tu próximo partido de liga (jornada ${fixture.matchday})`}</p>
    <div class="hero-vs">${side(home, 'home')}<span class="hero-vs-mark">VS</span>${side(away, 'away')}</div>
    <p class="hero-sub">🏟️ ${escapeHtml(home.stadium?.name || home.name)} · Rival: ${rivalRow ? `${rivalRow.position}º con ${rivalRow.points} pts` : '—'}</p>
    ${actions}</section>`;
}

function squadCard(user) {
  ensureTraining(user);
  const injured = user.squad.filter((p) => p.playerStatus?.injuryGamesRemaining > 0);
  const tired = user.squad.filter((p) => p.energy < LOW_ENERGY && !injured.includes(p));
  const item = (ico, text, level) => `<li class="alert-row ${level}"><span>${ico}</span>${text}</li>`;
  const rows = [
    injured.length ? item('🩹', `${injured.length} lesionado${injured.length > 1 ? 's' : ''}: ${injured.slice(0, 3).map((p) => escapeHtml(p.surname)).join(', ')}${injured.length > 3 ? '…' : ''}`, 'bad') : '',
    tired.length ? item('🥵', `${tired.length} jugador${tired.length > 1 ? 'es' : ''} muy cansado${tired.length > 1 ? 's' : ''} (condición < ${LOW_ENERGY})`, 'warn') : '',
    !injured.length && !tired.length ? item('✅', 'Plantilla en buen estado', 'good') : '',
  ].join('');
  return `<section class="card"><h2>Plantilla</h2><ul class="alert-list">${rows}</ul>
    <p class="small">Entrenamiento: <strong>${user.training?.focus || '—'}</strong> · intensidad <strong>${user.training?.intensity || '—'}</strong> · Caja ${money(user.budget)}</p>
    <div class="hero-actions"><button class="btn" data-go="teamDetail" data-own="1">Ver plantilla</button><button class="btn" data-action="auto-lineups">Alineación óptima</button></div></section>`;
}

function tableCard(state, user) {
  const teams = Object.fromEntries([...state.firstDivision, ...state.secondDivision].map((t) => [t.id, t]));
  const rows = miniTable(state).map((r) => `<tr class="${r.teamId === user.id ? 'me' : ''}"><td>${r.position}</td><td><span class="team-chip">${crestSvg(teams[r.teamId], 22)}<span>${escapeHtml(teams[r.teamId].name)}</span></span></td><td>${r.played ?? r.wins + r.draws + r.losses}</td><td>${r.gd > 0 ? '+' : ''}${r.gd}</td><td><strong>${r.points}</strong></td></tr>`).join('');
  return `<section class="card"><h2>Clasificación</h2><div class="table-wrap"><table class="compact"><thead><tr><th>#</th><th>Equipo</th><th>PJ</th><th>DG</th><th>Pts</th></tr></thead><tbody>${rows}</tbody></table></div>
    <button class="btn" data-go="${user.division === 1 ? 'standings1' : 'standings2'}">Ver completa</button></section>`;
}

function resultsCard(state) {
  const results = recentResults(state, 5);
  const teams = Object.fromEntries([...state.firstDivision, ...state.secondDivision].map((t) => [t.id, t]));
  const list = results.map((r) => `<li>${r.home ? 'vs' : '@'} ${escapeHtml(teams[r.opponentId]?.name || '—')} <strong>${r.gf}-${r.ga}</strong></li>`).join('');
  const latest = state.matchdaySummaries.at(-1);
  return `<section class="card"><h2>Forma</h2><div class="form-row-pills">${formPills(results)}</div>
    <ul class="result-list">${list || '<li class="small">Aún no has jugado.</li>'}</ul>
    ${latest ? `<p class="small">Partido destacado de la última semana: ${escapeHtml(latest.bigMatch)}</p>` : ''}</section>`;
}

function inboxCard(state) {
  const unread = state.inbox.filter((m) => !m.read).slice(0, 3);
  return `<section class="card"><h2>Novedades</h2>
    <ul class="news-list">${unread.map((m) => `<li><strong>${escapeHtml(m.title)}</strong><div class="small">${escapeHtml(m.text)}</div></li>`).join('') || '<li class="small">Nada nuevo. ¡A jugar!</li>'}</ul>
    <button class="btn" data-go="inbox">Abrir bandeja</button></section>`;
}

export function dashboardView(state) {
  const user = getTeamById(state, state.userTeamId);
  // Con una selección al mando solo tiene sentido la plantilla y la bandeja (la liga y la directiva son del club).
  const national = Boolean(user?.isNational);
  return `<div class="dash">${heroCard(state, user)}
    <div class="dash-grid">${national ? '' : `${tableCard(state, user)}${boardCard(state)}${resultsCard(state)}`}${squadCard(user)}${inboxCard(state)}</div></div>`;
}

export function summaryCard(summary) {
  if (!summary) return '<section class="card"><p class="small">Sin resumen de semana todavía.</p></section>';
  return `<section class="card">
    <h3>Resumen semana ${summary.matchday}</h3>
    <p><strong>Partido más importante:</strong> ${summary.bigMatch}</p>
    <p><strong>Jugador destacado:</strong> ${summary.standoutPlayer}</p>
  </section>`;
}
