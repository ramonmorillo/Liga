import { getTeamById } from '../core/state.js';
import { crestSvg } from './renderers.js';
import { civil, dayNumber, monthName, seasonDates, weekdayMon } from './dates.js';

const stub = (name) => ({ name: name || 'Por sortear', colors: ['#475569', '#94a3b8'] });
const COMP_CLASS = { league: 'c-league', cup: 'c-cup', supercup: 'c-cup' };

function aliveIn(state, key) {
  const t = state.tournaments?.[key];
  if (!t) return false;
  const me = state.userTeamId;
  const rounds = t.rounds || [];
  const lost = rounds.some((r) => (r.matches || []).some((m) => (m.homeTeamId === me || m.awayTeamId === me) && m.winnerId && m.winnerId !== me));
  const inside = (t.participants || []).some((p) => p.id === me);
  return inside && !lost;
}

/** Partidos del usuario por día del calendario: { dayNumber: [fixture] }. */
export function userFixtures(state) {
  const me = state.userTeamId;
  const dates = seasonDates(state);
  const played = new Map();
  Object.values(state.matchArchive || {}).forEach((m) => {
    if (m.season === state.season && (m.homeTeamId === me || m.awayTeamId === me)) played.set(`${m.dateIndex}|${m.competition}|${m.leg || 1}`, m);
  });
  const schedule = [...(state.firstSchedule || []), ...(state.secondSchedule || [])];
  const byDay = {};
  const add = (day, fx) => { (byDay[day] = byDay[day] || []).push(fx); };
  (state.seasonCalendar || []).forEach((ev) => {
    const day = dates.get(ev.dateIndex);
    const m = [...played.values()].find((x) => x.dateIndex === ev.dateIndex && (ev.type === 'league' ? x.competition === 'league' : x.competition === ev.competitionId || x.competition === ev.type));
    if (m) {
      const home = m.homeTeamId === me;
      add(day, { kind: ev.type, label: ev.label, round: ev.round, leg: ev.leg, home, oppName: home ? m.awayName : m.homeName, opp: getTeamById(state, home ? m.awayTeamId : m.homeTeamId) || stub(home ? m.awayName : m.homeName), result: `${m.homeGoals}-${m.awayGoals}`, outcome: m.homeGoals === m.awayGoals ? 'd' : ((m.homeGoals > m.awayGoals) === home ? 'w' : 'l'), matchId: m.id });
    } else if (ev.type === 'league') {
      const pair = schedule.find((s) => s.matchday === ev.matchday)?.matches.find((x) => x.home === me || x.away === me);
      if (!pair) return;
      const home = pair.home === me;
      const opp = getTeamById(state, home ? pair.away : pair.home);
      add(day, { kind: 'league', label: ev.label, round: ev.round, home, oppName: opp?.name, opp: opp || stub(), pending: true });
    } else if (ev.status === 'pending' && aliveIn(state, ev.competitionId)) {
      add(day, { kind: ev.type, label: ev.label, round: ev.round, leg: ev.leg, oppName: 'Rival por sortear', opp: stub(), pending: true, draw: true });
    }
  });
  return byDay;
}

function chip(fx) {
  const cls = `cal-fx ${COMP_CLASS[fx.kind] || 'c-intl'} ${fx.outcome ? `res-${fx.outcome}` : ''}`;
  const side = fx.draw ? '' : `<small>${fx.home ? 'Local' : 'Visit.'}</small>`;
  const body = `${crestSvg(fx.opp, 22)}<span class="cal-opp">${fx.oppName || 'Por sortear'}</span>${side}${fx.result ? `<b>${fx.result}</b>` : ''}`;
  const title = `${fx.label} · ${fx.round || ''}${fx.leg > 1 ? ` (vuelta)` : ''}`;
  return fx.matchId
    ? `<button class="${cls}" title="${title}" data-action="open-match" data-match="${fx.matchId}">${body}</button>`
    : `<div class="${cls}" title="${title}">${body}</div>`;
}

export function calendarView(state) {
  const byDay = userFixtures(state);
  const days = Object.keys(byDay).map(Number).sort((a, b) => a - b);
  if (!days.length) return '<section class="card"><h2>Calendario</h2><p>Aún no hay partidos programados.</p></section>';
  const first = civil(days[0]);
  const startIdx = first.y * 12 + first.m - 1;
  const endC = civil(days[days.length - 1]);
  const endIdx = endC.y * 12 + endC.m - 1;
  const cur = Math.min(endIdx, Math.max(startIdx, state.ui?.calendarMonth ?? nextMonthIdx(state, byDay, startIdx)));
  const y = Math.floor(cur / 12);
  const m = (cur % 12) + 1;
  const lead = weekdayMon(dayNumber(y, m, 1));
  const total = dayNumber(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1) - dayNumber(y, m, 1);
  const cells = [];
  for (let i = 0; i < lead; i += 1) cells.push('<div class="cal-cell empty"></div>');
  for (let d = 1; d <= total; d += 1) {
    const fxs = byDay[dayNumber(y, m, d)] || [];
    cells.push(`<div class="cal-cell ${fxs.length ? 'has' : ''}"><span class="cal-day">${d}</span>${fxs.map(chip).join('')}</div>`);
  }
  const nav = (idx, txt, dis) => `<button class="btn" data-action="cal-month" data-idx="${idx}" ${dis ? 'disabled' : ''}>${txt}</button>`;
  return `<section class="card cal-card">
    <div class="cal-head">${nav(cur - 1, '‹', cur <= startIdx)}<h2>${monthName(m)} ${y}</h2>${nav(cur + 1, '›', cur >= endIdx)}</div>
    <div class="cal-legend"><span class="c-league">Liga</span><span class="c-cup">Copa</span><span class="c-intl">Europa</span><small>Las fechas son orientativas.</small></div>
    <div class="cal-grid">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((w) => `<div class="cal-dow">${w}</div>`).join('')}${cells.join('')}</div>
  </section>`;
}

function nextMonthIdx(state, byDay, fallback) {
  const pending = Object.keys(byDay).map(Number).sort((a, b) => a - b).find((d) => byDay[d].some((f) => f.pending));
  if (pending == null) return fallback;
  const c = civil(pending);
  return c.y * 12 + c.m - 1;
}
