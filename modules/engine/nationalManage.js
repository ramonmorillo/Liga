// Dirigir una selección en el Mundial. La selección es un equipo completo (plantilla inventada) que se añade
// TEMPORALMENTE a la lista de equipos y pasa a ser el «equipo del usuario» hasta que acabe el torneo.
import { getTeamById } from '../core/state.js';
import { nationByCode } from '../../data/nations.js';
import { setupTeam } from './clubs.js';
import { getExternalTournamentTeam } from './externalTeams.js';
import { addInbox } from './inbox.js';
import { autoPickLineup, ensureLineupSlots } from './lineups.js';
import { simulateMatch } from './match.js';
import { applyMatchInjuries } from './matchRecord.js';

/** Valoración de selección (50-92) → fuerza del motor (50-79). */
export const nationStrength = (rating) => Math.round(50 + ((rating - 50) * 29) / 42);

// Colores de la camiseta: derivados del código para que cada selección tenga los suyos (no son oficiales).
function kitColors(code) {
  const h = [...code].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
  return [`hsl(${h} 70% 42%)`, `hsl(${(h + 180) % 360} 15% 92%)`].map((c) => hslToHex(c));
}
function hslToHex(text) {
  const [h, s, l] = text.match(/[\d.]+/g).map(Number);
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export const canManageNation = (state) => {
  const it = state.national?.interlude;
  return Boolean(it && it.kind === 'worldcup' && it.stage === 'groups' && it.day === 0 && !it.managed && !it.declined);
};

/** El usuario pasa a dirigir la selección `code` durante este Mundial. */
export function manageNation(state, code) {
  if (!canManageNation(state)) return { ok: false, message: 'Solo se puede elegir selección al empezar el Mundial.' };
  const it = state.national.interlude;
  const nation = nationByCode(code);
  if (!nation || !it.ratings[code]) return { ok: false, message: 'Esa selección no juega este Mundial.' };
  const team = setupTeam({
    name: nation.name, shortName: code.slice(-2).toUpperCase().padEnd(3, nation.name[0]), style: 'Transiciones', profile: 'modesto',
    prestige: Math.round(it.ratings[code]), budget: 0, strength: nationStrength(it.ratings[code]), colors: kitColors(code),
  }, 900, 2);
  team.isNational = true;
  team.nationCode = code;
  team.squad.forEach((p) => { p.nationality = nation.name; });
  team.lineup = autoPickLineup(team, team.tactics.formation);
  it.managed = { code, teamId: team.id, previousTeamId: state.userTeamId };
  state.secondDivision.push(team);
  state.userTeamId = team.id;
  state.selectedTeamId = team.id;
  addInbox(state, { type: 'selección', title: `Diriges a ${nation.name}`, text: `La federación te confía a ${nation.name} para el Mundial. Revisa la plantilla y el once en «Mi club» antes de cada partido.`, action: { view: 'teamDetail', label: 'Ver mi selección' } });
  return { ok: true, message: `Ahora diriges a ${nation.name}.` };
}

export function declineManaging(state) {
  if (state.national?.interlude) state.national.interlude.declined = true;
}

/** Equipo con motor completo para un partido de selecciones: la del usuario o un rival ligero según su valoración. */
export function nationTeamFor(state, it, code) {
  if (it.managed?.code === code) return getTeamById(state, it.managed.teamId);
  const s = nationStrength(it.ratings[code]);
  const ref = { id: `ext:nat-${code}`, name: nationByCode(code)?.name || code, strength: s, base: s - 4 };
  const team = getExternalTournamentTeam(state, ref);
  delete state._externalTournamentTeams[ref.id]; // no se guarda en la partida
  return team;
}

/** Partido del motor completo (si juega la selección del usuario). Devuelve los goles en 90 minutos. */
export function playManagedMatch(state, it, home, away) {
  const homeTeam = nationTeamFor(state, it, home);
  const awayTeam = nationTeamFor(state, it, away);
  [homeTeam, awayTeam].forEach((t) => { if (!t.lineup?.starters?.length) t.lineup = autoPickLineup(t, t.tactics?.formation || '4-3-3'); });
  if (it.managed) ensureLineupSlots(getTeamById(state, it.managed.teamId));
  const raw = simulateMatch(homeTeam, awayTeam, homeTeam.lineup, awayTeam.lineup, { competitionLabel: it.title });
  if (homeTeam.isNational || awayTeam.isNational) applyMatchInjuries(homeTeam, awayTeam, raw.injuries);
  return { hg: raw.homeGoals, ag: raw.awayGoals };
}

/** Termina el mando de la selección: vuelve tu club y se anota cómo te fue. */
export function releaseManagedNation(state, it, summaryOf) {
  if (!it.managed) return null;
  const { code, teamId, previousTeamId } = it.managed;
  state.secondDivision = state.secondDivision.filter((t) => t.id !== teamId);
  state.userTeamId = previousTeamId;
  state.selectedTeamId = previousTeamId;
  const result = summaryOf(code);
  addInbox(state, { type: 'selección', title: `Fin del Mundial con ${nationByCode(code).name}`, text: `${result}. Vuelves a tu club.` });
  return result;
}
