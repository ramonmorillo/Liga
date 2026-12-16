import { CLUBS_DRAFT_SEASON, realFirstDivision, realSecondDivision } from '../../data/clubs.js';
import { firstDivisionTeams } from '../../data/teams.js';
import { secondDivisionTeams } from '../../data/secondDivision.js';
import { COUNTRIES, rawClubsFor } from '../../data/countries.js';
import { crestSvg } from './renderers.js';
import { themeColors } from './theme.js';
import { escapeHtml } from './viewHelpers.js';

export function clubSets(country = 'es') {
  if (country !== 'es') {
    const pack = rawClubsFor(country);
    return { real: { label: `${COUNTRIES[country].firstName} (borrador ${CLUBS_DRAFT_SEASON})`, d1: pack.d1, d2: [], reviewed: false } };
  }
  return {
    real: { label: `Clubes reales (borrador ${CLUBS_DRAFT_SEASON})`, d1: realFirstDivision, d2: realSecondDivision, reviewed: false },
    fictional: { label: 'Clubes ficticios', d1: firstDivisionTeams, d2: secondDivisionTeams, reviewed: true },
  };
}

export function defaultSetup() {
  return { country: 'es', set: 'real', division: 1, clubId: null, manager: '', seed: '' };
}

/** Dificultad orientativa según la fuerza del club dentro de su división (1 = más fácil). */
function challenge(club, list) {
  const rank = [...list].sort((a, b) => b.strength - a.strength).findIndex((c) => c === club) / Math.max(1, list.length - 1);
  if (rank <= 0.25) return { stars: 1, label: 'Favorito' };
  if (rank <= 0.6) return { stars: 2, label: 'Equilibrado' };
  if (rank <= 0.85) return { stars: 3, label: 'Reto' };
  return { stars: 4, label: 'Desafío' };
}

const meter = (label, value, max, text) => `<div class="meter"><span>${label}</span><div class="bar"><div class="bar-fill" style="width:${Math.max(6, Math.min(100, (value / max) * 100))}%"></div></div><b>${text}</b></div>`;

function clubCard(club, id, list, selected) {
  const [c1, c2] = themeColors(club.colors);
  const level = challenge(club, list);
  return `<button class="club-card ${selected ? 'selected' : ''}" data-club="${id}" style="--club:${c1};--club2:${c2}" aria-pressed="${selected}">
    <span class="club-card-crest">${crestSvg({ name: club.name, colors: club.colors, crest: { symbol: club.shortName?.[0] } }, 64)}</span>
    <strong>${escapeHtml(club.name)}</strong>
    <span class="small">${escapeHtml(club.style)} · ${'★'.repeat(level.stars)}${'☆'.repeat(4 - level.stars)} ${level.label}</span>
    ${meter('Prestigio', club.prestige, 90, club.prestige)}
    ${meter('Dinero', club.budget, 130, `${club.budget} M`)}
    ${meter('Plantilla', club.strength - 45, 40, club.strength)}
  </button>`;
}

/** Pantalla previa: «¿Cómo te llamas, mánager?». */
export function managerView(setup) {
  return `<div class="select-screen manager-screen">
    <header class="select-head"><button class="btn" data-action="cancel-new-game">← Volver</button></header>
    <div class="manager-box">
      <p class="title-kicker">Nueva partida</p>
      <h1>¿Cómo te llamas, mánager?</h1>
      <p class="small">Este será tu nombre en el juego: la directiva, la prensa y tu club te llamarán así.</p>
      <label class="manager-field"><span class="small">Tu nombre</span>
        <input id="ng-manager" type="text" maxlength="40" autocomplete="off" placeholder="Por ejemplo: Alex García" value="${escapeHtml(setup.manager)}" /></label>
      <button class="btn cta big" data-action="manager-next" ${setup.manager.trim() ? '' : 'disabled'}>Continuar y elegir club ▶</button>
    </div>
  </div>`;
}

