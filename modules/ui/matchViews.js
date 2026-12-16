import { countryOf } from '../../data/countries.js';
import { summaryCard } from './dashboardView.js';
import { getTeamById } from '../core/state.js';
import { matchCard, matchEventIcon, teamBadge } from './renderers.js';
import { tag } from './viewHelpers.js';
import { digestRow } from './digestView.js';

export function matchdayView(state) {
  const day = Math.min(state.currentMatchday, state.maxMatchday);
  const dayEvents = (state.seasonCalendar || []).filter((event) => event.dateIndex === day);
  const activeEvent = dayEvents[0];
  const leagueDay = activeEvent?.type === 'league' ? activeEvent.matchday : null;
  const round1 = leagueDay ? state.firstSchedule.find((entry) => entry.matchday === leagueDay) : null;
  const round2 = leagueDay ? state.secondSchedule.find((entry) => entry.matchday === leagueDay) : null;
  const byId = Object.fromEntries([...state.firstDivision, ...state.secondDivision].map((team) => [team.id, team]));

  // Copas y competiciones europeas de la última fecha jugada (también las que no juega tu club).
  const lastDay = state.currentMatchday - 1;
  const cupRecords = Object.values(state.matchArchive || {}).filter((r) => r.dateIndex === lastDay && r.competition !== 'league');
  const cupCard = cupRecords.length
    ? `<section class="card"><h2>Copas y Europa · fecha ${lastDay}</h2>${[...new Set(cupRecords.map((r) => `${r.competitionLabel || r.competition} · ${r.round || ''}`))].map((title) => `<h3 class="dg-title">${title}</h3><ul class="dg-list">${cupRecords.filter((r) => `${r.competitionLabel || r.competition} · ${r.round || ''}` === title).map((r) => digestRow(state, r)).join('')}</ul>`).join('')}</section>`
    : '';
  return `<div class="grid">
    ${summaryCard(state.matchdaySummaries.at(-1))}
    ${cupCard}
    <section class="card"><h2>Fecha ${day}</h2><p>${dayEvents.map((event) => tag(event.label || event.type)).join(' ') || 'Sin eventos'}</p></section>
    <section class="card"><h2>${countryOf(state).firstName} ${leagueDay ? `· Jornada ${leagueDay}` : ''}</h2>${(round1?.matches || []).map((match) => {
      const result = state.results.d1[leagueDay]?.[`${match.home}-${match.away}`];
      return matchCard(byId[match.home], byId[match.away], result, result?.matchId || '');
    }).join('') || '<p class="small">No hay jornada de liga en esta fecha.</p>'}</section>
    ${state.secondDivision.length ? `<section class="card"><h2>Segunda División ${leagueDay ? `· Jornada ${leagueDay}` : ''}</h2>${(round2?.matches || []).map((match) => {
      const result = state.results.d2[leagueDay]?.[`${match.home}-${match.away}`];
      return matchCard(byId[match.home], byId[match.away], result, result?.matchId || '');
    }).join('') || '<p class="small">No hay jornada de liga en esta fecha.</p>'}</section>` : ''}
  </div>`;
}

// Equipo de un partido archivado: por id si existe; si no, por nombre (el escudo se identifica por nombre).
function sideName(state, match, side) {
  const team = getTeamById(state, match[`${side}TeamId`]) || { name: match[`${side}Name`] };
  return teamBadge(team, side);
}

export function matchDetailView(state) {
  const match = state.matchArchive?.[state.selectedMatchId];
  if (!match) return '<section class="card"><p>Selecciona un partido desde la jornada o calendario.</p></section>';
  const eventLabel = (event) => {
    const kind = event.type === 'penalty' ? 'Penalti'
      : event.type === 'ownGoal' ? 'Autogol'
        : event.type === 'yellow' ? 'Amarilla'
          : event.type === 'red' ? 'Roja'
            : event.type === 'injury' ? 'Lesión'
              : 'Gol';
    return `<li><span>${event.minute}'</span> ${matchEventIcon(event.type)} ${event.playerName} · ${kind}${event.assistName ? ` (asist. ${event.assistName})` : ''}</li>`;
  };

  return `<section class="card match-detail">
    <h2 class="match-title">${sideName(state, match, 'home')} <span class="vs">vs</span> ${sideName(state, match, 'away')}</h2>
    <p class="small">${match.competitionLabel}${match.round ? ` · ${match.round}` : ''} · Semana ${match.week}</p>
    <div class="hero-score">${match.homeGoals} - ${match.awayGoals}</div>
    <p class="small">Jugador del partido: <strong>${match.mvp}</strong> · Asistencia ${match.attendance?.attendance?.toLocaleString('es-ES') || '—'} (${match.attendance?.occupancy || '—'}%)${match.attendance?.gate ? ` · Taquilla <strong>€${match.attendance.gate.toLocaleString('es-ES')}</strong>${match.attendance.importance > 1 ? ` (importancia ×${match.attendance.importance})` : ''}` : ''}</p>
    <div class="grid two">
      <div><h4>${match.homeName}</h4><ul class="timeline">${match.events.filter((e) => e.side === 'home').map(eventLabel).join('') || '<li>Sin incidencias</li>'}</ul></div>
      <div><h4>${match.awayName}</h4><ul class="timeline">${match.events.filter((e) => e.side === 'away').map(eventLabel).join('') || '<li>Sin incidencias</li>'}</ul></div>
    </div>
    <div class="grid two">
      <div>
        <h4>Estadísticas</h4>
        <ul>
          <li>Posesión: ${match.stats.possession[0]}% - ${match.stats.possession[1]}%</li>
          <li>Tiros: ${match.stats.shots[0]} - ${match.stats.shots[1]}</li>
          <li>Tiros a puerta: ${match.stats.shotsOnTarget[0]} - ${match.stats.shotsOnTarget[1]}</li>
        </ul>
        <p class="small">${match.summaryText || ''}</p>
      </div>
    </div>
  </section>`;
}
