import assert from 'node:assert/strict';
import test from 'node:test';
import { allTeams } from '../modules/core/state.js';
import { createNewGame } from '../modules/engine/newGame.js';
import { releasePlayer, renewContract } from '../modules/engine/contracts.js';
import { aiResponseToOffer, createTransferOffer, resolveTransferOffer, setCounterOffer } from '../modules/engine/offers.js';
import { potentialStars, publicTier, requestScoutReport, scoutErrorSd } from '../modules/engine/scouting.js';
import { payReleaseClause } from '../modules/engine/transfers.js';
import { marketValue } from '../modules/engine/valuation.js';
import { newSpanishSizedGame, playSeason } from './helpers.js';

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

function marketSetup(seed = 4) {
  const state = createNewGame(seed);
  state.transferWindow = 'summer';
  const buyer = state.firstDivision.find((t) => t.id === state.userTeamId);
  const seller = state.firstDivision.find((t) => t.id !== state.userTeamId);
  const player = seller.squad.find((p) => p.position === 'MED');
  player.contractEndYear = state.year; // en mercado
  buyer.budget = 500000000;
  return { state, buyer, seller, player };
}

test('valor: sube con la valoración, baja con la edad y con el contrato corto', () => {
  const base = { overall: 78, potential: 78, age: 26, position: 'MED' };
  assert.ok(marketValue({ ...base, overall: 84 }, 3) > marketValue(base, 3));
  assert.ok(marketValue({ ...base, age: 32 }, 3) < marketValue(base, 3));
  assert.ok(marketValue(base, 0) < marketValue(base, 1) && marketValue(base, 1) < marketValue(base, 3));
  assert.ok(marketValue({ ...base, age: 19, potential: 90 }, 3) > marketValue({ ...base, age: 19, potential: 78 }, 3), 'el potencial oculto pesa en los jóvenes');
  assert.ok(marketValue({ ...base, position: 'DEL' }, 3) > marketValue({ ...base, position: 'POR' }, 3));
});

test('ojeadores: el error medido es menor con mejor ojeador y el informe es reproducible con semilla', () => {
  const errors = (quality) => {
    const state = createNewGame(11);
    const user = state.firstDivision.find((t) => t.id === state.userTeamId);
    user.staff.scouting = quality;
    const others = allTeams(state).filter((t) => t.id !== user.id).flatMap((t) => t.squad).slice(0, 60);
    const out = [];
    others.forEach((p) => {
      user.scoutQuota = null;
      const r = requestScoutReport(state, p.id);
      assert.ok(r.ok);
      out.push(Math.abs(user.scoutReports[p.id].overall - p.overall));
    });
    return { mae: mean(out), reports: JSON.stringify(user.scoutReports) };
  };
  const poor = errors(40);
  const good = errors(95);
  assert.ok(good.mae < poor.mae, `bueno ${good.mae.toFixed(2)} vs malo ${poor.mae.toFixed(2)}`);
  assert.ok(good.mae < 2, `ojeador excelente: error medio ${good.mae.toFixed(2)}`);
  assert.ok(poor.mae > 2.5, `ojeador malo: error medio ${poor.mae.toFixed(2)}`);
  assert.equal(errors(40).reports, poor.reports);
  assert.ok(scoutErrorSd(40) > scoutErrorSd(95));
});

test('ojeadores: cupo por temporada, un solo informe por jugador y temporada, y no se informa de los propios', () => {
  const state = createNewGame(12);
  const user = state.firstDivision.find((t) => t.id === state.userTeamId);
  user.staff.scouting = 50;
  const others = allTeams(state).filter((t) => t.id !== user.id).flatMap((t) => t.squad);
  assert.equal(requestScoutReport(state, user.squad[0].id).ok, false);
  assert.ok(requestScoutReport(state, others[0].id).ok);
  assert.equal(requestScoutReport(state, others[0].id).ok, false, 'no se repite el sorteo');
  let done = 1;
  while (requestScoutReport(state, others[done].id).ok) done += 1;
  assert.equal(done, 6 + 5);
  assert.equal(publicTier(78), '70-79');
  assert.ok(potentialStars(95) === 5 && potentialStars(50) === 1);
});

