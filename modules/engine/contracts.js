import { getTeamById } from '../core/state.js';
import { createYouthPlayer } from './players.js';
import { asNews, recordMovement, recordTeamMovement } from './transfers.js';
import { marketValue } from './valuation.js';

export function releasePlayer(state, teamId, playerId) {
  const team = getTeamById(state, teamId);
  if (!team) return { ok: false, message: 'Equipo no encontrado' };

  const player = team.squad.find((item) => item.id === playerId);
  if (!player) return { ok: false, message: 'Jugador no encontrado' };

  const minimumSquad = 18;
  if (team.squad.length <= minimumSquad) return { ok: false, message: `Plantilla mínima (${minimumSquad}) alcanzada` };

  const requiredByPosition = { POR: 2, DEF: 6, MED: 6, DEL: 4 };
  const byPosition = (position) => team.squad.filter((p) => p.position === position).length;
  if (byPosition(player.position) <= requiredByPosition[player.position]) {
    return { ok: false, message: `No puedes liberar al último cupo funcional de ${player.position}` };
  }

  const remainingContractYears = Math.max(0, (player.contractEndYear || state.year) - state.year);
  const compensation = Math.round(player.value * (remainingContractYears > 0 ? 0.12 + remainingContractYears * 0.04 : 0.06));
  if (team.budget < compensation) return { ok: false, message: 'Presupuesto insuficiente para rescisión' };

  team.budget -= compensation;
  team.squad = team.squad.filter((item) => item.id !== player.id);

  const movement = {
    season: state.season,
    year: state.year,
    window: state.transferWindow,
    type: 'release',
    operation: 'Carta de libertad',
    playerName: `${player.name} ${player.surname}`,
    fromTeamId: team.id,
    fromTeamName: team.name,
    toTeamId: null,
    toTeamName: 'Libre',
    origin: team.name,
    destination: 'Agente libre',
    fee: -compensation,
    note: `Rescisión por bajo rendimiento (${player.form}/100 de forma)`,
  };

  recordMovement(state, movement);
  recordTeamMovement(team, { ...movement, teamId: team.id, teamName: team.name });
  team.financialHistory = team.financialHistory || [];
  team.financialHistory.unshift({
    id: `release-${state.season}-${team.id}-${player.id}`,
    season: state.season,
    year: state.year,
    matchday: state.currentMatchday,
    type: 'release',
    amount: -compensation,
    text: `Carta de libertad de ${player.name} ${player.surname}`,
  });
  team.financialHistory = team.financialHistory.slice(0, 120);

  const mustPromote = team.squad.length < 24 || byPosition(player.position) < requiredByPosition[player.position];
  if (mustPromote) {
    const youth = createYouthPlayer(team, state.year, player.position);
    team.squad.push(youth);
    recordTeamMovement(team, {
      season: state.season,
      year: state.year,
      type: 'youth-promotion',
      operation: 'Promoción',
      playerName: `${youth.name} ${youth.surname}`,
      origin: 'Cantera',
      destination: team.name,
      fee: 0,
      note: 'Promoción automática para cubrir baja tras carta de libertad',
    });
  }

  asNews(state, `${team.name} concede la carta de libertad a ${player.name} ${player.surname}.`, 'media');
  return { ok: true, message: `Carta de libertad ejecutada. Coste: €${compensation.toLocaleString('es-ES')}` };
}

/** Renovación pedida por el usuario. El jugador la rechaza si está descontento (moral baja). */
export function renewContract(state, teamId, playerId, years = 2) {
  const team = getTeamById(state, teamId);
  const player = team?.squad.find((item) => item.id === playerId);
  if (!player) return { ok: false, message: 'Jugador no encontrado' };
  const yearsLeft = Math.max(0, (player.contractEndYear || state.year) - state.year);
  if (yearsLeft > 1) return { ok: false, message: 'Solo se renueva en el último año de contrato' };
  if (years < 1 || years > 4) return { ok: false, message: 'La duración debe ser de 1 a 4 temporadas' };
  if (player.morale < 45) return { ok: false, message: `${player.name} ${player.surname} no quiere renovar: está descontento (moral ${player.morale})` };
  const fee = Math.max(180000, Math.round(player.value * 0.04 * years));
  if (team.budget < fee) return { ok: false, message: 'Presupuesto insuficiente para la prima de renovación' };
  team.budget -= fee;
  player.contractEndYear = state.year + years;
  player.value = marketValue(player, years);
  asNews(state, `${team.name} renueva a ${player.name} ${player.surname} hasta ${player.contractEndYear}.`, 'baja');
  return { ok: true, message: `Renovado hasta ${player.contractEndYear} (prima €${fee.toLocaleString('es-ES')})` };
}
