import { totalLeagueRounds } from './rules.js';
import { continentalRoundFormat, euroRoundFormat, getRoundByEvent, getTournament, getTournamentSpec } from './tournamentSpecs.js';

export function mapCompetitionLabel(event) {
  if (event.competitionId === 'league') return 'Liga';
  if (event.competitionId === 'cup') return 'Copa';
  if (event.type === 'supercup') return 'Supercopa';
  return 'Internacional';
}

export function buildSeasonCalendar(state) {
  const leagueRounds = totalLeagueRounds(state);
  state.leagueMatchdays = leagueRounds;

  const entries = [];
  if (state.season > 1) {
    entries.push({
      anchor: 1,
      order: 0,
      event: {
        id: `S${state.season}-supercup-final`,
        season: state.season,
        type: 'supercup',
        competitionId: 'supercup',
        round: 'Final',
        leg: 1,
        status: 'pending',
        matches: [],
        label: 'Supercopa Nacional',
      },
    });
    entries.push({
      anchor: 2,
      order: 0,
      event: {
        id: `S${state.season}-internationalSupercup-final`,
        season: state.season,
        type: 'supercup',
        competitionId: 'internationalSupercup',
        round: 'Final',
        leg: 1,
        status: 'pending',
        matches: [],
        label: 'Supercopa Internacional',
      },
    });
  }
  for (let round = 1; round <= leagueRounds; round += 1) {
    entries.push({
      anchor: round + 2,
      order: 0,
      event: {
        id: `S${state.season}-L${round}`,
        season: state.season,
        type: 'league',
        competitionId: 'league',
        round: `Jornada ${round}`,
        leg: 1,
        status: 'pending',
        matchday: round,
        matches: [],
        label: 'Liga',
      },
    });
  }

  // Los anclajes de las copas internacionales están pensados para 30 jornadas: se escalan a la liga real.
  // La Copa nacional ya trae anclajes calculados para la liga de esta partida (cupFormatFor).
  const attachRoundSet = (type, competitionId, label, format, scale = true) => {
    format.forEach((roundConfig) => {
      roundConfig.anchors.forEach((rawAnchor, idx) => {
        const anchor = scale ? Math.round(((rawAnchor * leagueRounds) / 30) * 100) / 100 : rawAnchor;
        entries.push({
          anchor,
          order: type === 'cup' ? 1 : 2,
          event: {
            id: `S${state.season}-${competitionId}-${roundConfig.round}-${idx + 1}`,
            season: state.season,
            type,
            competitionId,
            round: roundConfig.round,
            leg: roundConfig.twoLegged ? idx + 1 : 1,
            status: 'pending',
            matches: [],
            label,
          },
        });
      });
    });
  };

  attachRoundSet('cup', 'cup', 'Copa Nacional', getTournamentSpec('cup', state).roundFormat, false);
  if (state.season > 1) {
    attachRoundSet('international', 'continental2', 'Copa Continental', continentalRoundFormat);
    attachRoundSet('international', 'champions', 'Copa de Campeones', euroRoundFormat);
    attachRoundSet('international', 'cupWinners', 'Copa de Campeones de Copa', euroRoundFormat);
  }

  entries.sort((a, b) => a.anchor - b.anchor || a.order - b.order);
  const events = entries.map((entry, index) => ({ ...entry.event, dateIndex: index + 1, week: index + 1 }));

  state.maxMatchday = events.length;
  state.currentMatchday = Math.min(state.currentMatchday, state.maxMatchday);
  state.seasonCalendar = events;
  state.selectedCalendarWeek = Math.min(state.selectedCalendarWeek || 1, state.maxMatchday);
  state.calendarVersion = 4;
}

export function listDateEvents(state, dateIndex) {
  return (state.seasonCalendar || []).filter((event) => event.dateIndex === dateIndex);
}

export function priorityByType(type) {
  return type === 'supercup' ? 0 : type === 'league' ? 1 : type === 'cup' ? 2 : type === 'international' ? 3 : 4;
}

