import { allTeams, getTeamById } from '../core/state.js';
import { dismissCoach, hireCoach } from '../engine/coaches.js';
import { addInbox, markAllRead, unreadCount } from '../engine/inbox.js';
import { autoPickLineup, swapLineupPlayer } from '../engine/lineups.js';
import { simulateMatchday } from '../engine/season.js';
import { acceptSponsorOffer, rejectSponsorOffer } from '../engine/sponsorships.js';
import { releasePlayer, renewContract } from '../engine/contracts.js';
import { keepYouth, sellYouth } from '../engine/youth.js';
import { requestScoutReport } from '../engine/scouting.js';
import { payReleaseClause } from '../engine/transfers.js';
import { createTransferOffer, resolveTransferOffer } from '../engine/offers.js';
import { confirmDialog, notify, toast } from './dialogs.js';
import { bindLiveActions } from './liveActions.js';
import { showRecap } from './recapView.js';
import { recentResults } from './dashboardData.js';
import { views } from './nav.js';
import { declineManaging, manageNation } from '../engine/nationalManage.js';

/** Simula una fecha, o varias si `maxDates` > 1: se detiene al acabar la temporada o cuando llega un mensaje nuevo a la bandeja. */
function runSimulation(app, repaint, maxDates = 1) {
  const dayBefore = app.state.currentMatchday;
  const unreadBefore = unreadCount(app.state);
  let output = simulateMatchday(app.state);
  for (let played = 1; played < maxDates && !output.done && unreadCount(app.state) <= unreadBefore; played += 1) {
    output = simulateMatchday(app.state);
  }
  if (output.national) app.view = views.national;
  else if (output.done) app.view = views.endSeason;
  else if (app.view !== views.dashboard) app.view = views.matchday;
  const mine = recentResults(app.state, 1)[0];
  const mineText = mine && mine.matchday >= app.state.currentMatchday - 1 ? ` Tu partido: ${mine.home ? 'en casa' : 'fuera'} ${mine.gf}-${mine.ga}.` : '';
  const text = output.summary ? `${output.message}.${mineText} Partido destacado: ${output.summary.bigMatch}` : output.message;
  if (output.done || /bloqueado/i.test(output.message)) addInbox(app.state, { type: 'temporada', title: 'Temporada', text });
  toast(text, !/bloqueado/i.test(output.message));
  repaint();
  if (!output.done && !output.national) showRecap(app.state, app.state.currentMatchday - 1 >= dayBefore ? app.state.currentMatchday - 1 : dayBefore);
}