test('oferta: aceptada si llega al precio, contraoferta si se queda cerca, rechazada si es muy baja', () => {
  const { state, buyer, seller, player } = marketSetup();
  const asking = (offer) => aiResponseToOffer(state, offer);
  const mk = (amount) => {
    const r = createTransferOffer(state, seller.id, buyer.id, player.id, amount);
    assert.ok(r.ok, r.message);
    const offer = state.transferOffers[0];
    offer.status = 'pending';
    return offer;
  };
  const high = mk(player.value * 3);
  assert.equal(asking(high).decision, 'accept');
  high.status = 'rejected';
  const mid = mk(player.value * 0.97);
  const res = asking(mid);
  if (res.decision === 'counter') {
    assert.ok(res.counterAmount > mid.amount);
    setCounterOffer(state, mid.id, res.counterAmount);
    const before = buyer.budget;
    const done = resolveTransferOffer(state, mid.id, 'accept');
    assert.ok(done.ok, done.message);
    assert.equal(before - buyer.budget, res.counterAmount);
    assert.ok(buyer.squad.some((p) => p.id === player.id));
  }
  const { state: s2, buyer: b2, seller: sel2, player: p2 } = marketSetup(5);
  createTransferOffer(s2, sel2.id, b2.id, p2.id, Math.round(p2.value * 0.3));
  assert.equal(aiResponseToOffer(s2, s2.transferOffers[0]).decision, 'reject');
});

test('cláusula: el vendedor no puede negarse y el dinero se mueve; sin dinero falla', () => {
  const { state, buyer, seller, player } = marketSetup(6);
  buyer.budget = 5e9;
  const sellerBudget = seller.budget;
  const buyerBudget = buyer.budget;
  const result = payReleaseClause(state, seller.id, buyer.id, player.id);
  assert.ok(result.ok, result.message);
  assert.equal(buyer.budget, buyerBudget - player.clause);
  assert.equal(seller.budget, sellerBudget + player.clause);
  const broke = marketSetup(7);
  broke.buyer.budget = 1000;
  assert.equal(payReleaseClause(broke.state, broke.seller.id, broke.buyer.id, broke.player.id).ok, false);
});

test('renovación: se rechaza si el jugador está descontento y funciona si no', () => {
  const state = createNewGame(8);
  const team = state.firstDivision.find((t) => t.id === state.userTeamId);
  const player = team.squad[3];
  player.contractEndYear = state.year;
  team.budget = 50000000;
  player.morale = 30;
  assert.equal(renewContract(state, team.id, player.id, 2).ok, false);
  player.morale = 80;
  const before = team.budget;
  assert.ok(renewContract(state, team.id, player.id, 2).ok);
  assert.equal(player.contractEndYear, state.year + 2);
  assert.ok(team.budget < before);
  assert.equal(renewContract(state, team.id, player.id, 2).ok, false, 'ya no está en el último año');
  assert.equal(typeof releasePlayer, 'function');
});

test('10 temporadas con 20+22 clubes: ningún presupuesto negativo y plantillas dentro de límites', { timeout: 120000 }, () => {
  const state = newSpanishSizedGame();
  let moves = 0;
  for (let i = 0; i < 10; i += 1) {
    playSeason(state);
    allTeams(state).forEach((t) => {
      assert.ok(t.budget >= 0, `${t.name} con presupuesto negativo en la temporada ${i + 1}`);
      assert.ok(t.squad.length >= 18 && t.squad.length <= 30, `${t.name}: ${t.squad.length} jugadores`);
    });
    moves += Object.values(state.history.transfersBySeason).reduce((n, list) => n + list.filter((m) => m.type === 'transfer').length, 0) > 0 ? 1 : 0;
  }
  assert.ok(moves > 0, 'la IA realiza traspasos');
  const values = allTeams(state).flatMap((t) => t.squad.map((p) => p.value)).sort((a, b) => a - b);
  assert.ok(values[0] >= 150000 && values.at(-1) < 400000000, `rango de valores ${values[0]}–${values.at(-1)}`);
});
