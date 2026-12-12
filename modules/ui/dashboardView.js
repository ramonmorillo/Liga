import { getTeamById } from '../core/state.js';
import { isTransferWindowOpen } from '../engine/transfers.js';
import { findLiveFixture } from '../engine/liveMatch.js';
import { boardCard } from './inboxView.js';

export function dashboardView(state) {
  const userTeam = getTeamById(state, state.userTeamId);
  const latest = state.matchdaySummaries.at(-1);
  return `<div class="grid two">
    <section class="card">
      <h2>Dashboard</h2>
      <p>Temporada ${state.season} · Año ${state.year}</p>
      <p>Equipo controlado: <strong>${userTeam?.name || '—'}</strong></p>
      <p>Mercado: <strong>${isTransferWindowOpen(state) ? state.transferWindow : 'cerrado'}</strong></p>
      <p>Afición: <strong>${userTeam?.fanMood || 'expectante'}</strong> · Entrenador: <strong>${userTeam?.coach?.name || '—'}</strong> (${userTeam?.coach?.status || 'estable'})</p>
      <button class="btn primary" data-action="simulate">Simular fecha</button>
      <button class="btn" data-action="simulate-many" title="Simula hasta 5 fechas; se detiene si llega un mensaje nuevo">Continuar (hasta 5 fechas o aviso)</button>
      ${findLiveFixture(state) ? '<button class="btn" data-action="live-start">Jugar mi partido en directo</button>' : ''}
      <button class="btn" data-action="auto-lineups">Restaurar alineaciones óptimas</button>
    </section>
    ${boardCard(state)}
    <section class="card">
      <h2>Última semana simulada</h2>
      <p class="small">${latest ? `Semana ${latest.matchday} · Partido destacado: ${latest.bigMatch}` : 'Aún sin semanas simuladas.'}</p>
      <ul>${(latest?.matches || []).slice(0, 4).map((m) => `<li>${m.homeName} ${m.score} ${m.awayName}</li>`).join('') || '<li>Simula para generar resumen.</li>'}</ul>
    </section>
  </div>`;
}

export function summaryCard(summary) {
  if (!summary) return '<section class="card"><p class="small">Sin resumen de semana todavía.</p></section>';
  return `<section class="card">
    <h3>Resumen semana ${summary.matchday}</h3>
    <p><strong>Partido más importante:</strong> ${summary.bigMatch}</p>
    <p><strong>Jugador destacado:</strong> ${summary.standoutPlayer}</p>
  </section>`;
}
