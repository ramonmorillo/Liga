
export const views = {
  dashboard: 'dashboard',
  calendar: 'calendar',
  matchday: 'matchday',
  matchDetail: 'matchDetail',
  standings1: 'standings1',
  standings2: 'standings2',
  teams: 'teams',
  teamDetail: 'teamDetail',
  cupNational: 'cupNational',
  international: 'international',
  honours: 'honours',
  history: 'history',
  endSeason: 'endSeason',
  help: 'help',
};

export function renderNav(nav, activeView, onNavigate) {
  const items = [
    [views.dashboard, 'Dashboard'],
    [views.calendar, 'Calendario'],
    [views.matchday, 'Jornada'],
    [views.standings1, 'Clasificación Primera'],
    [views.standings2, 'Clasificación Segunda'],
    [views.cupNational, 'Copa Nacional'],
    [views.international, 'Comp. Internacionales'],
    [views.honours, 'Palmarés'],
    [views.teams, 'Equipos'],
    [views.history, 'Historia'],
    [views.endSeason, 'Fin de temporada'],
    [views.help, 'Ayuda'],
  ];

  nav.innerHTML = items.map(([key, label]) => `<button class="btn ${key === activeView ? 'primary' : ''}" data-view="${key}">${label}</button>`).join('');
  nav.querySelectorAll('[data-view]').forEach((btn) => btn.addEventListener('click', () => onNavigate(btn.dataset.view)));
}
