import { getTeamById } from '../core/state.js';
import { summaryCard } from './dashboardView.js';
import { matchCard, matchEventIcon } from './renderers.js';
import { tag } from './viewHelpers.js';

export function matchdayView(state) {
  const day = Math.min(state.currentMatchday, state.maxMatchday);
  const dayEvents = (state.seasonCalendar || []).filter((event) => event.dateIndex === day);
  const activeEvent = dayEvents[0];
  const leagueDay = activeEvent?.type === 'league' ? activeEvent.matchday : null;
  const round1 = leagueDay ? state.firstSchedule.find((entry) => entry.matchday === leagueDay) : null;
  const round2 = leagueDay ? state.secondSchedule.find((entry) => entry.matchday === leagueDay) : null;
  const byId = Object.fromEntries([...state.firstDivision, ...state.secondDivision].map((team) => [team.id, team]));

  return `<div class="grid">
    ${summaryCard(state.matchdaySummaries.at(-1))}
    <section class="card"><h2>Fecha ${day}</h2><p>${dayEvents.map((event) => tag(event.label || event.type)).join(' ') || 'Sin eventos'}</p></section>
    <section class="card"><h2>Primera División ${leagueDay ? `· Jornada ${leagueDay}` : ''}</h2>${(round1?.matches || []).map((match) => {
      const result = state.results.d1[leagueDay]?.[`${match.home}-${match.away}`];
      return matchCard(byId[match.home], byId[match.away], result, result?.matchId || '');
    }).join('') || '<p class="small">No hay jornada de liga en esta fecha.</p>'}</section>
    <section class="card"><h2>Segunda División ${leagueDay ? `· Jornada ${leagueDay}` : ''}</h2>${(round2?.matches || []).map((match) => {
      const result = state.results.d2[leagueDay]?.[`${match.home}-${match.away}`];
      return matchCard(byId[match.home], byId[match.away], result, result?.matchId || '');
    }).join('') || '<p class="small">No hay jornada de liga en esta fecha.</p>'}</section>
  </div>`;
}

export function matchDetailView(state) {
  const match = state.matchArchive?.[state.selectedMatchId];
  if (!match) return '<section class="card"><p>Selecciona un partido desde la jornada o calendario.</p></section>';
  if (match.compact) {
    const name = (id) => getTeamById(state, id)?.name || id;
    return `<section class="card match-detail"><h2>${name(match.homeTeamId)} <span class="vs">vs</span> ${name(match.awayTeamId)}</h2><div class="hero-score">${match.homeGoals} - ${match.awayGoals}</div><p class="small">Temporada ${match.season}${match.round ? ` · ${match.round}` : ''}. El detalle de partidos antiguos no se conserva.</p></section>`;
  }

  const eventLabel = (event) => {
    const kind = event.type === 'penalty' ? 'Penalti'
      : event.type === 'ownGoal' ? 'Autogol'
        : event.type === 'yellow' ? 'Amarilla'
          : event.type === 'red' ? 'Roja'
            : event.type === 'injury' ? 'Lesión'
              : 'Gol';
    return `<li><span>${event.minute}'</span> ${matchEventIcon(event.type)} ${event.playerName} · ${kind}</li>`;
  };

  return `<section class="card match-detail">
    <h2>${match.homeName} <span class="vs">vs</span> ${match.awayName}</h2>
    <p class="small">${match.competitionLabel}${match.round ? ` · ${match.round}` : ''} · Semana ${match.week}</p>
    <div class="hero-score">${match.homeGoals} - ${match.awayGoals}</div>
    <p class="small">Jugador del partido: <strong>${match.mvp}</strong> · Asistencia ${match.attendance?.attendance?.toLocaleString('es-ES') || '—'} (${match.attendance?.occupancy || '—'}%)</p>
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

export function calendarView(state) {
  const selectedDate = state.selectedCalendarWeek || 1;
  const grouped = (state.seasonCalendar || []).reduce((acc, event) => {
    acc[event.dateIndex] = acc[event.dateIndex] || [];
    acc[event.dateIndex].push(event);
    return acc;
  }, {});
  const selectedEvents = grouped[selectedDate] || [];

  return `<div class="grid two">
    <section class="card">
      <h2>Calendario maestro de temporada</h2>
      <div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Competiciones</th><th>Estado</th><th></th></tr></thead><tbody>
      ${Object.keys(grouped).map(Number).sort((a, b) => a - b).map((dateKey) => {
        const events = grouped[dateKey];
        const isDone = events.every((event) => ['played', 'completed', 'idle'].includes(event.status));
        return `<tr>
          <td>${dateKey}</td>
          <td>${events.map((event) => tag(`${event.label} · ${event.round}${event.leg > 1 ? ` (V${event.leg})` : ''}`)).join(' ')}</td>
          <td>${isDone ? 'Completada' : 'Pendiente'}</td>
          <td><button class="btn" data-action="calendar-week" data-week="${dateKey}">Ver</button></td>
        </tr>`;
      }).join('')}
      </tbody></table></div>
    </section>
    <section class="card">
      <h3>Fecha ${selectedDate}</h3>
      <p>${selectedEvents.map((event) => tag(`${event.type}: ${event.competitionId}`)).join(' ') || ''}</p>
      <ul>${selectedEvents.flatMap((event) => event.matches || []).map((id) => {
        const match = state.matchArchive[id];
        if (!match) return '';
        const pens = match.penalties ? ` (p. ${match.penalties.home}-${match.penalties.away})` : '';
        return `<li>${match.competitionLabel}${match.round ? ` (${match.round})` : ''}${match.leg ? ` · V${match.leg}` : ''}: ${match.homeName} ${match.score}${pens} ${match.awayName} <button class="btn" data-action="open-match" data-match="${id}">Detalle</button></li>`;
      }).join('') || '<li>Fecha todavía no simulada.</li>'}</ul>
    </section>
  </div>`;
}
