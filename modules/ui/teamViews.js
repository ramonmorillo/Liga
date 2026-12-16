import { countryOf } from '../../data/countries.js';
import { getCompetitionTrophy, resolveCompetitionKey } from '../../data/trophies.js';
import { contractSeasonsLeft, getTeamById } from '../core/state.js';
import { TACTIC_LABELS, TACTIC_OPTIONS, ensureTactics } from '../engine/tactics.js';
import { ensureLineupSlots, FORMATIONS, getCoachTacticalFit, playerScore } from '../engine/lineups.js';
import { buildPlayerStatusBadge, computePlayerStatus, ensurePlayerStatus } from '../engine/playerStatus.js';
import { ensureSpecificPosition } from '../engine/positions.js';
import { getTeamOffers } from '../engine/offers.js';
import { getReport, publicTier } from '../engine/scouting.js';
import { isPlayerMarketEligible, isTransferWindowOpen } from '../engine/transfers.js';
import { ticketPrice } from '../engine/gate.js';
import { youthCard } from './youthView.js';
import { playerCardView } from './playerCard.js';
import { trainingPanel } from './trainingView.js';
import { crestSvg, kitSvg, money, posBadge, ratingChip, teamBadge } from './renderers.js';

function clubHistoryBlock(state, team) {
  const entries = (state.history.clubSeasonStats?.[team.id] || []).slice(-5).reverse();
  const titleLog = (state.history.clubTitleLog || []).filter((entry) => entry.teamId === team.id);
  const grouped = titleLog.reduce((acc, entry) => {
    const key = resolveCompetitionKey(entry.titleKey);
    acc[key] = acc[key] || { key, seasons: [] };
    if (!acc[key].seasons.includes(entry.season)) acc[key].seasons.push(entry.season);
    return acc;
  }, {});

  const trophies = Object.values(grouped)
    .map((item) => {
      const trophy = getCompetitionTrophy(item.key);
      return { ...item, trophy, count: item.seasons.length, seasons: [...item.seasons].sort((a, b) => a - b) };
    })
    .sort((a, b) => b.count - a.count || a.trophy.name.localeCompare(b.trophy.name));

  const all = state.history.clubSeasonStats?.[team.id] || [];
  const best = all.length ? Math.min(...all.map((x) => x.position)) : '—';
  const worst = all.length ? Math.max(...all.map((x) => x.position)) : '—';
  const div1 = all.filter((x) => x.division === 1).length;
  const div2 = all.filter((x) => x.division === 2).length;

  return `<section class="card">
    <h3>Palmarés</h3>
    ${trophies.length ? `<div class="trophy-grid compact">${trophies.map((entry) => `<article class="trophy-row" style="--accent:${entry.trophy.accent}">
      <span class="trophy-mark">${entry.trophy.icon}</span>
      <div>
        <strong>${entry.trophy.name}</strong>
        <p class="small">${entry.count} título${entry.count > 1 ? 's' : ''} · Temporadas ${entry.seasons.join(', ')}</p>
      </div>
    </article>`).join('')}</div>` : '<p class="small">Sin títulos oficiales todavía.</p>'}
    <p><strong>Mejor/Peor posición:</strong> ${best} / ${worst} · <strong>Temporadas:</strong> ${countryOf(state).firstShort} ${div1}${state.secondDivision.length ? ` · Segunda ${div2}` : ''}</p>
    <div class="table-wrap"><table><thead><tr><th>Temp</th><th>Div</th><th>Pos</th><th>Pts</th></tr></thead><tbody>
    ${entries.map((e) => `<tr><td>${e.season}</td><td>${e.division}</td><td>${e.position}</td><td>${e.points}</td></tr>`).join('') || '<tr><td colspan="4">Sin histórico aún</td></tr>'}
    </tbody></table></div>
  </section>`;
}

function miniBars(player) {
  const bar = (label, v) => `<span class="mb" title="${label} ${v}"><i style="width:${Math.max(0, Math.min(100, v))}%" class="${v < 40 ? 'lo' : v < 70 ? 'mid' : 'hi'}"></i></span>`;
  return `<div class="minibars">${bar('Condición', player.energy)}${bar('Forma', player.form)}${bar('Moral', player.morale)}</div>`;
}

