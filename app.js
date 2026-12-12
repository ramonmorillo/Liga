// Entrada del navegador: estado de la app, pintado y botones globales. Las acciones de cada pantalla están en modules/ui/actions.js.
import { unreadCount } from './modules/engine/inbox.js';
import { initializeSeasonStructures } from './modules/engine/season.js';
import { bindViewActions } from './modules/ui/actions.js';
import { confirmDialog, toast } from './modules/ui/dialogs.js';
import { playIntro } from './modules/ui/intro.js';
import { renderNav, views } from './modules/ui/nav.js';
import { defaultSetup } from './modules/ui/newGameView.js';
import { render } from './modules/ui/render.js';
import { paintSetup } from './modules/ui/setup.js';
import { ensureGame, exportGame, importGame, saveGame } from './modules/ui/storage.js';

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

function repaint() {
  if (app.setup) {
    seasonLabel.textContent = 'Nueva partida';
    matchdayLabel.textContent = '';
    statusLabel.textContent = '';
    nav.innerHTML = '';
    reviewBanner.hidden = true;
    paintSetup(app, root, repaint);
    return;
  }
  reviewBanner.hidden = app.state.clubsReviewed !== false;
  seasonLabel.textContent = `Temporada ${app.state.season} · Año ${app.state.year}`;
  matchdayLabel.textContent = `Fecha ${app.state.currentMatchday}/${app.state.maxMatchday}`;
  statusLabel.textContent = `Mánager: ${app.state.manager?.name || '—'} · Mercado: ${app.state.transferWindow}`;

  renderNav(nav, app.view, (view) => {
    app.view = view;
    repaint();
  }, unreadCount(app.state));

  render(root, app);
  bindViewActions({ app, root, repaint });
  const saved = saveGame(app.state);
  saveWarning.hidden = saved.ok;
}

document.getElementById('btn-new-game').addEventListener('click', async () => {
  if (app.state && !(await confirmDialog('¿Seguro que quieres empezar otra partida? La actual se perderá al elegir club.'))) return;
  app.setup = defaultSetup();
  repaint();
});

document.getElementById('btn-export').addEventListener('click', () => {
  if (app.state) exportGame(app.state);
});
document.getElementById('import-file').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    app.state = await importGame(file);
    app.setup = null;
    initializeSeasonStructures(app.state);
    toast('Partida importada correctamente');
    repaint();
  } catch (error) {
    toast(error.message, false);
  }
  event.target.value = '';
});

repaint(); // la partida se pinta debajo mientras suena la intro
playIntro();
