import assert from 'node:assert/strict';
import test from 'node:test';
import { deserializeState, serializeState } from '../modules/core/save.js';
import { UI_KEYS } from '../modules/core/state.js';
import { createNewGame } from '../modules/engine/newGame.js';
import { listMarketPlayers } from '../modules/engine/transfers.js';
import { marketView } from '../modules/ui/marketView.js';
import { teamDetailView } from '../modules/ui/teamViews.js';

test('el estado de interfaz no se guarda y al cargar vuelve a sus valores por defecto', () => {
  const state = createNewGame(21);
  state.ui.teamDetailTab = 'economy';
  state.ui.marketPosition = 'DEL';
  state.selectedMatchId = 'x';
  const text = serializeState(state);
  const saved = JSON.parse(text);
  UI_KEYS.forEach((key) => assert.equal(key in saved, false, `${key} no debe guardarse`));
  const loaded = deserializeState(text);
  assert.equal(loaded.ui.teamDetailTab, 'squad');
  assert.equal(loaded.selectedMatchId, null);
  assert.equal(loaded.selectedTeamId, state.userTeamId);
});

test('la pantalla de mercado enseña franjas y no la valoración exacta de los rivales', () => {
  const state = createNewGame(22);
  state.transferWindow = 'summer';
  state.firstDivision.filter((t) => t.id !== state.userTeamId).forEach((t) => t.squad.forEach((p) => { p.contractEndYear = state.year; }));
  const html = marketView(state);
  assert.ok(listMarketPlayers(state).length > 0 && html.includes('data-action="make-offer"'));
  assert.ok(/\d0-\d9/.test(html), 'franja pública');
  const exact = state.firstDivision.flatMap((t) => t.squad).slice(0, 400).filter((p) => html.includes(`<td>${p.overall}</td>`));
  assert.equal(exact.length, 0);
});

test('la ficha de un club rival no muestra atributos ni valoración exacta', () => {
  const state = createNewGame(23);
  const rival = state.firstDivision.find((t) => t.id !== state.userTeamId);
  state.selectedTeamId = rival.id;
  const html = teamDetailView(state);
  assert.equal(html.includes('attr-grid'), false);
  assert.ok(html.includes('scout-block'));
  state.selectedTeamId = state.userTeamId;
  assert.ok(teamDetailView(state).includes('attr-grid'));
});
