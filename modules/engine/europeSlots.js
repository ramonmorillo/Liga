import { getTeamById } from '../core/state.js';

export function computeEuropeSlots(state, cupChampionId) {
  const taken = new Set();
  const fromLeague = (pos) => {
    const row = state.firstStandings[pos - 1];
    return row ? getTeamById(state, row.teamId) : null;
  };

  const champion = fromLeague(1);
  if (champion) taken.add(champion.id);

  let cupTeam = cupChampionId ? getTeamById(state, cupChampionId) : null;
  if (cupTeam && taken.has(cupTeam.id)) {
    cupTeam = state.firstStandings.map((row) => getTeamById(state, row.teamId)).find((team) => team && !taken.has(team.id));
  }
  if (cupTeam) taken.add(cupTeam.id);

  const continental2 = [];
  for (let i = 1; i < state.firstStandings.length && continental2.length < 3; i += 1) {
    const team = getTeamById(state, state.firstStandings[i].teamId);
    if (team && !taken.has(team.id)) {
      continental2.push({ id: team.id, name: team.name });
      taken.add(team.id);
    }
  }

  state.europeSlots = {
    champions: champion ? [{ id: champion.id, name: champion.name }] : [],
    cupWinners: cupTeam ? [{ id: cupTeam.id, name: cupTeam.name }] : [],
    continental2,
  };
}
