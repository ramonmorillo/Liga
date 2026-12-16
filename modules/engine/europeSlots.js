import { getTeamById } from '../core/state.js';

/**
 * Plazas europeas de la liga del usuario, según la clasificación final (como en la realidad: 4 Champions,
 * 3 Europa League contando al campeón de copa, 2 Conference). Se escalan si la liga es pequeña: como mucho
 * un tercio de los clubes juega en Europa. El resto de plazas (hasta 16 por torneo) las ocupan clubes extranjeros.
 */
export function computeEuropeSlots(state, cupChampionId) {
  const taken = new Set();
  const n = state.firstStandings.length;
  const club = (pos) => {
    const row = state.firstStandings[pos];
    return row ? getTeamById(state, row.teamId) : null;
  };
  const ref = (team) => ({ id: team.id, name: team.name });
  const take = (list, team) => {
    list.push(ref(team));
    taken.add(team.id);
  };
  const quota = {
    champions: Math.min(4, Math.max(1, Math.floor(n / 5))),
    cupWinners: Math.min(3, Math.max(1, Math.floor(n / 6))),
    continental2: Math.min(2, Math.max(1, Math.floor(n / 8))),
  };
  const champions = [];
  const cupWinners = [];
  const continental2 = [];

  if (club(0)) take(champions, club(0));
  // El campeón de copa juega la Europa League; si ya está en Champions, entra el siguiente de la tabla.
  const cupTeam = cupChampionId ? getTeamById(state, cupChampionId) : null;
  if (cupTeam && !taken.has(cupTeam.id)) take(cupWinners, cupTeam);
  const fill = (list, size) => {
    for (let i = 1; i < n && list.length < size; i += 1) {
      const team = club(i);
      if (team && !taken.has(team.id)) take(list, team);
    }
  };
  fill(champions, quota.champions);
  fill(cupWinners, quota.cupWinners);
  fill(continental2, quota.continental2);
  state.europeSlots = { champions, cupWinners, continental2 };
}
