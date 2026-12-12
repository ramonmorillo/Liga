import { uid } from '../core/rng.js';
import { getTeamById } from '../core/state.js';
import { askingPrice } from './valuation.js';
import { checkTransfer, completeTransfer, isPlayerMarketEligible, isTransferWindowOpen } from './transfers.js';

// Marca temporal del juego (sin reloj real): temporada*1000 + fecha. Mantiene las partidas reproducibles.
function gameStamp(state) {
  return state.season * 1000 + state.currentMatchday;
}

function ensureOffers(state) {
  if (!Array.isArray(state.transferOffers)) state.transferOffers = [];
}

export function yearsLeftOf(player, state) {
  return Math.max(0, (player.contractEndYear || state.year) - state.year);
}

/** Crea una oferta pendiente. Estados: pending → accepted | rejected | counter (contraoferta del vendedor). */
export function createTransferOffer(state, sellerTeamId, buyerTeamId, playerId, offeredAmount) {
  ensureOffers(state);
  const seller = getTeamById(state, sellerTeamId);
  const buyer = getTeamById(state, buyerTeamId);
  if (!seller || !buyer) return { ok: false, message: 'Equipos no válidos' };
  if (!isTransferWindowOpen(state)) return { ok: false, message: 'Mercado cerrado' };
  if (seller.id === buyer.id) return { ok: false, message: 'No puedes ofertar por tu propio jugador' };

  const player = seller.squad.find((item) => item.id === playerId);
  if (!player) return { ok: false, message: 'Jugador no encontrado' };
  if (!isPlayerMarketEligible(player, state.year)) return { ok: false, message: 'Jugador no está en mercado' };

  const amount = Math.max(1, Math.round(Number(offeredAmount) || Math.round(player.value * 1.05)));
  const problem = checkTransfer(state, seller, buyer, player, amount);
  if (problem) return { ok: false, message: problem };

  const open = state.transferOffers.find((offer) => ['pending', 'counter'].includes(offer.status) && offer.sellerTeamId === seller.id
    && offer.buyerTeamId === buyer.id && offer.playerId === player.id);
  if (open) return { ok: false, message: 'Ya existe una oferta abierta para este jugador y club' };

  state.transferOffers.unshift({
    id: uid(`offer-${state.season}-${state.currentMatchday}-${seller.id}-${buyer.id}-${player.id}`),
    season: state.season,
    matchday: state.currentMatchday,
    status: 'pending',
    sellerTeamId: seller.id,
    sellerTeamName: seller.name,
    buyerTeamId: buyer.id,
    buyerTeamName: buyer.name,
    playerId: player.id,
    playerName: `${player.name} ${player.surname}`,
    playerPosition: player.position,
    playerAge: player.age,
    playerValue: player.value,
    playerContractEndYear: player.contractEndYear,
    amount,
    counterAmount: null,
    createdAt: gameStamp(state),
    resolvedAt: null,
  });
  state.transferOffers = state.transferOffers.slice(0, 400);
  return { ok: true, message: `Oferta enviada por €${amount.toLocaleString('es-ES')}` };
}

/** Respuesta de un club IA a una oferta: acepta, contraoferta (pide su precio) o rechaza. */
export function aiResponseToOffer(state, offer) {
  const seller = getTeamById(state, offer.sellerTeamId);
  const player = seller?.squad.find((item) => item.id === offer.playerId);
  if (!player) return { decision: 'reject' };
  const asking = askingPrice(player, yearsLeftOf(player, state));
  if (offer.amount >= asking) return { decision: 'accept' };
  if (offer.amount >= asking * 0.85) return { decision: 'counter', counterAmount: asking };
  return { decision: 'reject' };
}

/** `accept` ejecuta la oferta (el vendedor acepta, o el comprador acepta la contraoferta). */
export function resolveTransferOffer(state, offerId, decision = 'reject') {
  ensureOffers(state);
  const offer = state.transferOffers.find((item) => item.id === offerId);
  if (!offer) return { ok: false, message: 'Oferta no encontrada' };
  if (!['pending', 'counter'].includes(offer.status)) return { ok: false, message: 'La oferta ya fue resuelta' };

  if (decision === 'accept') {
    const price = offer.status === 'counter' ? offer.counterAmount : offer.amount;
    const result = completeTransfer(state, offer.sellerTeamId, offer.buyerTeamId, offer.playerId, price);
    if (!result.ok) return result;
    offer.status = 'accepted';
    offer.amount = price;
    offer.resolvedAt = gameStamp(state);
    return { ok: true, message: result.message };
  }
  offer.status = 'rejected';
  offer.resolvedAt = gameStamp(state);
  return { ok: true, message: 'Oferta rechazada' };
}

/** Marca la oferta como contraoferta del club vendedor (la IA responde sin cerrar el trato). */
export function setCounterOffer(state, offerId, counterAmount) {
  const offer = state.transferOffers.find((item) => item.id === offerId);
  if (!offer || offer.status !== 'pending') return;
  offer.status = 'counter';
  offer.counterAmount = counterAmount;
}

export function getTeamOffers(state, teamId) {
  ensureOffers(state);
  return state.transferOffers.filter((offer) => offer.sellerTeamId === teamId);
}

/** Ofertas abiertas de las que es comprador el club indicado (para mostrar contraofertas al usuario). */
export function pendingOffers(state) {
  ensureOffers(state);
  return state.transferOffers.filter((offer) => ['pending', 'counter'].includes(offer.status));
}
