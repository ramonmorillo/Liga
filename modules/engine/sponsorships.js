import { levelBudget } from './valuation.js';
import { pick, random, uid } from '../core/rng.js';
import { allTeams, getTeamById } from '../core/state.js';
import { registerFinancialEvent } from './finance.js';
import { addNews } from './news.js';

const SPONSOR_NAMES = [
  'NovaCola', 'IberiaTech', 'Solarix', 'MetroBank', 'AeroPulse', 'KronoWear',
  'Triton Mobile', 'VitaPro', 'NexoCloud', 'Altamar Seguros', 'Lynx Energy', 'Orbital Foods',
];

export function ensureSponsorshipState(state) {
  state.sponsorshipMarket = state.sponsorshipMarket || { offers: [], lastSeasonGenerated: 0 };
  allTeams(state).forEach((team) => {
    team.sponsorship = team.sponsorship || { offers: [], contracts: [], activeContractId: null, currentSponsor: null };
    team.sponsorship.offers = Array.isArray(team.sponsorship.offers) ? team.sponsorship.offers : [];
    team.sponsorship.contracts = Array.isArray(team.sponsorship.contracts) ? team.sponsorship.contracts : [];
  });
}

function createSponsorOffer(state, team) {
  const sponsor = pick(SPONSOR_NAMES);
  const years = random() < 0.42 ? 1 : random() < 0.75 ? 2 : 3;
  const amount = Math.round(levelBudget(team.strength) * 0.16 * (0.85 + random() * 0.5)); // patrocinio ≈ 16 % del nivel económico del club
  const offer = {
    id: uid(`sponsor-${state.season}-${team.id}`),
    teamId: team.id,
    sponsor,
    amount,
    seasons: years,
    startSeason: state.season,
    status: 'pending',
  };
  team.sponsorship.offers.unshift(offer);
  state.sponsorshipMarket.offers.unshift(offer);
  team.sponsorship.offers = team.sponsorship.offers.slice(0, 12);
  state.sponsorshipMarket.offers = state.sponsorshipMarket.offers.slice(0, 220);
  return offer;
}

function autoResolveSponsorOffer(state, team, offer) {
  const active = team.sponsorship.contracts.find((contract) => contract.id === team.sponsorship.activeContractId && contract.status === 'active');
  const activeAnnual = active ? active.amount : 0;
  const accept = !active || offer.amount >= Math.round(activeAnnual * 1.08);
  if (accept) acceptSponsorOffer(state, team.id, offer.id, { byAi: true });
  else rejectSponsorOffer(state, team.id, offer.id);
}

function expireSponsorships(state) {
  allTeams(state).forEach((team) => {
    ensureSponsorshipState(state);
    (team.sponsorship.contracts || []).forEach((contract) => {
      if (contract.status !== 'active') return;
      if (state.season > contract.endSeason) {
        contract.status = 'finalizada';
        if (team.sponsorship.activeContractId === contract.id) {
          team.sponsorship.activeContractId = null;
          team.sponsorship.currentSponsor = null;
        }
      }
    });
  });
}

export function generateSponsorshipOffers(state) {
  ensureSponsorshipState(state);
  if (state.sponsorshipMarket.lastSeasonGenerated === state.season) return;
  expireSponsorships(state);
  allTeams(state).forEach((team) => {
    const active = team.sponsorship.contracts.find((contract) => contract.id === team.sponsorship.activeContractId && contract.status === 'active');
    if (active && active.endSeason - state.season >= 1) return;
    const offer = createSponsorOffer(state, team);
    if (team.id !== state.userTeamId) autoResolveSponsorOffer(state, team, offer);
  });
  state.sponsorshipMarket.lastSeasonGenerated = state.season;
}

export function payRecurringSponsorships(state) {
  ensureSponsorshipState(state);
  allTeams(state).forEach((team) => {
    const contract = team.sponsorship.contracts.find((entry) => entry.id === team.sponsorship.activeContractId && entry.status === 'active');
    if (!contract) return;
    if (state.season < contract.startSeason || state.season > contract.endSeason) return;
    const ledgerId = `S${state.season}:sponsor-cycle:${team.id}:${contract.id}`;
    if (team.financialHistory?.some((entry) => entry.id === ledgerId)) return;
    team.budget += contract.amount;
    team.finances.prizes += contract.amount;
    registerFinancialEvent(state, team, {
      id: ledgerId,
      type: 'sponsorship',
      amount: contract.amount,
      text: `Cobro anual patrocinio (${contract.sponsor})`,
      meta: { sponsor: contract.sponsor, contractId: contract.id },
    });
  });
}

export function acceptSponsorOffer(state, teamId, offerId, { byAi = false } = {}) {
  ensureSponsorshipState(state);
  const team = getTeamById(state, teamId);
  if (!team) return { ok: false, message: 'Equipo no encontrado' };
  const offer = team.sponsorship.offers.find((entry) => entry.id === offerId);
  if (!offer || offer.status !== 'pending') return { ok: false, message: 'Oferta no disponible' };

  const current = team.sponsorship.contracts.find((contract) => contract.id === team.sponsorship.activeContractId && contract.status === 'active');
  if (current) current.status = 'finalizada';

  offer.status = 'aceptada';
  const contract = {
    id: `contract-${offer.id}`,
    sponsor: offer.sponsor,
    amount: offer.amount,
    startSeason: offer.startSeason,
    endSeason: offer.startSeason + offer.seasons - 1,
    seasons: offer.seasons,
    status: 'active',
    sourceOfferId: offer.id,
  };
  team.sponsorship.contracts.unshift(contract);
  team.sponsorship.activeContractId = contract.id;
  team.sponsorship.currentSponsor = contract.sponsor;
  offer.status = 'activa';

  team.budget += contract.amount;
  team.finances.prizes += contract.amount;
  registerFinancialEvent(state, team, {
    id: `S${state.season}:sponsor:${team.id}:${contract.id}`,
    type: 'sponsorship',
    amount: contract.amount,
    text: `Ingreso de patrocinio principal (${contract.sponsor})`,
    meta: { sponsor: contract.sponsor, seasons: contract.seasons, byAi },
  });
  addNews(state, 'economy', `${team.name} firma con ${contract.sponsor} por ${Math.round(contract.amount / 1000000)}M€ por temporada.`, 'media');
  return { ok: true, message: `Patrocinio aceptado: ${contract.sponsor}`, contract };
}

export function rejectSponsorOffer(state, teamId, offerId) {
  ensureSponsorshipState(state);
  const team = getTeamById(state, teamId);
  if (!team) return { ok: false, message: 'Equipo no encontrado' };
  const offer = team.sponsorship.offers.find((entry) => entry.id === offerId);
  if (!offer || offer.status !== 'pending') return { ok: false, message: 'Oferta no disponible' };
  offer.status = 'rechazada';
  return { ok: true, message: 'Oferta rechazada' };
}