/** Pantalla «Selecciona tu club». */
export function selectClubView(setup, canCancel = false) {
  const country = setup.country || 'es';
  const sets = clubSets(country);
  const current = sets[setup.set] || sets.real;
  const list = setup.division === 1 ? current.d1 : current.d2;
  const chosen = setup.clubId ? list[Number(setup.clubId.split('-')[1]) - 1] : null;
  const cards = list.map((club, idx) => clubCard(club, `d${setup.division}-${idx + 1}`, list, `d${setup.division}-${idx + 1}` === setup.clubId)).join('');
  return `<div class="select-screen">
    <header class="select-head">
      <button class="btn" data-action="cancel-new-game">← Volver</button>
      <div><h1>Selecciona tu club</h1><p class="small">Elige el equipo que vas a dirigir. Prestigio, dinero y plantilla son <strong>estimaciones</strong> del juego, no datos oficiales.</p></div>
    </header>
    <div class="select-tools">
      <div class="segmented" role="tablist">${Object.values(COUNTRIES).map((c) => `<button class="seg ${c.key === country ? 'active' : ''}" data-country="${c.key}">${c.name}</button>`).join('')}</div>
      <div class="segmented" role="tablist">
        <button class="seg ${setup.division === 1 ? 'active' : ''}" data-division="1">${COUNTRIES[country].firstShort} (${current.d1.length})</button>
        ${current.d2.length ? `<button class="seg ${setup.division === 2 ? 'active' : ''}" data-division="2">Segunda (${current.d2.length})</button>` : ''}
      </div>
      ${country === 'es' ? `<label class="small">Clubes <select id="ng-set">${Object.entries(sets).map(([key, item]) => `<option value="${key}" ${key === setup.set ? 'selected' : ''}>${item.label}</option>`).join('')}</select></label>` : '<input type="hidden" id="ng-set" value="real" />'}
    </div>
    ${current.reviewed ? '' : '<p class="review-note">⚠ LISTA PENDIENTE DE REVISIÓN: la composición de las ligas está escrita de memoria y puede no estar al día.</p>'}
    <div class="club-grid">${cards}</div>
    <footer class="select-bar">
      <button class="btn" data-action="edit-manager" title="Cambiar el nombre">🧑‍💼 ${escapeHtml(setup.manager)} ✎</button>
      <details class="advanced"><summary>Opciones avanzadas</summary><label>Semilla (opcional) <input id="ng-seed" type="text" value="${escapeHtml(setup.seed)}" placeholder="vacía = al azar" /></label></details>
      <button class="btn cta" data-action="start-game" ${chosen ? '' : 'disabled'}>${chosen ? `Dirigir al ${escapeHtml(chosen.name)} ▶` : 'Selecciona un club'}</button>
    </footer>
  </div>`;
}

/** Pantalla de inicio. `save` = resumen de la partida guardada o null. */
export function titleView(save) {
  return `<div class="title-screen">
    <div class="title-lights" aria-hidden="true"></div>
    <div class="title-pitch" aria-hidden="true"></div>
    <div class="title-box">
      <p class="title-kicker">RM SPORTS presenta</p>
      <h1 class="title-logo">LIGA<span>MANAGER</span></h1>
      <p class="title-sub">Dirige a tu club. Ficha, entrena, elige tu once y llévalo a la gloria.</p>
      <div class="title-menu">
        ${save ? `<button class="btn cta big" data-action="title-continue">▶ Continuar<small>${escapeHtml(save)}</small></button>` : ''}
        <button class="btn ${save ? '' : 'cta'} big" data-action="title-new">${save ? '🆕 Nueva partida' : '▶ Empezar'}</button>
        <button class="btn big" data-action="title-help">❓ Cómo se juega</button>
      </div>
      <p class="small title-foot">Juego no oficial · sin jugadores reales</p>
    </div>
  </div>`;
}
