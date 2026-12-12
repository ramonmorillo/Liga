import { allTeams, getTeamById } from './modules/core/state.js';
import { dismissCoach, hireCoach } from './modules/engine/coaches.js';
import { autoPickLineup, swapLineupPlayer } from './modules/engine/lineups.js';
import { createNewGame } from './modules/engine/newGame.js';
import { clubSets, defaultSetup, newGameView } from './modules/ui/newGameView.js';
import { initializeSeasonStructures, simulateMatchday } from './modules/engine/season.js';
import { acceptSponsorOffer, rejectSponsorOffer } from './modules/engine/sponsorships.js';
import { createTransferOffer, releasePlayer, resolveTransferOffer } from './modules/engine/transfers.js';
import { renderNav, views } from './modules/ui/nav.js';
import { render } from './modules/ui/render.js';
import { clearGame, ensureGame, exportGame, importGame, saveGame } from './modules/ui/storage.js';

const app = {
  view: views.dashboard,
  state: ensureGame(),
  setup: null, // pantalla de nueva partida (no se guarda)
};

if (app.state) initializeSeasonStructures(app.state);
else app.setup = defaultSetup();

const root = document.getElementById('view-root');
const nav = document.getElementById('main-nav');
const seasonLabel = document.getElementById('season-label');
const matchdayLabel = document.getElementById('matchday-label');
const statusLabel = document.getElementById('status-label');
const saveWarning = document.getElementById('save-warning');
const reviewBanner = document.getElementById('review-banner');

function repaintSetup() {
  seasonLabel.textContent = 'Nueva partida';
  matchdayLabel.textContent = '';
  statusLabel.textContent = '';
  nav.innerHTML = '';
  reviewBanner.hidden = true;
  root.innerHTML = newGameView(app.setup, Boolean(app.state));
  bindSetupActions();
}

function readSetupFields() {
  const setup = app.setup;
  setup.manager = document.getElementById('ng-manager').value;
  setup.seed = document.getElementById('ng-seed').value;
  setup.clubId = root.querySelector('input[name="club"]:checked')?.value || setup.clubId;
}

function bindSetupActions() {
  document.getElementById('ng-set').addEventListener('change', (event) => {
    readSetupFields();
    app.setup.set = event.target.value;
    app.setup.clubId = `d${app.setup.division}-1`;
    repaint();
  });
  document.getElementById('ng-division').addEventListener('change', (event) => {
    readSetupFields();
    app.setup.division = Number(event.target.value);
    app.setup.clubId = `d${app.setup.division}-1`;
    repaint();
  });
  root.querySelector('[data-action="cancel-new-game"]')?.addEventListener('click', () => {
    app.setup = null;
    repaint();
  });
  root.querySelector('[data-action="start-game"]').addEventListener('click', () => {
    readSetupFields();
    const set = clubSets()[app.setup.set];
    const seedText = app.setup.seed.trim();
    const seed = seedText === '' ? undefined : (Number.isFinite(Number(seedText)) ? Number(seedText) : [...seedText].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7));
    clearGame();
    app.state = createNewGame(seed, {
      firstDivisionTeams: set.d1,
      secondDivisionTeams: set.d2,
      userTeamId: app.setup.clubId,
      managerName: app.setup.manager,
      clubsReviewed: set.reviewed,
    });
    initializeSeasonStructures(app.state);
    app.setup = null;
    app.view = views.dashboard;
    repaint();
  });
}

function repaint() {
  if (app.setup) {
    repaintSetup();
    return;
  }
  reviewBanner.hidden = app.state.clubsReviewed !== false;
  seasonLabel.textContent = `Temporada ${app.state.season} · Año ${app.state.year}`;
  matchdayLabel.textContent = `Fecha ${app.state.currentMatchday}/${app.state.maxMatchday}`;
  statusLabel.textContent = `Mánager: ${app.state.manager?.name || '—'} · Mercado: ${app.state.transferWindow}`;

  renderNav(nav, app.view, (view) => {
    app.view = view;
    repaint();
  });

  render(root, app);
  bindViewActions();
  const saved = saveGame(app.state);
  saveWarning.hidden = saved.ok;
}

function runSimulation() {
  const output = simulateMatchday(app.state);
  if (output.done) app.view = views.endSeason;
  else app.view = views.calendar;
  alert(output.summary ? `${output.message}. Partido destacado: ${output.summary.bigMatch}` : output.message);
  repaint();
}

function bindViewActions() {
  root.querySelector('[data-action="simulate"]')?.addEventListener('click', runSimulation);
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

  root.querySelectorAll('[data-action="calendar-week"]').forEach((button) => {
    button.addEventListener('click', () => {
      app.state.selectedCalendarWeek = Number(button.dataset.week);
      app.view = views.calendar;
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

  root.querySelector('[data-action="dismiss-coach"]')?.addEventListener('click', (event) => {
    const teamId = event.currentTarget.dataset.team;
    if (!confirm('¿Confirmas el cese del entrenador?')) return;
    const result = dismissCoach(app.state, teamId);
    alert(result.message);
    repaint();
  });

  root.querySelectorAll('[data-action="hire-coach"]').forEach((button) => {
    button.addEventListener('click', () => {
      const teamId = button.dataset.team;
      const coachId = button.dataset.coach;
      const result = hireCoach(app.state, teamId, coachId);
      alert(result.message);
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
      if (!result.ok) alert(result.message);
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
    button.addEventListener('click', () => {
      const team = getTeamById(app.state, button.dataset.team);
      const player = team?.squad?.find((item) => item.id === button.dataset.player);
      if (!team || !player) return;
      if (!confirm(`¿Dar carta de libertad a ${player.name} ${player.surname}?`)) return;
      const result = releasePlayer(app.state, team.id, player.id);
      alert(result.message);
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
      alert(result.message);
      repaint();
    });
  });

  root.querySelectorAll('[data-action="accept-offer"], [data-action="reject-offer"]').forEach((button) => {
    button.addEventListener('click', () => {
      const decision = button.dataset.action === 'accept-offer' ? 'accept' : 'reject';
      const result = resolveTransferOffer(app.state, button.dataset.offer, decision);
      alert(result.message);
      repaint();
    });
  });

  root.querySelectorAll('[data-action="accept-sponsor"], [data-action="reject-sponsor"]').forEach((button) => {
    button.addEventListener('click', () => {
      const isAccept = button.dataset.action === 'accept-sponsor';
      const result = isAccept
        ? acceptSponsorOffer(app.state, button.dataset.team, button.dataset.offer)
        : rejectSponsorOffer(app.state, button.dataset.team, button.dataset.offer);
      alert(result.message);
      repaint();
    });
  });
}

document.getElementById('btn-new-game').addEventListener('click', () => {
  if (app.state && !confirm('¿Seguro que quieres empezar otra partida? La actual se perderá al elegir club.')) return;
  app.setup = defaultSetup();
  repaint();
});

document.getElementById('btn-export').addEventListener('click', () => { if (app.state) exportGame(app.state); });
document.getElementById('import-file').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    app.state = await importGame(file);
    app.setup = null;
    initializeSeasonStructures(app.state);
    if (app.view === 'market') app.view = views.teams;
    alert('Partida importada correctamente');
    repaint();
  } catch (error) {
    alert(error.message);
  }
  event.target.value = '';
});

repaint();
