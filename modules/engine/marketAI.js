import { random } from '../core/rng.js';
import { allTeams } from '../core/state.js';
import { aiResponseToOffer, createTransferOffer, pendingOffers, resolveTransferOffer, setCounterOffer } from './offers.js';
import { countNonEu, isNonEu, isPlayerMarketEligible } from './transfers.js';

const PROFILE_TARGETS = {
  gigante: ['DEL', 'MED'],
  cantera: ['MED', 'DEF'],
  modesto: ['DEF', 'MED'],
  defensivo: ['POR', 'DEF'],
  ofensivo: ['DEL', 'MED'],
};
const BUDGET_RESERVE = 3000000; // un club IA nunca deja su caja por debajo de esto al fichar

/**
 * Mercado de la IA: algunos clubes ofertan por un jugador de su perfil y todos los vendedores IA responden.
 * Las ofertas dirigidas al usuario esperan su decisión.
 */
export function runAiTransferWindow(state) {
  allTeams(state).filter((team) => team.id !== state.userTeamId).forEach((buyer) => {
    if (random() > (state.transferWindow === 'summer' ? 0.35 : 0.17)) return;
    const positions = PROFILE_TARGETS[buyer.profile] || ['MED'];
    const targetPosition = positions[Math.floor(random() * positions.length)];
    const market = allTeams(state)
      .filter((seller) => seller.id !== buyer.id && seller.squad.length > 19)
      .flatMap((seller) => seller.squad.map((player) => ({ player, seller })))
      .filter(({ player }) => player.position === targetPosition && isPlayerMarketEligible(player, state.year))
      .sort((a, b) => b.player.potential - a.player.potential) // la IA conoce el potencial real; el usuario necesita ojeadores
      .slice(0, 20);

    const target = market.find(({ player }) => {
      if (countNonEu(buyer) >= 3 && isNonEu(player)) return false;
      return Math.min(player.clause, Math.round(player.value * 1.12)) + BUDGET_RESERVE <= buyer.budget;
    });
    if (!target) return;
    const offered = Math.min(target.player.clause, Math.round(target.player.value * (1.02 + random() * 0.2)));
    createTransferOffer(state, target.seller.id, buyer.id, target.player.id, offered);
  });

  pendingOffers(state)
    .filter((offer) => offer.status === 'pending' && offer.sellerTeamId !== state.userTeamId)
    .forEach((offer) => {
      const { decision, counterAmount } = aiResponseToOffer(state, offer);
      if (decision === 'counter' && offer.buyerTeamId === state.userTeamId) {
        setCounterOffer(state, offer.id, counterAmount);
      } else if (decision === 'counter') { // comprador IA: acepta el precio pedido si le llega el dinero
        setCounterOffer(state, offer.id, counterAmount);
        if (!resolveTransferOffer(state, offer.id, 'accept').ok) resolveTransferOffer(state, offer.id, 'reject');
      } else {
        resolveTransferOffer(state, offer.id, decision === 'accept' ? 'accept' : 'reject');
      }
    });
}
