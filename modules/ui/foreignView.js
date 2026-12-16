import { EUROPE_LEAGUES } from '../../data/europeClubs.js';
import { spainAsEuropeLeague } from '../../data/countries.js';
import { crestFor } from './bracketView.js';

const ALL = [...EUROPE_LEAGUES, spainAsEuropeLeague()].filter((l) => l.full);

function tableHtml(state, league) {
  const rows = league.table.map((r, i) => `<tr><td>${r.position || i + 1}</td><td><span class="fl-team">${crestFor(state, null, r.teamName, 18)}<span>${r.teamName}</span></span></td><td>${r.played}</td><td><b>${r.points}</b></td><td>${r.wins}</td><td>${r.draws}</td><td>${r.losses}</td><td>${r.gf}</td><td>${r.ga}</td><td>${r.gd}</td></tr>`).join('');
  return `<div class="table-wrap"><table><thead><tr><th>#</th><th>Equipo</th><th>PJ</th><th>Pts</th><th>V</th><th>E</th><th>D</th><th>GF</th><th>GC</th><th>DG</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function roundHtml(state, league, round) {
  const games = league.results[round];
  if (!games) return '<p class="muted">Esta jornada todavía no se ha jugado.</p>';
  return `<div class="fl-games">${games.map(([h, a, hg, ag]) => {
    const home = league.teams[h];
    const away = league.teams[a];
    return `<div class="fl-game"><span class="fl-home">${home.name} ${crestFor(state, null, home.name, 16)}</span><b class="fl-score">${hg} - ${ag}</b><span class="fl-away">${crestFor(state, null, away.name, 16)} ${away.name}</span></div>`;
  }).join('')}</div>`;
}

/** Pantalla «Ligas»: las primeras divisiones extranjeras (nivel ligero, sin jugadores). */
export function foreignLeaguesView(state) {
  const foreign = state.foreign?.leagues;
  const FULL = ALL.filter((l) => !foreign || foreign[l.key]);
  const key = FULL.some((l) => l.key === state.ui.foreignLeague) ? state.ui.foreignLeague : FULL[0].key;
  const meta = FULL.find((l) => l.key === key);
  const league = foreign?.[key];
  const tabs = `<div class="subtabs">${FULL.map((l) => `<button class="subtab ${l.key === key ? 'active' : ''}" data-action="foreign-league" data-key="${l.key}">${l.familyName}</button>`).join('')}</div>`;
  if (!league) return `${tabs}<section class="card"><p class="muted">Las ligas extranjeras empezarán a jugarse con la primera fecha.</p></section>`;

  const last = Math.max(1, league.played);
  const round = Math.min(Math.max(1, state.ui.foreignRound ?? last), league.played || 1);
  const total = (league.teams.length - 1) * 2;
  return `${tabs}<div class="grid">
    <section class="card"><h2>${meta.familyName} · ${meta.country}</h2>
      <p class="muted">Temporada ${state.season} · jornada ${league.played}/${total}. Liga simulada (sin jugadores individuales); su clasificación final decide qué clubes extranjeros juegan Europa.</p>
      ${tableHtml(state, league)}</section>
    <section class="card"><h2>Jornada ${round}</h2>
      <div class="fl-nav"><button data-action="foreign-round" data-idx="${round - 1}" ${round <= 1 ? 'disabled' : ''}>◀</button><button data-action="foreign-round" data-idx="${round + 1}" ${round >= league.played ? 'disabled' : ''}>▶</button></div>
      ${roundHtml(state, league, round)}</section></div>`;
}
