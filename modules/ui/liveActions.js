// Botones del partido en directo.
import { completeLive, findLiveFixture, startLive } from '../engine/liveMatch.js';
import { playUntil, setTactics, setTalk, substitute } from '../engine/matchEngine.js';
import { toast } from './dialogs.js';
import { views } from './nav.js';

const KEY = new Set(['goal', 'penalty', 'ownGoal', 'red', 'penaltyMiss']);

function stopWatch(app) {
  clearTimeout(app.liveTimer);
  app.liveTimer = null;
}

// Retransmisión: avanza 2 minutos cada vez y se detiene un momento cuando hay una jugada importante.
function watchStep(app, repaint) {
  if (!app.live || app.view !== views.live || app.live.match.minute >= 90) { stopWatch(app); if (app.live) repaint(); return; }
  const { match } = app.live;
  const before = match.events.length;
  playUntil(match, Math.min(90, match.minute + 2));
  const fresh = match.events.slice(before).filter((e) => KEY.has(e.type));
  app.live.banner = fresh.length ? fresh.at(-1) : null;
  repaint();
  app.liveTimer = setTimeout(() => watchStep(app, repaint), fresh.length ? 2200 : 450);
}

export function bindLiveActions({ app, root, repaint }) {
  if (app.view !== views.live) stopWatch(app);
  root.querySelector('[data-action="live-start"]')?.addEventListener('click', () => {
    const fixture = findLiveFixture(app.state);
    if (!fixture) {
      toast('Este club no juega liga en esta fecha.', false);
      return;
    }
    app.live = startLive(app.state, fixture);
    app.view = views.live;
    repaint();
  });
  if (!app.live) return;
  const { match, fixture } = app.live;

  root.querySelector('[data-action="live-watch"]')?.addEventListener('click', () => {
    if (app.liveTimer) { stopWatch(app); repaint(); return; }
    app.liveTimer = setTimeout(() => watchStep(app, repaint), 50);
    repaint();
  });
  root.querySelectorAll('[data-action="live-play"]').forEach((button) => button.addEventListener('click', () => {
    stopWatch(app);
    playUntil(match, Number(button.dataset.until));
    app.live.banner = null;
    repaint();
  }));
  root.querySelectorAll('[data-action="live-tactic"]').forEach((select) => select.addEventListener('change', () => {
    setTactics(match, fixture.userSide, { [select.dataset.key]: select.value });
    repaint();
  }));
  root.querySelector('[data-action="live-sub"]')?.addEventListener('click', () => {
    const result = substitute(match, fixture.userSide, document.getElementById('live-out').value, document.getElementById('live-in').value);
    toast(result.message, result.ok);
    repaint();
  });
  root.querySelectorAll('[data-action="live-talk"]').forEach((button) => button.addEventListener('click', () => {
    setTalk(match, fixture.userSide, button.dataset.kind);
    toast('El equipo ha escuchado tu charla.');
    repaint();
  }));
  root.querySelector('[data-action="live-finish"]')?.addEventListener('click', () => {
    stopWatch(app);
    const result = completeLive(app.state, app.live);
    app.live = null;
    app.view = views.dashboard;
    toast(`Final: ${result.homeGoals}-${result.awayGoals}. Pulsa «Simular fecha» para jugar el resto de la jornada.`);
    repaint();
  });
}
