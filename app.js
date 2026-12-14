// Entrada del navegador: pantallas (inicio → selección de club → juego), pintado y botones globales.
// Las acciones de cada pantalla están en modules/ui/actions.js.
import { getTeamById } from './modules/core/state.js';
import { unreadCount } from './modules/engine/inbox.js';
import { initializeSeasonStructures } from './modules/engine/season.js';
import { bindViewActions } from './modules/ui/actions.js';
import { installCrestLoader } from './modules/ui/crestLoader.js';
import { confirmDialog, toast } from './modules/ui/dialogs.js';
import { playIntro } from './modules/ui/intro.js';
import { renderNav, views } from './modules/ui/nav.js';
import { defaultSetup, titleView } from './modules/ui/newGameView.js';
import { crestSvg, money } from './modules/ui/renderers.js';
import { render } from './modules/ui/render.js';
import { paintManager, paintSelect } from './modules/ui/setup.js';
import { ensureGame, exportGame, importGame, saveGame } from './modules/ui/storage.js';
import { applyTheme, clearTheme } from './modules/ui/theme.js';

const app = {
  screen: 'title', // 'title' | 'select' | 'game'
  view: views.dashboard,
  state: ensureGame(),
  setup: defaultSetup(),
};
if (app.state) initializeSeasonStructures(app.state);

const screenRoot = document.getElementById('screen-root');
const shell = document.getElementById('game-shell');
const root = document.getElementById('view-root');
const nav = document.getElementById('main-nav');
const el = (id) => document.getElementById(id);

function saveSummary() {
  if (!app.state) return null;
  const team = getTeamById(app.state, app.state.userTeamId);
  return `${team?.name || 'Tu club'} · Temporada ${app.state.season}, fecha ${app.state.currentMatchday}`;
}

function paintHeader() {
  const state = app.state;
  const team = getTeamById(state, state.userTeamId);
  applyTheme(team);
  el('gh-crest').innerHTML = crestSvg(team, 40);
  el('gh-club-name').textContent = team.name;
  el('gh-manager').textContent = `Mánager: ${state.manager?.name || '—'}`;
  el('season-label').textContent = `Temporada ${state.season} · ${state.year}`;
  el('matchday-label').textContent = `Fecha ${state.currentMatchday}/${state.maxMatchday}`;
  el('budget-label').textContent = `💶 ${money(team.budget)}`;
  el('status-label').textContent = state.transferWindow === 'closed' ? '🔒 Mercado cerrado' : '🟢 Mercado abierto';
}

function repaint() {
  const inGame = app.screen === 'game' && app.state;
  shell.hidden = !inGame;
  screenRoot.hidden = Boolean(inGame);
  if (!inGame) {
    clearTheme();
    if (app.screen === 'manager') {
      paintManager(app, screenRoot, repaint);
    } else if (app.screen === 'select' && app.setup.manager) {
      paintSelect(app, screenRoot, repaint);
    } else {
      app.screen = 'title';
      screenRoot.innerHTML = titleView(saveSummary());
    }
    window.scrollTo(0, 0);
    return;
  }
  el('review-banner').hidden = app.state.clubsReviewed !== false;
  paintHeader();
  renderNav(nav, app, (view, own) => {
    if (own) app.state.selectedTeamId = app.state.userTeamId;
    app.view = view;
    repaint();
    window.scrollTo(0, 0);
  }, unreadCount(app.state));
  render(root, app);
  bindViewActions({ app, root, repaint });
  el('save-warning').hidden = saveGame(app.state).ok;
}

// Pantalla de inicio y botones globales (por delegación: se vuelven a pintar muchas veces).
document.addEventListener('click', async (event) => {
  const target = event.target.closest('[data-action^="title-"], [data-app]');
  if (!target) return;
  const action = target.dataset.action || `app-${target.dataset.app}`;
  if (action === 'title-continue') {
    app.screen = 'game';
    app.view = views.dashboard;
    repaint();
  } else if (action === 'title-new' || action === 'app-new') {
    if (action === 'app-new' && !(await confirmDialog('¿Seguro que quieres empezar otra partida? La actual se perderá al elegir club.'))) return;
    app.setup = defaultSetup();
    app.screen = 'manager';
    repaint();
  } else if (action === 'title-help') {
    if (app.state) {
      app.screen = 'game';
      app.view = views.help;
    } else {
      toast('Elige un club y empieza: el Dashboard te guía. La ayuda completa está en «Más → Ayuda».');
      return;
    }
    repaint();
  } else if (action === 'app-menu') {
    app.screen = 'title';
    repaint();
  } else if (action === 'app-export') {
    if (app.state) exportGame(app.state);
  } else if (action === 'app-import') {
    el('import-file').click();
  }
});

el('import-file').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    app.state = await importGame(file);
    initializeSeasonStructures(app.state);
    app.screen = 'game';
    app.view = views.dashboard;
    toast('Partida importada correctamente');
    repaint();
  } catch (error) {
    toast(error.message, false);
  }
  event.target.value = '';
});

installCrestLoader();
repaint();
playIntro();