export function teamsView(state) {
  const block = (title, teams) => `<section class="card"><h3>${title}</h3><div class="table-wrap"><table><thead><tr><th>Equipo</th><th>Div</th><th>Entrenador</th><th>Afición</th><th>Estadio</th><th>Presupuesto</th><th></th></tr></thead><tbody>
  ${teams.map((team) => `<tr><td>${teamBadge(team)}</td><td>${team.division}</td><td>${team.coach?.name || '<span class="danger">Vacante</span>'}</td><td>${team.fanMood}</td><td>${team.stadium.name}</td><td>${money(team.budget)}</td><td><button class="btn" data-team="${team.id}" data-action="team-detail">Ver</button></td></tr>`).join('')}
  </tbody></table></div></section>`;

  return `<div class="grid">${block(countryOf(state).firstName, state.firstDivision)}${state.secondDivision.length ? block('Segunda División', state.secondDivision) : ''}</div>`;
}

export function teamDetailView(state) {
  const team = getTeamById(state, state.selectedTeamId || state.userTeamId);
  if (!team) return '<section class="card"><p>Equipo no encontrado.</p></section>';
  team.squad.forEach((player) => ensureSpecificPosition(player, team.id));

  const isOwnTeam = team.id === state.userTeamId;
  const userTeam = getTeamById(state, state.userTeamId);
  const POS_ORDER = { POR: 0, DEF: 1, MED: 2, DEL: 3 };
  // De clubes ajenos no se ordena por valoración real (sería filtrarla): por posición y edad.
  const sorted = [...team.squad].sort(isOwnTeam ? (a, b) => b.overall - a.overall : (a, b) => POS_ORDER[a.position] - POS_ORDER[b.position] || a.age - b.age);
  const avgAttendance = team.stadium.seasonHomeMatches ? Math.round(team.stadium.seasonAttendanceTotal / team.stadium.seasonHomeMatches) : 0;
  const financeRows = (team.financialHistory || []).slice(0, 8);
  const marketRows = (team.marketHistory || []).slice(0, 12);
  const freeCoaches = [...(state.freeCoaches || [])].sort((a, b) => b.rating - a.rating).slice(0, 14);

  state.ui = state.ui || { teamDetailTab: 'squad', selectedPlayerId: null };
  const tabs = [
    { key: 'squad', label: 'Plantilla' },
    { key: 'lineup', label: 'Once y táctica' },
    { key: 'training', label: 'Entrenamiento' },
    { key: 'sponsor', label: 'Patrocinio' },
    { key: 'economy', label: 'Economía' },
    { key: 'offers', label: 'Mercado' },
    { key: 'honours', label: 'Palmarés' },
  ];
  const activeTab = tabs.some((tab) => tab.key === state.ui.teamDetailTab) ? state.ui.teamDetailTab : 'squad';
  const selectedPlayer = team.squad.find((p) => p.id === state.ui.selectedPlayerId) || sorted[0] || null;
  ensureLineupSlots(team);
  const lineupSlots = team.lineup?.starterSlots || [];

  const ratingCell = (player) => {
    if (isOwnTeam) return ratingChip(player.overall);
    const report = getReport(userTeam, player.id);
    return report ? ratingChip(report.overall, `≈${report.overall}±${report.margin}`) : ratingChip(Math.floor(player.overall / 10) * 10 + 5, publicTier(player.overall));
  };
  const playerRow = (player) => {
    ensureSpecificPosition(player, team.id);
    const status = buildPlayerStatusBadge(player);
    const contractLeft = contractSeasonsLeft(player, state.year);
    const releaseAllowed = team.squad.length > 18 && player.form <= 64;
    return `<tr>
      <td><button class="btn" data-action="player-detail" data-player="${player.id}">${player.name} ${player.surname}</button></td>
      <td>${status.icon} ${status.label}</td>
      <td>${posBadge(player)}</td>
      <td>${player.age}</td>
      <td>${player.nationality}</td>
      <td>${ratingCell(player)}</td>
      <td>Hasta ${player.contractEndYear || '—'}</td>
      <td>${contractLeft} temp.</td>
      <td>${miniBars(player)}</td>
      <td>${player.seasonGoals}</td>
      <td>${releaseAllowed ? `<button class="btn danger" data-action="release-player" data-team="${team.id}" data-player="${player.id}">Dar carta de libertad</button>` : '<span class="small">No recomendado</span>'}</td>
    </tr>`;
  };

  const selectedStatus = selectedPlayer ? buildPlayerStatusBadge(selectedPlayer) : null;
  if (selectedPlayer) {
    ensurePlayerStatus(selectedPlayer);
    computePlayerStatus(selectedPlayer);
  }

  const squadTab = `${team.id === state.userTeamId ? youthCard(team) : ''}<section class="card">
      <h3>Plantilla</h3>
      ${selectedPlayer ? playerCardView(state, selectedPlayer, selectedStatus, userTeam) : ''}
      <div class="table-wrap"><table><thead><tr><th>Jugador</th><th>Estado</th><th>Pos</th><th>Edad</th><th>Nac.</th><th>Med</th><th>Contrato</th><th>Restante</th><th title="Condición / Forma / Moral">Cond · Forma · Moral</th><th>Goles</th><th>Acciones</th></tr></thead><tbody>
      ${sorted.map(playerRow).join('')}
      </tbody></table></div>
    </section>`;

  const economyTab = `<section class="card">
      <h3>Economía reciente</h3>
      <p><strong>Presupuesto actual:</strong> ${money(team.budget)}</p>
      <div class="gate-box"><span>🎟️ Taquilla de la temporada <b>${money(team.finances?.gate || 0)}</b></span>
        <span>Asistencia media <b>${team.stadium.seasonHomeMatches ? Math.round(team.stadium.seasonAttendanceTotal / team.stadium.seasonHomeMatches).toLocaleString('es-ES') : '—'}</b> de ${team.stadium.capacity.toLocaleString('es-ES')}</span>
        <span>Entrada media <b>€${ticketPrice(team)}</b></span></div>
      <p class="small">Cada partido en casa ingresa asistencia × precio × importancia: la Liga vale ×1; la Copa y las competiciones europeas suben con la ronda (hasta ×3 en una final de Champions) y los partidos grandes de liga un 15 % más.</p>
      <div class="table-wrap"><table><thead><tr><th>Concepto</th><th>Importe</th><th>Temp.</th></tr></thead><tbody>
      ${financeRows.map((row) => `<tr><td>${row.text}</td><td>${money(row.amount)}</td><td>${row.season}</td></tr>`).join('') || '<tr><td colspan="3">Sin movimientos recientes.</td></tr>'}
      </tbody></table></div>
      <h3>Movimientos de mercado</h3>
      <div class="table-wrap"><table><thead><tr><th>Temp.</th><th>Operación</th><th>Jugador</th><th>Origen</th><th>Destino</th><th>Coste</th></tr></thead><tbody>
      ${marketRows.map((row) => `<tr><td>${row.season}</td><td>${row.operation || row.type}</td><td>${row.playerName || '—'}</td><td>${row.origin || row.fromTeamName || team.name}</td><td>${row.destination || row.toTeamName || team.name}</td><td>${typeof row.fee === 'number' ? money(row.fee) : typeof row.cost === 'number' ? money(row.cost) : '—'}</td></tr>`).join('') || '<tr><td colspan="6">Sin movimientos de mercado registrados.</td></tr>'}
      </tbody></table></div>
    </section>`;

  const sponsorOffers = (team.sponsorship?.offers || []).filter((offer) => ['pending', 'rechazada', 'activa'].includes(offer.status)).slice(0, 8);
  const activeSponsor = (team.sponsorship?.contracts || []).find((contract) => contract.id === team.sponsorship?.activeContractId && contract.status === 'active');
  const sponsorTab = `<section class="card">
      <h3>Patrocinio de camiseta</h3>
      <p><strong>Patrocinador activo:</strong> ${activeSponsor ? `${activeSponsor.sponsor} (hasta T${activeSponsor.endSeason})` : 'Sin patrocinador principal'}</p>
      <div class="table-wrap"><table><thead><tr><th>Marca</th><th>Importe</th><th>Duración</th><th>Inicio</th><th>Estado</th><th>Acción</th></tr></thead><tbody>
      ${sponsorOffers.map((offer) => `<tr>
        <td>${offer.sponsor}</td>
        <td>${money(offer.amount)}/temp.</td>
        <td>${offer.seasons}</td>
        <td>${offer.startSeason}</td>
        <td>${offer.status}</td>
        <td>${offer.status === 'pending' && team.id === state.userTeamId ? `<button class="btn primary" data-action="accept-sponsor" data-team="${team.id}" data-offer="${offer.id}">Aceptar</button>
          <button class="btn danger" data-action="reject-sponsor" data-team="${team.id}" data-offer="${offer.id}">Rechazar</button>` : '<span class="small">Gestionado</span>'}</td>
      </tr>`).join('') || '<tr><td colspan="6">Sin ofertas nuevas.</td></tr>'}
      </tbody></table></div>
    </section>`;

  const ringClass = (pct) => (pct >= 90 ? 'ok' : pct >= 70 ? 'mid' : 'bad');
  const slotCard = (slot, selectedId) => {
    const player = team.squad.find((entry) => entry.id === slot.playerId);
    const adaptation = Math.round((slot.adaptation || 0) * 100);
    const rating = player ? Math.round(playerScore(player)) : '–';
    return `<button class="tv-slot ${ringClass(adaptation)} ${slot.slotId === selectedId ? 'sel' : ''}" data-action="select-slot" data-slot="${slot.slotId}" style="left:${slot.x}%;top:${slot.y}%;" title="${slot.role} · Ajuste ${adaptation}%">
      <span class="tv-disc"><b>${rating}</b></span>
      <span class="tv-name"><small>${player ? player.name[0] + '.' : ''}</small> ${player ? player.surname : 'Vacío'}</span>
      <span class="tv-pos">${slot.role}</span>
    </button>`;
  };
  const swapTitle = (slotId, incomingId) => {
    const slot = lineupSlots.find((entry) => entry.slotId === slotId);
    const out = team.squad.find((entry) => entry.id === slot?.playerId);
    const inc = team.squad.find((entry) => entry.id === incomingId);
    if (!out || !inc) return '';
    return `Sale ${out.surname} (${Math.round(playerScore(out))}, energía ${out.energy}) · Entra ${inc.surname} (${Math.round(playerScore(inc))}, energía ${inc.energy})`;
  };
  const coachFit = getCoachTacticalFit(team, team.lineup);
  const selectedSlot = state.ui.selectedLineupSlot || lineupSlots[0]?.slotId;
  const fitPct = Math.round(coachFit.fit * 100);
  const selSlot = lineupSlots.find((entry) => entry.slotId === selectedSlot);
  const selPlayer = team.squad.find((entry) => entry.id === selSlot?.playerId);
  const lineupTab = `<section class="card tv-card">
      <div class="tv-strip">
        <span class="tv-crest">${crestSvg(team, 30)}</span>
        <strong>${team.shortName || team.name}</strong>
        <span class="tv-form">${team.lineup.formation}</span>
        <span class="tv-fit ${ringClass(fitPct)}" title="${coachFit.reason}">Entrenador ${fitPct}%</span>
      </div>
      <div class="pitch tv-pitch">
        <div class="pitch-zone defensive"></div><div class="pitch-zone middle"></div><div class="pitch-zone attack"></div>
        <div class="center-circle"></div><div class="center-spot"></div>
        <div class="box top"></div><div class="goal-box top"></div><div class="box bottom"></div><div class="goal-box bottom"></div>
        ${lineupSlots.map((slot) => slotCard(slot, selectedSlot)).join('')}
      </div>
      <h4 class="tv-bench-title">Banquillo ${selPlayer ? `<small>· pulsa un suplente para sustituir a ${selPlayer.surname}</small>` : '<small>· elige primero un jugador en el campo</small>'}</h4>
      <div class="tv-bench">
      ${(team.lineup?.bench || []).map((playerId) => {
    const player = team.squad.find((entry) => entry.id === playerId);
    if (!player) return '';
    return `<button class="tv-chip" data-action="swap-lineup" data-team="${team.id}" data-slot="${selectedSlot}" data-player="${player.id}" ${selectedSlot ? '' : 'disabled'} title="${swapTitle(selectedSlot, player.id)}">
      <span class="tv-disc sm"><b>${Math.round(playerScore(player))}</b></span><span class="tv-name">${player.surname}</span><span class="tv-pos">${player.specificPosition || player.position}</span>
    </button>`;
  }).join('') || '<p class="small">Sin suplentes disponibles.</p>'}
      </div>
    </section>`;

  const honoursTab = clubHistoryBlock(state, team);
  const incomingOffers = getTeamOffers(state, team.id);
  const playersInMarket = team.squad.filter((player) => isPlayerMarketEligible(player, state.year));
  const isSellerUserTeam = team.id === state.userTeamId;
  const canBidFromUserTeam = userTeam && userTeam.id !== team.id && isTransferWindowOpen(state);
  const offersTab = `<section class="card">
      <h3>Mercado del club</h3>
      <p class="small">Ventana actual: ${isTransferWindowOpen(state) ? state.transferWindow : 'cerrado'}. Los clubes piden su precio: si ofreces algo menos (hasta un 15 %), contraofertan.</p>
      <div class="table-wrap"><table><thead><tr><th>Jugador</th><th>Pos</th><th>Edad</th><th>Valoración</th><th>Valor</th><th>Cláusula</th><th>Contrato</th><th>Ofertas</th><th>Acciones</th></tr></thead><tbody>
      ${playersInMarket.map((player) => {
    const playerOffers = incomingOffers.filter((offer) => offer.playerId === player.id);
    const offerList = playerOffers.map((offer) => `${offer.buyerTeamName}: ${money(offer.amount)} (${offer.status}${offer.status === 'counter' ? ` · piden ${money(offer.counterAmount)}` : ''})`).join('<br>');
    const bestAmount = Math.round(player.value * 1.08);
    const open = playerOffers.filter((offer) => ['pending', 'counter'].includes(offer.status));
    const userOpen = open.find((offer) => offer.buyerTeamId === state.userTeamId);
    return `<tr>
          <td>${player.name} ${player.surname}</td>
          <td>${posBadge(player)}</td>
          <td>${player.age}</td>
          <td>${ratingCell(player)}</td>
          <td>${money(player.value)}</td>
          <td>${money(player.clause)}</td>
          <td>Hasta ${player.contractEndYear || '—'}</td>
          <td>${offerList || '<span class="small">Sin ofertas</span>'}</td>
          <td>
            ${canBidFromUserTeam && !userOpen ? `<button class="btn" data-action="make-offer" data-seller="${team.id}" data-player="${player.id}" data-amount="${bestAmount}">Ofertar ${money(bestAmount)}</button>
            <button class="btn" data-action="pay-clause" data-seller="${team.id}" data-player="${player.id}">Pagar cláusula</button>` : ''}
            ${userOpen?.status === 'counter' ? `<button class="btn primary" data-action="accept-offer" data-offer="${userOpen.id}">Aceptar ${money(userOpen.counterAmount)}</button><button class="btn danger" data-action="reject-offer" data-offer="${userOpen.id}">Retirar</button>` : ''}
            ${isSellerUserTeam ? `<button class="btn" data-action="renew-contract" data-team="${team.id}" data-player="${player.id}">Renovar 2 temp.</button>` : ''}
            ${open.filter((offer) => offer.status === 'pending').map((offer) => isSellerUserTeam
      ? `<button class="btn primary" data-action="accept-offer" data-offer="${offer.id}">Aceptar</button><button class="btn danger" data-action="reject-offer" data-offer="${offer.id}">Rechazar</button>`
      : `<span class="small">Pendiente (IA)</span>`).join('')}
          </td>
        </tr>`;
  }).join('') || '<tr><td colspan="9">No hay jugadores en mercado para este club.</td></tr>'}
      </tbody></table></div>
    </section>`;

  const editable = isOwnTeam;
  const coachBlock = `<section class="card"><h3>Cuerpo técnico</h3>
      <p><strong>Entrenador:</strong> ${team.coach ? `${team.coach.name} (${team.coach.age}) · ${team.coach.style}` : '<span class="danger">Vacante abierta</span>'}</p>
      <button class="btn danger" data-action="dismiss-coach" data-team="${team.id}" ${team.coach ? '' : 'disabled'}>Cesar entrenador</button>
      <details class="fold"><summary>Entrenadores libres</summary>
      <div class="table-wrap"><table><thead><tr><th>Nombre</th><th>Nac.</th><th>Estilo</th><th>Nivel</th><th>Coste anual</th><th></th></tr></thead><tbody>
      ${freeCoaches.map((coach) => `<tr><td>${coach.name}</td><td>${coach.nationality || 'España'}</td><td>${coach.style}</td><td>${coach.rating}</td><td>${money(coach.salary || 0)}</td><td><button class="btn" data-action="hire-coach" data-team="${team.id}" data-coach="${coach.id}" ${team.coach ? 'disabled' : ''}>Contratar</button></td></tr>`).join('') || '<tr><td colspan="6">No hay técnicos libres.</td></tr>'}
      </tbody></table></div>
      </details>
    </section>`;
  const trainingTab = `<section class="card">${trainingPanel(team, editable)}</section>${coachBlock}`;
  const tacticsBar = `<section class="card"><h3>Táctica</h3>
      <p><strong>Formación:</strong>
      <select data-action="formation" data-team="${team.id}">${Object.keys(FORMATIONS).map((f) => `<option value="${f}" ${team.lineup.formation === f ? 'selected' : ''}>${f}</option>`).join('')}</select></p>
      <div class="form-row">${Object.keys(TACTIC_OPTIONS).map((key) => `<label>${TACTIC_LABELS[key]} <select data-action="tactic" data-team="${team.id}" data-key="${key}">${TACTIC_OPTIONS[key].map((value) => `<option value="${value}" ${ensureTactics(team)[key] === value ? 'selected' : ''}>${value}</option>`).join('')}</select></label>`).join('')}</div>
      <button class="btn" data-action="auto-team-lineup" data-team="${team.id}">Alineación óptima</button>
    </section>`;
  const tabIcons = { squad: '👥', lineup: '📋', training: '🏋️', economy: '💶', sponsor: '🤝', offers: '🔁', honours: '🏆' };
  const body = { squad: squadTab, lineup: tacticsBar + lineupTab, training: trainingTab, sponsor: sponsorTab, economy: economyTab, offers: offersTab, honours: honoursTab }[activeTab];
  return `<div class="club-page">
    <section class="card club-hero" style="--accent:var(--club)">
      ${crestSvg(team, 84)}
      <div class="club-hero-main">
        <h2>${team.name}</h2>
        <p class="small">División ${team.division} · Estilo ${team.style} · ${team.stadium.name} (${team.stadium.capacity.toLocaleString('es-ES')}) · Afición ${team.fanMood} · Media ${avgAttendance.toLocaleString('es-ES')}</p>
        <p><strong>Entrenador:</strong> ${team.coach ? `${team.coach.name} (${team.coach.age}) · ${team.coach.style}` : '<span class="danger">Vacante</span>'} · <strong>Presupuesto:</strong> ${money(team.budget)}</p>
        ${isOwnTeam ? '' : `<button class="btn cta" data-action="set-user-team" data-team="${team.id}">Controlar este equipo</button>`}
      </div>
      <div class="kit-row"><div><h5>Primera</h5>${kitSvg(team.kits.primary, 72, team.sponsorship?.currentSponsor || '')}</div><div><h5>Segunda</h5>${kitSvg(team.kits.away, 72, team.sponsorship?.currentSponsor || '')}</div></div>
    </section>
    <div class="club-tabs">${tabs.map((tab) => `<button class="club-tab ${activeTab === tab.key ? 'on' : ''}" data-action="team-tab" data-tab="${tab.key}"><span>${tabIcons[tab.key]}</span>${tab.label}</button>`).join('')}</div>
    ${body}
  </div>`;
}
