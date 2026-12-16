// Pantallas de inicio y de selección de club.
import { createNewGame } from '../engine/newGame.js';
import { initializeSeasonStructures } from '../engine/season.js';
import { clubSets, managerView, selectClubView } from './newGameView.js';
import { views } from './nav.js';
import { clearGame } from './storage.js';

function readFields(app) {
  app.setup.seed = document.getElementById('ng-seed')?.value ?? app.setup.seed;
}

/** Semilla opcional: número tal cual; texto → número reproducible (siempre la misma para el mismo texto). */
function parseSeed(text) {
  const clean = text.trim();
  if (clean === '') return undefined;
  if (Number.isFinite(Number(clean))) return Number(clean);
  return [...clean].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
}

export function paintManager(app, root, repaint) {
  root.innerHTML = managerView(app.setup);
  const input = document.getElementById('ng-manager');
  const next = root.querySelector('[data-action="manager-next"]');
  const go = () => {
    app.setup.manager = input.value.trim().slice(0, 40);
    if (!app.setup.manager) return;
    app.screen = 'select';
    repaint();
  };
  input.addEventListener('input', () => { next.disabled = !input.value.trim(); });
  input.addEventListener('keydown', (event) => { if (event.key === 'Enter') go(); });
  next.addEventListener('click', go);
  root.querySelector('[data-action="cancel-new-game"]').addEventListener('click', () => {
    app.screen = 'title';
    repaint();
  });
  input.focus();
}

export function paintSelect(app, root, repaint) {
  root.innerHTML = selectClubView(app.setup, Boolean(app.state));
  root.querySelector('[data-action="cancel-new-game"]').addEventListener('click', () => {
    app.screen = 'title';
    repaint();
  });
  root.querySelector('[data-action="edit-manager"]').addEventListener('click', () => {
    readFields(app);
    app.screen = 'manager';
    repaint();
  });
  root.querySelectorAll('[data-country]').forEach((button) => button.addEventListener('click', () => {
    readFields(app);
    app.setup.country = button.dataset.country;
    app.setup.set = 'real';
    app.setup.division = 1;
    app.setup.clubId = null;
    repaint();
  }));
  root.querySelectorAll('[data-division]').forEach((button) => button.addEventListener('click', () => {
    readFields(app);
    app.setup.division = Number(button.dataset.division);
    app.setup.clubId = null;
    repaint();
  }));
  document.getElementById('ng-set').addEventListener('change', (event) => {
    readFields(app);
    app.setup.set = event.target.value;
    app.setup.clubId = null;
    repaint();
  });
  const startButton = root.querySelector('[data-action="start-game"]');
  root.querySelectorAll('.club-card').forEach((card) => card.addEventListener('click', () => {
    app.setup.clubId = card.dataset.club;
    root.querySelectorAll('.club-card').forEach((other) => {
      other.classList.toggle('selected', other === card);
      other.setAttribute('aria-pressed', String(other === card));
    });
    startButton.disabled = false;
    startButton.textContent = `Dirigir al ${card.querySelector('strong').textContent} ▶`;
  }));
  startButton.addEventListener('click', () => {
    readFields(app);
    if (!app.setup.clubId) return;
    const set = clubSets(app.setup.country)[app.setup.set];
    clearGame();
    app.state = createNewGame(parseSeed(app.setup.seed), {
      firstDivisionTeams: set.d1,
      secondDivisionTeams: set.d2,
      country: app.setup.country || 'es',
      userTeamId: app.setup.clubId,
      managerName: app.setup.manager,
      clubsReviewed: set.reviewed,
    });
    initializeSeasonStructures(app.state);
    app.screen = 'game';
    app.view = views.dashboard;
    repaint();
  });
}
