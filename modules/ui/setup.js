// Pantalla de nueva partida: pintado y botones.
import { createNewGame } from '../engine/newGame.js';
import { initializeSeasonStructures } from '../engine/season.js';
import { clubSets, newGameView } from './newGameView.js';
import { views } from './nav.js';
import { clearGame } from './storage.js';

function readFields(app, root) {
  const setup = app.setup;
  setup.manager = document.getElementById('ng-manager').value;
  setup.seed = document.getElementById('ng-seed').value;
  setup.clubId = root.querySelector('input[name="club"]:checked')?.value || setup.clubId;
}

/** Semilla opcional: número tal cual; texto → número reproducible (siempre la misma para el mismo texto). */
function parseSeed(text) {
  const clean = text.trim();
  if (clean === '') return undefined;
  if (Number.isFinite(Number(clean))) return Number(clean);
  return [...clean].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
}

export function paintSetup(app, root, repaint) {
  root.innerHTML = newGameView(app.setup, Boolean(app.state));
  const changeSelect = (key, parse) => (event) => {
    readFields(app, root);
    app.setup[key] = parse(event.target.value);
    app.setup.clubId = `d${app.setup.division}-1`;
    repaint();
  };
  document.getElementById('ng-set').addEventListener('change', changeSelect('set', String));
  document.getElementById('ng-division').addEventListener('change', changeSelect('division', Number));
  root.querySelector('[data-action="cancel-new-game"]')?.addEventListener('click', () => {
    app.setup = null;
    repaint();
  });
  root.querySelector('[data-action="start-game"]').addEventListener('click', () => {
    readFields(app, root);
    const set = clubSets()[app.setup.set];
    clearGame();
    app.state = createNewGame(parseSeed(app.setup.seed), {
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
