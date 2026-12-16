import { countryOf } from '../../data/countries.js';
import { cupNationalView, honoursView, internationalCompetitionsView } from './competitionViews.js';
import { liveView } from './liveView.js';
import { inboxView } from './inboxView.js';
import { helpView } from './helpView.js';
import { dashboardView } from './dashboardView.js';
import { matchdayView, matchDetailView } from './matchViews.js';
import { calendarView } from './calendarView.js';
import { subTabs, views } from './nav.js';
import { moreView } from './moreView.js';
import { standingsTable } from './renderers.js';
import { endSeasonView, historyView, leagueScorersBlock } from './seasonViews.js';
import { marketView } from './marketView.js';
import { nationalView } from './nationalView.js';
import { foreignLeaguesView } from './foreignView.js';
import { teamDetailView, teamsView } from './teamViews.js';

export function render(root, app) {
  const teamsById = () => Object.fromEntries([...app.state.firstDivision, ...app.state.secondDivision].map((team) => [team.id, team]));
  const viewMap = {
    [views.dashboard]: () => dashboardView(app.state),
    [views.calendar]: () => calendarView(app.state),
    [views.matchday]: () => matchdayView(app.state),
    [views.matchDetail]: () => matchDetailView(app.state),
    [views.standings1]: () => `<div class="grid"><section class="card"><h2>${countryOf(app.state).firstName}</h2>${standingsTable(app.state.firstStandings, teamsById())}</section>${leagueScorersBlock(app.state, 1)}</div>`,
    [views.standings2]: () => `<div class="grid"><section class="card"><h2>Segunda División</h2>${standingsTable(app.state.secondStandings, teamsById())}</section>${leagueScorersBlock(app.state, 2)}</div>`,
    [views.teams]: () => teamsView(app.state),
    [views.market]: () => marketView(app.state),
    [views.teamDetail]: () => teamDetailView(app.state),
    [views.cupNational]: () => cupNationalView(app.state),
    [views.international]: () => internationalCompetitionsView(app.state),
    [views.national]: () => nationalView(app.state),
    [views.foreign]: () => foreignLeaguesView(app.state),
    [views.honours]: () => honoursView(app.state),
    [views.history]: () => historyView(app.state),
    [views.endSeason]: () => endSeasonView(app.state),
    [views.help]: () => helpView(app.state),
    [views.more]: () => moreView(app.state),
    [views.inbox]: () => inboxView(app.state),
    [views.live]: () => liveView(app),
  };

  root.innerHTML = subTabs(app) + (viewMap[app.view] || viewMap.dashboard)();
}
