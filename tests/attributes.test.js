import assert from 'node:assert/strict';
import test from 'node:test';
import { realFirstDivision, realSecondDivision } from '../data/clubs.js';
import { ATTRIBUTES, overallFromAttrs, positionRating } from '../modules/engine/attributes.js';
import { createNewGame } from '../modules/engine/newGame.js';

const state = createNewGame(7, { firstDivisionTeams: realFirstDivision, secondDivisionTeams: realSecondDivision });
const teams = [...state.firstDivision, ...state.secondDivision];
const players = teams.flatMap((team) => team.squad);
const idx = (key) => ATTRIBUTES.findIndex((a) => a.key === key);
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

function spearman(xs, ys) {
  const rank = (arr) => arr.map((v) => 1 + arr.filter((w) => w < v).length + (arr.filter((w) => w === v).length - 1) / 2);
  const rx = rank(xs);
  const ry = rank(ys);
  const mx = mean(rx);
  const my = mean(ry);
  const cov = rx.reduce((a, v, i) => a + (v - mx) * (ry[i] - my), 0);
  return cov / Math.sqrt(rx.reduce((a, v) => a + (v - mx) ** 2, 0) * ry.reduce((a, v) => a + (v - my) ** 2, 0));
}

test('todos los atributos están en [1, 20], son enteros y hay uno por cada definición', () => {
  assert.equal(ATTRIBUTES.length, 24);
  for (const p of players) {
    assert.equal(p.attrs.length, ATTRIBUTES.length);
    p.attrs.forEach((v) => assert.ok(Number.isInteger(v) && v >= 1 && v <= 20, `${p.id}: ${v}`));
  }
});

test('overall es el valor derivado de los atributos y la posición específica', () => {
  for (const p of players) assert.equal(p.overall, overallFromAttrs(p.attrs, p.specificPosition), p.id);
  assert.ok(Math.min(...players.map((p) => p.overall)) >= 35);
  assert.ok(Math.max(...players.map((p) => p.overall)) <= 100);
});

test('la calidad media de la plantilla es coherente con el prestigio del club (Spearman ≥ 0,9)', () => {
  const rho = spearman(teams.map((t) => t.prestige), teams.map((t) => mean(t.squad.map((p) => p.overall))));
  assert.ok(rho >= 0.9, `rho = ${rho.toFixed(3)}`);
});

test('los perfiles de atributos distinguen las posiciones', () => {
  const by = (pos) => players.filter((p) => p.specificPosition === pos);
  const avg = (pos, key) => mean(by(pos).map((p) => p.attrs[idx(key)]));
  assert.ok(avg('DC', 'fin') > avg('DFC', 'fin') + 3);
  assert.ok(avg('DFC', 'mar') > avg('DC', 'mar') + 3);
  assert.ok(avg('POR', 'ref') > avg('DC', 'ref') + 8);
  assert.ok(avg('EI', 'vel') > avg('DFC', 'vel') + 1);
});

test('un jugador rinde más en su posición que fuera de ella', () => {
  const striker = players.find((p) => p.specificPosition === 'DC');
  assert.ok(positionRating(striker.attrs, 'DC') > positionRating(striker.attrs, 'DFC'));
  const keeper = players.find((p) => p.specificPosition === 'POR');
  assert.ok(positionRating(keeper.attrs, 'POR') > positionRating(keeper.attrs, 'DC') + 3);
});

test('ninguna vista de jugador muestra el potencial oculto', async () => {
  const { teamDetailView } = await import('../modules/ui/teamViews.js');
  const { playerCardView } = await import('../modules/ui/playerCard.js');
  const { buildPlayerStatusBadge } = await import('../modules/engine/playerStatus.js');
  state.selectedTeamId = state.userTeamId;
  for (const tab of ['squad', 'lineup', 'economy', 'offers']) {
    state.ui.teamDetailTab = tab;
    const html = teamDetailView(state);
    assert.doesNotMatch(html, />Pot</, `pestaña ${tab}`);
    assert.doesNotMatch(html, /Pot \d/, `pestaña ${tab}`);
  }
  const player = state.firstDivision[0].squad[10];
  player.potential = 987; // valor imposible: si aparece en pantalla, se detecta
  const card = playerCardView(state, player, buildPlayerStatusBadge(player));
  assert.ok(card.includes(player.surname));
  assert.ok(!card.includes('987'));
});
