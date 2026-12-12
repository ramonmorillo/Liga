import { unreadCount } from '../engine/inbox.js';
import { escapeHtml } from './viewHelpers.js';

export function inboxView(state) {
  const unread = unreadCount(state);
  const rows = state.inbox.map((m) => `<li class="inbox-item ${m.read ? '' : 'unread'}">
      <strong>${escapeHtml(m.title)}</strong> <span class="small">T${m.season} · fecha ${m.matchday} · ${escapeHtml(m.type)}</span>
      <div>${escapeHtml(m.text)}</div>
      ${m.action ? `<button class="btn" data-action="inbox-go" data-view="${escapeHtml(m.action.view)}">${escapeHtml(m.action.label)}</button>` : ''}
    </li>`).join('');
  return `<section class="card"><h2>Bandeja de entrada</h2>
    <p>${unread ? `${unread} sin leer` : 'Todo leído'} · se guardan los últimos 100 mensajes.</p>
    ${unread ? '<button class="btn" data-action="mark-read">Marcar todo como leído</button>' : ''}
    <ul class="inbox">${rows || '<li>Sin mensajes.</li>'}</ul></section>`;
}

export function boardCard(state) {
  const board = state.board;
  if (!board) return '';
  const row = (board.objective.division === 1 ? state.firstStandings : state.secondStandings).find((r) => r.teamId === state.userTeamId);
  const bar = `<div class="bar"><div class="bar-fill" style="width:${board.confidence}%"></div></div>`;
  return `<section class="card"><h2>Directiva</h2>
    <p>Objetivo: <strong>${escapeHtml(board.objective.label)}</strong> (puesto ${board.objective.target} o mejor)</p>
    <p>Puesto actual: <strong>${row ? row.position : '—'}</strong></p>
    <p>Confianza en ti: <strong>${board.confidence}/100</strong></p>${bar}</section>`;
}
