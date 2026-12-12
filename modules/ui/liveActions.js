// Botones del partido en directo.
import { completeLive, findLiveFixture, startLive } from '../engine/liveMatch.js';
import { playUntil, setTactics, setTalk, substitute } from '../engine/matchEngine.js';
import { toast } from './dialogs.js';
import { views } from './nav.js';

export function bindLiveActions({ app, root, repaint }) {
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

  root.querySelectorAll('[data-action="live-play"]').forEach((button) => button.addEventListener('click', () => {
    playUntil(match, Number(button.dataset.until));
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
    const result = completeLive(app.state, app.live);
    app.live = null;
    app.view = views.dashboard;
    toast(`Final: ${result.homeGoals}-${result.awayGoals}. Pulsa «Simular fecha» para jugar el resto de la jornada.`);
    repaint();
  });
}
