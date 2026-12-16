import { EUROPE_LEAGUES } from '../../data/europeClubs.js';
import { spainAsEuropeLeague } from '../../data/countries.js';
import { randInt } from '../core/rng.js';

const REAL_CLUBS = new Map([...EUROPE_LEAGUES, spainAsEuropeLeague()].flatMap((league) => league.clubs.map((club) => [club.name, club])));

function buildExternalPlayers(teamId, base = null) {
  const shape = [
    ['POR', 2],
    ['DEF', 6],
    ['MED', 6],
    ['DEL', 4],
  ];
  const players = [];
  shape.forEach(([position, amount]) => {
    for (let i = 0; i < amount; i += 1) {
      players.push({
        id: `${teamId}-${position}-${i + 1}`,
        name: position === 'POR' ? 'Portero' : position === 'DEF' ? 'Defensa' : position === 'MED' ? 'Medio' : 'Delantero',
        surname: `#${i + 1}`,
        position,
        overall: base === null ? 68 + randInt(0, 11) : base + randInt(0, 8),
        form: 70 + randInt(0, 17),
        energy: 72 + randInt(0, 15),
        morale: 70 + randInt(0, 15),
      });
    }
  });
  return players;
}

export function getExternalTournamentTeam(state, ref) {
  state._externalTournamentTeams = state._externalTournamentTeams || {};
  if (state._externalTournamentTeams[ref.id]) return state._externalTournamentTeams[ref.id];

  const teamId = ref.id;
  const squad = buildExternalPlayers(teamId, ref.base ?? null);
  const starters = [];
  const fill = (position, amount) => {
    starters.push(...squad.filter((player) => player.position === position).slice(0, amount).map((player) => player.id));
  };
  fill('POR', 1);
  fill('DEF', 4);
  fill('MED', 3);
  fill('DEL', 3);

  const real = REAL_CLUBS.get(ref.name);
  const strength = ref.strength ?? 72 + randInt(0, 7);
  const prestige = 64 + randInt(0, 13);
  const team = {
    id: teamId,
    name: ref.name || 'Equipo internacional',
    // Club real conocido: usa su fuerza y colores estimados; el azar se consume igual que antes.
    strength: real ? real.strength : strength,
    prestige: real ? real.prestige : prestige,
    style: 'Transiciones',
    colors: real ? real.colors : ['#1f2937', '#d1d5db'],
    fanMood: 'expectante',
    stadium: { name: `${ref.name || 'Internacional'} Arena`, capacity: 42000 },
    lineup: { formation: '4-3-3', starters, bench: [] },
    squad,
  };

  state._externalTournamentTeams[ref.id] = team;
  return team;
}
