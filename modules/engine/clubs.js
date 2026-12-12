import { pick, randInt } from '../core/rng.js';
import { createCoachProfile } from './coaches.js';
import { autoPickLineup, ensureLineupSlots } from './lineups.js';
import { createPlayer } from './players.js';
import { defaultTactics } from './tactics.js';
import { createStaff } from './training.js';

const squadShape = [...Array(3).fill('POR'), ...Array(8).fill('DEF'), ...Array(8).fill('MED'), ...Array(5).fill('DEL')];

const moodScale = ['eufórica', 'contenta', 'expectante', 'inquieta', 'enfadada', 'muy enfadada'];

const shirtPatterns = ['Liso', 'Rayas', 'Bandas', 'Mitad y mitad'];

const stadiumSuffix = ['Arena', 'Stadium', 'Parque', 'Coliseo', 'Metropolitano', 'Olímpico'];

function splitClubName(name) {
  return name.replace(/^(Real|Club Deportivo|Atlético|Sporting|Deportivo|Unión|CF|FC|CD|Inter|Racing)\s+/i, '').trim();
}

function createIdentity(raw, division) {
  const root = splitClubName(raw.name);
  return {
    stadium: {
      name: `${root} ${pick(stadiumSuffix)}`,
      capacity: randInt(division === 1 ? 28000 : 14000, division === 1 ? 76000 : 36000),
      seasonAttendanceTotal: 0,
      seasonHomeMatches: 0,
      lastAttendance: null,
      lastOccupancy: null,
    },
    fanMood: 'expectante',
    supporterMomentum: 0,
    crest: {
      shape: pick(['shield', 'round', 'diamond', 'banner', 'hex']),
      symbol: root[0]?.toUpperCase() || raw.name[0].toUpperCase(),
      trim: pick(['#f8fafc', '#ffd166', '#c9d6ea']),
    },
    kits: {
      primary: { pattern: pick([...shirtPatterns, 'Chevron', 'Franja central']), colors: [raw.colors[0], raw.colors[1] || '#ffffff'] },
      away: { pattern: pick([...shirtPatterns, 'Chevron', 'Franja central']), colors: [raw.colors[1] || '#f3f4f6', raw.colors[0]] },
    },
  };
}

function createSponsorshipState() {
  return {
    offers: [],
    contracts: [],
    activeContractId: null,
    currentSponsor: null,
  };
}

export function setupTeam(raw, idx, division) {
  const id = `${division === 1 ? 'd1' : 'd2'}-${idx + 1}`;
  const team = {
    id,
    division,
    name: raw.name,
    shortName: raw.shortName || raw.name.slice(0, 3).toUpperCase(),
    colors: raw.colors,
    style: raw.style,
    profile: raw.profile || 'modesto',
    prestige: raw.prestige,
    strength: raw.strength,
    budget: raw.budget * 1000000,
    finances: { transferIn: 0, transferOut: 0, prizes: 0 },
    financialHistory: [],
    marketHistory: [],
    squad: [],
    tactics: { formation: '4-3-3', ...defaultTactics(raw.style) },
    staff: createStaff(raw),
    lineup: { formation: '4-3-3', starters: [], bench: [] },
    seasonStats: { points: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, gd: 0 },
    trophies: {},
    coach: createCoachProfile(),
    sponsorship: createSponsorshipState(),
    ...createIdentity(raw, division),
  };

  let nonEuLeft = 3;
  team.squad = squadShape.map((position, playerIndex) => {
    const p = createPlayer(team.id, playerIndex, position, team.strength, nonEuLeft);
    if (p.nonEu) nonEuLeft -= 1;
    p.history.clubs.push(team.id);
    return p;
  });

  team.coach.currentTeamId = id;
  team.lineup = autoPickLineup(team, team.tactics.formation);
  ensureLineupSlots(team);
  return team;
}

export function moodFromMomentum(momentum) {
  if (momentum >= 36) return moodScale[0];
  if (momentum >= 18) return moodScale[1];
  if (momentum >= 0) return moodScale[2];
  if (momentum >= -16) return moodScale[3];
  if (momentum >= -34) return moodScale[4];
  return moodScale[5];
}
