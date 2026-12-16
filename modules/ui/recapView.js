// Resumen animado de una fecha: marcador y jugadas del partido del usuario apareciendo una a una (goles, penaltis,
// tarjetas, lesiones), el veredicto con confeti si se gana, y los demás resultados. Todo es presentación: lee el
// archivo de partidos del estado y no cambia nada de la partida.
import { getTeamById } from '../core/state.js';
import { eventText } from '../engine/narration.js';
import { matchEventIcon, teamBadge } from './renderers.js';
import { crestFor } from './bracketView.js';
import { showDigest } from './digestView.js';
import { escapeHtml } from './viewHelpers.js';

const SHOWN = new Set(['goal', 'penalty', 'ownGoal', 'penaltyMiss', 'yellow', 'red', 'injury']);
const SCORING = new Set(['goal', 'penalty', 'ownGoal']);
const minuteOf = (event) => parseInt(event.minute, 10) || 0;
const scorer = (event) => (event.type === 'ownGoal' ? event.beneficiary : event.side);

/** Partidos de la fecha `dateIndex`: el del usuario (si juega) y el resto. */
export function recapData(state, dateIndex) {
  const records = Object.values(state.matchArchive || {}).filter((r) => r.dateIndex === dateIndex);
  const mine = records.find((r) => r.homeTeamId === state.userTeamId || r.awayTeamId === state.userTeamId) || null;
  // Solo los resultados de la división del usuario (Primera o Segunda); en copas, los del mismo torneo.
  const sameGroup = (r) => r.competition === (mine?.competition || r.competition) && (r.division || null) === (mine?.division || null);
  return { mine, others: records.filter((r) => r !== mine && sameGroup(r)) };
}

function verdict(state, r) {
  const userHome = r.homeTeamId === state.userTeamId;
  const diff = (userHome ? 1 : -1) * (r.homeGoals - r.awayGoals);
  if (diff > 0) return { cls: 'win', text: '¡VICTORIA!' };
  if (diff < 0) return { cls: 'loss', text: 'Derrota' };
  return { cls: 'draw', text: 'Empate' };
}

function otherRow(state, r) {
  const mark = (type) => r.events.filter((e) => e.type === type).length;
  const icons = [['goal', '⚽'], ['penalty', '🎯']].map(([t, g]) => (mark(t) ? `<span title="${t}">${g}${mark(t) > 1 ? mark(t) : ''}</span>` : '')).join('')
    + (mark('red') ? `<span>🟥${mark('red')}</span>` : '');
  const side = (id, name) => (getTeamById(state, id) ? teamBadge(getTeamById(state, id)) : `<span class="team-chip">${crestFor(state, id, name, 24)}<span>${escapeHtml(name)}</span></span>`);
  return `<li>${side(r.homeTeamId, r.homeName)}<strong>${r.homeGoals} - ${r.awayGoals}</strong>${side(r.awayTeamId, r.awayName)}<span class="recap-icons">${icons}</span></li>`;
}

export function showRecap(state, dateIndex) {
  const { mine, others } = recapData(state, dateIndex);
  if (!mine) { showDigest(state, dateIndex); return; }
  const home = getTeamById(state, mine.homeTeamId);
  const away = getTeamById(state, mine.awayTeamId);
  const events = (mine.events || []).filter((e) => SHOWN.has(e.type)).sort((a, b) => minuteOf(a) - minuteOf(b));
  const v = verdict(state, mine);
  const overlay = document.createElement('div');
  overlay.className = 'recap-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.innerHTML = `<div class="recap-card">
    <p class="small recap-kicker">${escapeHtml(mine.competitionLabel || 'Liga')} · Fecha ${dateIndex}</p>
    <div class="recap-score"><div>${teamBadge(home, 'home')}</div><strong id="recap-h">0</strong><span>-</span><strong id="recap-a">0</strong><div>${teamBadge(away, 'away')}</div></div>
    <ul class="recap-feed" id="recap-feed"></ul>
    <div class="recap-end" hidden>
      <div class="recap-verdict ${v.cls}">${v.text}</div>
      <p class="small">Jugador del partido: <strong>${escapeHtml(mine.mvp || '—')}</strong></p>
      ${others.length ? `<details open><summary>Otros resultados</summary><ul class="recap-others">${others.slice(0, 20).map((r) => otherRow(state, r)).join('')}</ul></details>` : ''}
    </div>
    <div class="recap-actions"><button class="btn" id="recap-skip">Saltar ⏭</button><button class="btn cta" id="recap-close" hidden>Continuar ▶</button></div>
    ${v.cls === 'win' ? `<div class="confetti" aria-hidden="true">${Array.from({ length: 24 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${(i % 8) * 0.12}s;background:hsl(${(i * 47) % 360} 85% 60%)"></i>`).join('')}</div>` : ''}
  </div>`;
  document.body.appendChild(overlay);
  const feed = overlay.querySelector('#recap-feed');
  const score = { home: 0, away: 0 };
  let index = 0;
  let timer = null;
  const finish = () => {
    clearTimeout(timer);
    while (index < events.length) add(events[index++]);
    overlay.querySelector('.recap-end').hidden = false;
    overlay.querySelector('#recap-skip').hidden = true;
    const close = overlay.querySelector('#recap-close');
    close.hidden = false;
    close.focus();
    overlay.classList.add('done');
  };
  function add(event) {
    if (SCORING.has(event.type)) {
      score[scorer(event)] += 1;
      const el = overlay.querySelector(scorer(event) === 'home' ? '#recap-h' : '#recap-a');
      el.textContent = score[scorer(event)];
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    }
    const li = document.createElement('li');
    li.className = `recap-ev ${event.side} t-${event.type}`;
    li.innerHTML = `<span class="m">${escapeHtml(event.minute)}'</span>${matchEventIcon(event.type)}<span>${escapeHtml(eventText(event))}</span>`;
    feed.appendChild(li);
    feed.scrollTop = feed.scrollHeight;
  }
  const next = () => {
    if (index >= events.length) { finish(); return; }
    const event = events[index++];
    add(event);
    timer = setTimeout(next, SCORING.has(event.type) || event.type === 'red' ? 1100 : 650);
  };
  const close = () => { clearTimeout(timer); overlay.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  overlay.querySelector('#recap-skip').addEventListener('click', finish);
  overlay.querySelector('#recap-close').addEventListener('click', close);
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) finish();
  else timer = setTimeout(next, 500);
}
