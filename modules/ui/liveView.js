import { eventText } from '../engine/narration.js';
import { TACTIC_LABELS, TACTIC_OPTIONS } from '../engine/tactics.js';
import { matchEventIcon, teamBadge } from './renderers.js';
import { escapeHtml } from './viewHelpers.js';

function statsRows(m) {
  const [h, a] = m.sides;
  const ball = Math.max(1, h.ball + a.ball);
  const row = (label, x, y) => `<tr><td>${x}</td><th>${label}</th><td>${y}</td></tr>`;
  return [
    row('Posesión', `${Math.round((100 * h.ball) / ball)}%`, `${100 - Math.round((100 * h.ball) / ball)}%`),
    row('Tiros', h.shots, a.shots),
    row('A puerta', h.sot, a.sot),
    row('xG (ocasiones)', h.xg.toFixed(2), a.xg.toFixed(2)),
    row('Cambios', `${h.subs}/5`, `${a.subs}/5`),
  ].join('');
}

function controls(live) {
  const { match, fixture } = live;
  const me = match.sides[fixture.userSide];
  const options = (list, current) => list.map((value) => `<option value="${value}" ${value === current ? 'selected' : ''}>${value}</option>`).join('');
  const tactics = Object.keys(TACTIC_OPTIONS).map((key) => `<label>${TACTIC_LABELS[key]}
      <select data-action="live-tactic" data-key="${key}">${options(TACTIC_OPTIONS[key], me.tactics[key])}</select></label>`).join('');
  const playerOptions = me.players.map((p) => `<option value="${p.id}">${escapeHtml(p.surname)} (${p.specificPosition || p.position} · ${p.overall})</option>`).join('');
  const benchOptions = me.bench.map((p) => `<option value="${p.id}">${escapeHtml(p.surname)} (${p.specificPosition || p.position} · ${p.overall})</option>`).join('');
  const talk = match.minute >= 45 && match.minute < 60
    ? `<div class="live-talk"><strong>Charla del descanso:</strong>
        <button class="btn" data-action="live-talk" data-kind="exigir">Exigir más</button>
        <button class="btn" data-action="live-talk" data-kind="elogiar">Elogiar</button>
        <button class="btn" data-action="live-talk" data-kind="calma">Pedir calma</button></div>`
    : '';
  return `<div class="form-row">${tactics}</div>
    <div class="form-row">
      <label>Sale <select id="live-out">${playerOptions}</select></label>
      <label>Entra <select id="live-in">${benchOptions}</select></label>
      <button class="btn" data-action="live-sub" ${me.subs >= 5 || !me.bench.length ? 'disabled' : ''}>Hacer cambio</button>
    </div>${talk}`;
}

function bannerText(e) {
  if (e.type === 'penalty') return `🎯 ¡PENALTI MARCADO! ${escapeHtml(e.playerName)}`;
  if (e.type === 'ownGoal') return `🙈 ¡AUTOGOL! ${escapeHtml(e.playerName)}`;
  if (e.type === 'red') return `🟥 ¡ROJA! ${escapeHtml(e.playerName)}`;
  if (e.type === 'penaltyMiss') return `❌ ¡PENALTI FALLADO! ${escapeHtml(e.playerName)}`;
  return `⚽ ¡GOOOL! ${escapeHtml(e.playerName)}`;
}

export function liveView(app) {
  const live = app.live;
  if (!live) return '';
  const { match, homeTeam, awayTeam } = live;
  const [h, a] = match.sides;
  const finished = match.minute >= 90;
  const log = [...match.events].reverse().map((e) => `<li class="ev t-${e.type} ${e.side}"><span class="m">${e.minute}'</span>${matchEventIcon(e.type)}<span>${escapeHtml(eventText(e))}</span></li>`).join('') || '<li>Sin incidencias todavía.</li>';
  const flash = app.live.banner ? `<div class="live-flash ${app.live.banner.type}" key="${app.live.banner.minute}">${bannerText(app.live.banner)}</div>` : '';
  const marks = match.events.filter((e) => ['goal', 'penalty', 'ownGoal', 'red'].includes(e.type)).map((e) => `<i class="mk ${e.type} ${e.side}" style="left:${Math.min(100, (parseInt(e.minute, 10) / 90) * 100)}%">${e.type === 'red' ? '🟥' : '⚽'}</i>`).join('');
  const watching = Boolean(app.liveTimer);
  const play = finished
    ? '<button class="btn primary" data-action="live-finish">Finalizar y continuar</button>'
    : `<button class="btn cta" data-action="live-watch">${watching ? '⏸ Pausa' : '▶ Ver partido'}</button>
       <button class="btn" data-action="live-play" data-until="${Math.min(90, match.minute + 10)}">+10'</button>
       <button class="btn" data-action="live-play" data-until="45" ${match.minute >= 45 ? 'disabled' : ''}>Hasta el descanso</button>
       <button class="btn primary" data-action="live-play" data-until="90">Hasta el final</button>`;
  return `<section class="card live-match">
    <h2 class="match-title">${teamBadge(homeTeam, 'home')} <span class="hero-score">${h.goals} - ${a.goals}</span> ${teamBadge(awayTeam, 'away')}</h2>
    <div class="live-clock"><div class="live-bar"><b style="width:${(Math.min(90, match.minute) / 90) * 100}%"></b>${marks}</div><span>${match.minute}'</span></div>
    ${flash}
    <p class="small">Liga · Fecha ${live.fixture.matchday}${watching ? ' · retransmisión en curso' : ''}</p>
    <div>${play}</div>
    <table class="table live-stats"><tbody>${statsRows(match)}</tbody></table>
    ${finished ? '' : controls(live)}
    <h3>Incidencias</h3><ul class="timeline">${log}</ul>
  </section>`;
}