export function bindViewActions({ app, root, repaint }) {
  bindLiveActions({ app, root, repaint });
  root.querySelectorAll('[data-action="training"]').forEach((select) => select.addEventListener('change', () => {
    getTeamById(app.state, select.dataset.team).training[select.dataset.key] = select.value;
    repaint();
  }));
  root.querySelectorAll('[data-action="tactic"]').forEach((select) => select.addEventListener('change', () => {
    getTeamById(app.state, select.dataset.team).tactics[select.dataset.key] = select.value;
    repaint();
  }));
  root.querySelectorAll('[data-action="nat-manage"]').forEach((button) => button.addEventListener('click', () => {
    const result = manageNation(app.state, button.dataset.code);
    toast(result.message, result.ok);
    app.view = result.ok ? views.dashboard : views.national;
    repaint();
  }));
  root.querySelectorAll('[data-action="nat-tab"]').forEach((button) => button.addEventListener('click', () => { app.state.ui.nationalTab = button.dataset.tab; repaint(); }));
  root.querySelector('[data-action="nat-decline"]')?.addEventListener('click', () => { declineManaging(app.state); repaint(); });
  root.querySelector('[data-action="nat-pick"]')?.addEventListener('click', () => { app.view = views.national; repaint(); });
  root.querySelector('[data-action="simulate"]')?.addEventListener('click', () => runSimulation(app, repaint));
  root.querySelector('[data-action="simulate-many"]')?.addEventListener('click', () => runSimulation(app, repaint, 5));
  root.querySelector('[data-action="mark-read"]')?.addEventListener('click', () => {
    markAllRead(app.state);
    repaint();
  });
  root.querySelectorAll('[data-go]').forEach((button) => button.addEventListener('click', () => {
    if (button.dataset.own) app.state.selectedTeamId = app.state.userTeamId;
    app.view = button.dataset.go;
    repaint();
    window.scrollTo(0, 0);
  }));
  root.querySelectorAll('[data-action="inbox-go"]').forEach((button) => {
    button.addEventListener('click', () => {
      app.view = button.dataset.view;
      repaint();
    });
  });
  root.querySelector('[data-action="auto-lineups"]')?.addEventListener('click', () => {
    allTeams(app.state).forEach((team) => {
      team.lineup = autoPickLineup(team, team.tactics.formation);
    });
    repaint();
  });

  root.querySelectorAll('[data-action="team-detail"]').forEach((button) => {
    button.addEventListener('click', () => {
      app.state.selectedTeamId = button.dataset.team;
      app.view = views.teamDetail;
      repaint();
    });
  });

  root.querySelectorAll('[data-action="open-match"]').forEach((button) => {
    button.addEventListener('click', () => {
      app.state.selectedMatchId = button.dataset.match;
      app.view = views.matchDetail;
      repaint();
    });
  });

  root.querySelectorAll('[data-action="foreign-league"]').forEach((button) => {
    button.addEventListener('click', () => {
      app.state.ui.foreignLeague = button.dataset.key;
      app.state.ui.foreignRound = null;
      repaint();
    });
  });
  root.querySelectorAll('[data-action="foreign-round"]').forEach((button) => {
    button.addEventListener('click', () => {
      app.state.ui.foreignRound = Number(button.dataset.idx);
      repaint();
    });
  });

  root.querySelectorAll('[data-action="cal-month"]').forEach((button) => {
    button.addEventListener('click', () => {
      app.state.ui.calendarMonth = Number(button.dataset.idx);
      repaint();
    });
  });

  root.querySelector('[data-action="review-clubs"]')?.addEventListener('click', () => {
    app.state.clubsReviewed = true;
    repaint();
  });

  root.querySelector('[data-action="set-user-team"]')?.addEventListener('click', (event) => {
    app.state.userTeamId = event.currentTarget.dataset.team;
    repaint();
  });

  root.querySelector('[data-action="auto-team-lineup"]')?.addEventListener('click', (event) => {
    const team = getTeamById(app.state, event.currentTarget.dataset.team);
    team.lineup = autoPickLineup(team, team.tactics.formation);
    repaint();
  });

  root.querySelector('[data-action="dismiss-coach"]')?.addEventListener('click', async (event) => {
    const teamId = event.currentTarget.dataset.team;
    if (!(await confirmDialog('¿Confirmas el cese del entrenador?'))) return;
    const result = dismissCoach(app.state, teamId);
    notify(app, 'Entrenadores', result);
    repaint();
  });

  root.querySelectorAll('[data-action="hire-coach"]').forEach((button) => {
    button.addEventListener('click', () => {
      const teamId = button.dataset.team;
      const coachId = button.dataset.coach;
      const result = hireCoach(app.state, teamId, coachId);
      notify(app, 'Entrenadores', result);
      repaint();
    });
  });

  root.querySelector('[data-action="formation"]')?.addEventListener('change', (event) => {
    const team = getTeamById(app.state, event.currentTarget.dataset.team);
    team.tactics.formation = event.target.value;
    team.lineup = autoPickLineup(team, event.target.value);
    repaint();
  });

  root.querySelectorAll('[data-action="team-tab"]').forEach((button) => {
    button.addEventListener('click', () => {
      app.state.ui = app.state.ui || {};
      app.state.ui.teamDetailTab = button.dataset.tab;
      if (button.dataset.tab !== 'lineup') app.state.ui.selectedLineupSlot = null;
      repaint();
    });
  });
  root.querySelectorAll('[data-action="select-slot"]').forEach((button) => {
    button.addEventListener('click', () => {
      app.state.ui = app.state.ui || {};
      app.state.ui.selectedLineupSlot = button.dataset.slot;
      repaint();
    });
  });
  root.querySelectorAll('[data-action="swap-lineup"]').forEach((button) => {
    button.addEventListener('click', () => {
      const team = getTeamById(app.state, button.dataset.team);
      if (!team) return;
      const result = swapLineupPlayer(team, button.dataset.slot, button.dataset.player);
      if (!result.ok) toast(result.message, false);
      repaint();
    });
  });

  root.querySelectorAll('[data-action="player-detail"]').forEach((button) => {
    button.addEventListener('click', () => {
      app.state.ui = app.state.ui || {};
      app.state.ui.selectedPlayerId = button.dataset.player;
      repaint();
    });
  });

  root.querySelector('[data-action="history-season"]')?.addEventListener('change', (event) => {
    app.state.ui = app.state.ui || {};
    app.state.ui.historySeason = Number(event.target.value);
    repaint();
  });

  root.querySelectorAll('[data-action="history-division"]').forEach((button) => {
    button.addEventListener('click', () => {
      app.state.ui = app.state.ui || {};
      app.state.ui.historyDivision = button.dataset.division;
      repaint();
    });
  });

  root.querySelectorAll('[data-action="intl-tab"]').forEach((button) => {
    button.addEventListener('click', () => {
      app.state.ui = app.state.ui || {};
      app.state.ui.internationalTab = button.dataset.tab;
      repaint();
    });
  });

  root.querySelectorAll('[data-action="honours-tab"]').forEach((button) => {
    button.addEventListener('click', () => {
      app.state.ui = app.state.ui || {};
      app.state.ui.honoursTab = button.dataset.tab;
      repaint();
    });
  });

  root.querySelectorAll('[data-action="release-player"]').forEach((button) => {
    button.addEventListener('click', async () => {
      const team = getTeamById(app.state, button.dataset.team);
      const player = team?.squad?.find((item) => item.id === button.dataset.player);
      if (!team || !player) return;
      if (!(await confirmDialog(`¿Dar carta de libertad a ${player.name} ${player.surname}?`))) return;
      const result = releasePlayer(app.state, team.id, player.id);
      notify(app, 'Plantilla', result);
      repaint();
    });
  });

  root.querySelectorAll('[data-action="make-offer"]').forEach((button) => {
    button.addEventListener('click', () => {
      const result = createTransferOffer(
        app.state,
        button.dataset.seller,
        app.state.userTeamId,
        button.dataset.player,
        Number(button.dataset.amount),
      );
      notify(app, 'Mercado', result);
      repaint();
    });
  });

  root.querySelectorAll('[data-action="market-filter"]').forEach((select) => {
    select.addEventListener('change', () => {
      app.state.ui[select.dataset.key] = select.value;
      repaint();
    });
  });

  root.querySelectorAll('[data-action="market-set"]').forEach((button) => {
    button.addEventListener('click', () => {
      app.state.ui[button.dataset.key] = button.dataset.value;
      repaint();
    });
  });

  root.querySelectorAll('[data-action="pay-clause"]').forEach((button) => {
    button.addEventListener('click', async () => {
      if (!(await confirmDialog('¿Pagar la cláusula completa? El club vendedor no puede negarse.'))) return;
      notify(app, 'Mercado', payReleaseClause(app.state, button.dataset.seller, app.state.userTeamId, button.dataset.player));
      repaint();
    });
  });

  root.querySelectorAll('[data-action="renew-contract"]').forEach((button) => {
    button.addEventListener('click', () => {
      notify(app, 'Contratos', renewContract(app.state, button.dataset.team, button.dataset.player, 2));
      repaint();
    });
  });

  root.querySelectorAll('[data-action="youth-keep"], [data-action="youth-sell"]').forEach((button) => {
    button.addEventListener('click', () => {
      const act = button.dataset.action === 'youth-keep' ? keepYouth : sellYouth;
      notify(app, 'Cantera', act(app.state, button.dataset.player));
      repaint();
    });
  });

  root.querySelectorAll('[data-action="scout-report"]').forEach((button) => {
    button.addEventListener('click', () => {
      notify(app, 'Ojeadores', requestScoutReport(app.state, button.dataset.player));
      repaint();
    });
  });

  root.querySelectorAll('[data-action="accept-offer"], [data-action="reject-offer"]').forEach((button) => {
    button.addEventListener('click', () => {
      const decision = button.dataset.action === 'accept-offer' ? 'accept' : 'reject';
      const result = resolveTransferOffer(app.state, button.dataset.offer, decision);
      notify(app, 'Mercado', result);
      repaint();
    });
  });

  root.querySelectorAll('[data-action="accept-sponsor"], [data-action="reject-sponsor"]').forEach((button) => {
    button.addEventListener('click', () => {
      const isAccept = button.dataset.action === 'accept-sponsor';
      const result = isAccept
        ? acceptSponsorOffer(app.state, button.dataset.team, button.dataset.offer)
        : rejectSponsorOffer(app.state, button.dataset.team, button.dataset.offer);
      notify(app, 'Patrocinio', result);
      repaint();
    });
  });
}