export function ensureTournamentCalendarEvents(state, key) {
  const spec = getTournamentSpec(key, state);
  if (!spec) return;
  state.seasonCalendar = Array.isArray(state.seasonCalendar) ? state.seasonCalendar : [];
  const nextDate = () => (state.seasonCalendar.length ? Math.max(...state.seasonCalendar.map((event) => event.dateIndex || 0)) + 1 : 1);

  spec.roundFormat.forEach((roundConfig) => {
    roundConfig.anchors.forEach((_, index) => {
      const leg = roundConfig.twoLegged ? index + 1 : 1;
      const existing = state.seasonCalendar.find((event) => event.competitionId === key && event.round === roundConfig.round && (event.leg || 1) === leg);
      if (existing) {
        existing.type = spec.type;
        existing.status = existing.status || 'pending';
        existing.matches = Array.isArray(existing.matches) ? existing.matches : [];
        existing.label = spec.title;
        return;
      }
      const dateIndex = nextDate();
      state.seasonCalendar.push({
        id: `S${state.season}-${key}-${roundConfig.round}-${leg}`,
        season: state.season,
        type: spec.type,
        competitionId: key,
        round: roundConfig.round,
        leg,
        status: 'pending',
        matches: [],
        label: spec.title,
        dateIndex,
        week: dateIndex,
      });
    });
  });

  state.seasonCalendar.sort((a, b) => (a.dateIndex || 0) - (b.dateIndex || 0) || priorityByType(a.type) - priorityByType(b.type));
  state.seasonCalendar.forEach((event, index) => {
    event.dateIndex = index + 1;
    event.week = index + 1;
  });
  state.maxMatchday = state.seasonCalendar.length;
}

export function updateRoundDatesFromCalendar(state, tournament) {
  if (!tournament?.rounds) return;
  tournament.rounds.forEach((round) => {
    round.dates = (state.seasonCalendar || [])
      .filter((event) => event.competitionId === tournament.key && event.round === round.round)
      .map((event) => event.dateIndex)
      .sort((a, b) => a - b);
  });
}

export function repairInternationalCalendarState(state) {
  if (!Array.isArray(state.seasonCalendar)) return;
  const aliases = new Set(['continental', 'european', 'europe']);
  state.seasonCalendar.forEach((event) => {
    if (aliases.has(event.type)) event.type = 'international';
    if (event.type !== 'international') return;
    if (event.status === 'played') event.status = 'completed';
    if (!event.label) event.label = 'Internacional';
  });

  const hasCompositeDates = state.seasonCalendar.some((event, _, list) => list.filter((x) => x.dateIndex === event.dateIndex).length > 1);
  if (hasCompositeDates) buildSeasonCalendar(state);

  repairCalendarEventIntegrity(state);
}

function hydrateEventMatchesFromTournament(state, event) {
  if (!event || event.type === 'league' || !event.competitionId) return;
  const tournament = getTournament(state, event.competitionId);
  const round = getRoundByEvent(tournament, event);
  if (!round) return;
  const legIndex = Math.max(1, round.dates.indexOf(event.dateIndex) + 1);
  const legKey = round.twoLegged ? `leg${legIndex}` : 'leg1';
  const recoveredIds = (round.matches || [])
    .map((match) => match?.[legKey]?.matchId)
    .filter((matchId) => Boolean(matchId && state.matchArchive?.[matchId]));
  if (!recoveredIds.length) return;
  event.matches = [...new Set([...(event.matches || []), ...recoveredIds])];
}

export function hasEventPlayableDetail(state, event) {
  if (!event) return false;
  const ids = Array.isArray(event.matches) ? event.matches : [];
  return ids.some((matchId) => Boolean(state.matchArchive?.[matchId]));
}

function repairCalendarEventIntegrity(state) {
  if (!Array.isArray(state.seasonCalendar)) return;
  state.seasonCalendar.forEach((event) => {
    if (event.status !== 'completed') return;
    if (!Array.isArray(event.matches)) event.matches = [];
    hydrateEventMatchesFromTournament(state, event);
    if (hasEventPlayableDetail(state, event)) return;
    event.status = 'pending';
  });
}
