import { countryOf } from '../../data/countries.js';

export const views = {
  dashboard: 'dashboard',
  calendar: 'calendar',
  matchday: 'matchday',
  matchDetail: 'matchDetail',
  standings1: 'standings1',
  standings2: 'standings2',
  teams: 'teams',
  market: 'market',
  teamDetail: 'teamDetail',
  cupNational: 'cupNational',
  international: 'international',
  foreign: 'foreign',
  national: 'national',
  honours: 'honours',
  history: 'history',
  endSeason: 'endSeason',
  help: 'help',
  inbox: 'inbox',
  more: 'more',
  live: 'live',
};

// Menú principal: pocas secciones grandes. Cada una agrupa varias pantallas.
const SECTIONS = [
  { key: 'home', ico: '🏠', label: 'Inicio', go: views.dashboard, views: [views.dashboard] },
  { key: 'club', ico: '🛡️', label: 'Mi club', go: views.teamDetail, own: true, views: [views.teamDetail] },
  { key: 'matches', ico: '⚽', label: 'Partidos', go: views.matchday, views: [views.matchday, views.calendar, views.matchDetail, views.live] },
  { key: 'competitions', ico: '🏆', label: 'Competiciones', go: views.standings1, views: [views.standings1, views.standings2, views.cupNational, views.international, views.foreign, views.national, views.teams] },
  { key: 'market', ico: '💶', label: 'Mercado', go: views.market, views: [views.market] },
  { key: 'inbox', ico: '✉️', label: 'Bandeja', go: views.inbox, views: [views.inbox] },
  { key: 'more', ico: '☰', label: 'Más', go: views.more, views: [views.more, views.history, views.honours, views.endSeason, views.help] },
];

// Pestañas secundarias dentro de cada sección.
const SUBTABS = {
  matches: [[views.matchday, 'Jornada'], [views.calendar, 'Calendario']],
  competitions: [[views.standings1, 'Primera'], [views.standings2, 'Segunda'], [views.cupNational, 'Copa'], [views.international, 'Internacional'], [views.foreign, 'Ligas'], [views.national, 'Selecciones'], [views.teams, 'Todos los equipos']],
  more: [[views.more, 'Menú'], [views.history, 'Historia'], [views.honours, 'Palmarés'], [views.endSeason, 'Fin de temporada'], [views.help, 'Ayuda']],
};

export function sectionOf(app) {
  const own = app.state.selectedTeamId === app.state.userTeamId;
  if (app.view === views.teamDetail && !own) return 'competitions';
  return SECTIONS.find((s) => s.views.includes(app.view))?.key || 'home';
}

export function renderNav(nav, app, onNavigate, unread = 0) {
  const active = sectionOf(app);
  nav.innerHTML = SECTIONS.map((s) => `<button class="nav-item ${s.key === active ? 'active' : ''}" data-view="${s.go}" ${s.own ? 'data-own="1"' : ''}>
    <span class="ico">${s.ico}</span><span>${s.label}</span>${s.key === 'inbox' && unread ? `<span class="badge">${unread}</span>` : ''}</button>`).join('');
  nav.querySelectorAll('[data-view]').forEach((btn) => btn.addEventListener('click', () => onNavigate(btn.dataset.view, Boolean(btn.dataset.own))));
}

/** Pestañas secundarias (HTML) de la sección activa; cadena vacía si la sección no tiene. */
export function subTabs(app) {
  const key = sectionOf(app);
  const country = countryOf(app.state);
  const hasSecond = app.state.secondDivision.length > 0;
  const tabs = SUBTABS[key]?.filter(([view]) => hasSecond || view !== views.standings2)
    .map(([view, label]) => [view, view === views.standings1 ? country.firstShort : label]);
  if (!tabs) return '';
  return `<div class="subtabs">${tabs.map(([view, label]) => `<button class="subtab ${view === app.view ? 'active' : ''}" data-go="${view}">${label}</button>`).join('')}</div>`;
}
