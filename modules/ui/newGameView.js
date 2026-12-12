import { CLUBS_DRAFT_SEASON, realFirstDivision, realSecondDivision } from '../../data/clubs.js';
import { firstDivisionTeams } from '../../data/teams.js';
import { secondDivisionTeams } from '../../data/secondDivision.js';
import { escapeHtml } from './viewHelpers.js';

export function clubSets() {
  return {
    real: { label: `Clubes reales (borrador ${CLUBS_DRAFT_SEASON}, pendiente de revisión)`, d1: realFirstDivision, d2: realSecondDivision, reviewed: false },
    fictional: { label: 'Clubes ficticios (modo de pruebas)', d1: firstDivisionTeams, d2: secondDivisionTeams, reviewed: true },
  };
}

export function defaultSetup() {
  return { set: 'real', division: 1, clubId: 'd1-1', manager: 'Mánager', seed: '' };
}

function clubRows(list, division, selectedId) {
  return list.map((club, idx) => {
    const id = `d${division}-${idx + 1}`;
    return `<tr>
      <td><input type="radio" name="club" value="${id}" ${id === selectedId ? 'checked' : ''} aria-label="${escapeHtml(club.name)}" /></td>
      <td><span class="swatch" style="background:${club.colors[0]};border:2px solid ${club.colors[1]}"></span> ${escapeHtml(club.name)}</td>
      <td>${club.prestige}</td><td>${club.budget} M</td><td>${club.strength}</td>
    </tr>`;
  }).join('');
}

export function newGameView(setup, canCancel = false) {
  const sets = clubSets();
  const current = sets[setup.set];
  const list = setup.division === 1 ? current.d1 : current.d2;
  return `<section class="card new-game">
    <h2>Nueva partida</h2>
    <p>Elige tu club y empieza. Prestigio, presupuesto y fuerza son <strong>estimaciones</strong> del juego, no datos oficiales.</p>
    <div class="form-row">
      <label>Tu nombre de mánager <input id="ng-manager" type="text" maxlength="40" value="${escapeHtml(setup.manager)}" /></label>
      <label>Clubes <select id="ng-set">${Object.entries(sets).map(([key, item]) => `<option value="${key}" ${key === setup.set ? 'selected' : ''}>${item.label}</option>`).join('')}</select></label>
      <label>División <select id="ng-division"><option value="1" ${setup.division === 1 ? 'selected' : ''}>Primera (${current.d1.length})</option><option value="2" ${setup.division === 2 ? 'selected' : ''}>Segunda (${current.d2.length})</option></select></label>
      <label>Semilla (opcional) <input id="ng-seed" type="text" value="${escapeHtml(setup.seed)}" placeholder="vacía = al azar" /></label>
    </div>
    <table class="table"><thead><tr><th></th><th>Club</th><th>Prestigio</th><th>Presupuesto</th><th>Fuerza</th></tr></thead>
      <tbody id="ng-clubs">${clubRows(list, setup.division, setup.clubId)}</tbody></table>
    ${current.reviewed ? '' : '<p class="review-note">⚠ LISTA PENDIENTE DE REVISIÓN: la composición de las ligas está escrita de memoria y puede no estar al día.</p>'}
    <button class="btn primary" data-action="start-game">Empezar partida</button>
    ${canCancel ? '<button class="btn" data-action="cancel-new-game">Cancelar</button>' : ''}
  </section>`;
}
