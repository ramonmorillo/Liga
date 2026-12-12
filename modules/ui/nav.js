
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
  honours: 'honours',
  history: 'history',
  endSeason: 'endSeason',
  help: 'help',
  inbox: 'inbox',
  live: 'live',
};

export function renderNav(nav, activeView, onNavigate, unread = 0) {
  const items = [
    [views.dashboard, 'Dashboard'],
    [views.inbox, unread ? `Bandeja (${unread})` : 'Bandeja'],
    [views.calendar, 'Calendario'],
    [views.matchday, 'Jornada'],
    [views.standings1, 'Clasificación Primera'],
    [views.standings2, 'Clasificación Segunda'],
    [views.cupNational, 'Copa Nacional'],
    [views.international, 'Comp. Internacionales'],
    [views.honours, 'Palmarés'],
    [views.teams, 'Equipos'],
    [views.market, 'Mercado'],
    [views.history, 'Historia'],
    [views.endSeason, 'Fin de temporada'],
    [views.help, 'Ayuda'],
  ];

  nav.innerHTML = items.map(([key, label]) => `<button class="btn ${key === activeView ? 'primary' : ''}" data-view="${key}">${label}</button>`).join('');
  nav.querySelectorAll('[data-view]').forEach((btn) => btn.addEventListener('click', () => onNavigate(btn.dataset.view)));
}
