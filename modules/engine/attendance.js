import { random } from '../core/rng.js';

export function makeAttendance(homeTeam, awayTeam, competitionLabel = 'Liga') {
  const moodFactor = { eufórica: 1.13, contenta: 1.06, expectante: 1, inquieta: 0.92, enfadada: 0.84, 'muy enfadada': 0.76 };
  const byName = (team) => String(team.name || '').toLowerCase().split(/\s+/).filter((x) => x.length > 3);
  const nameRivalry = byName(homeTeam).some((token) => byName(awayTeam).includes(token)) ? 1.08 : 1;
  const colorRivalry = homeTeam.colors?.[0] === awayTeam.colors?.[0] ? 1.04 : 1;
  const rivalry = nameRivalry * colorRivalry;
  const prestigeBoost = 0.7 + (homeTeam.prestige + awayTeam.prestige) / 240;
  const competitionBoost = competitionLabel.includes('Liga') ? 1 : 1.14;
  const positionContext = typeof homeTeam._matchContext?.homeStanding === 'number'
    ? 1 + Math.max(0, 8 - homeTeam._matchContext.homeStanding) * 0.018
    : 1;
  const rivalQuality = 0.95 + (awayTeam.strength / 200);
  const seasonalMoment = homeTeam._matchContext?.matchday && homeTeam._matchContext?.maxMatchday
    ? 0.92 + (homeTeam._matchContext.matchday / homeTeam._matchContext.maxMatchday) * 0.18
    : 1;
  const bigMatchBoost = homeTeam._matchContext?.isBigMatch ? 1.1 : 1;
  const expected = homeTeam.stadium.capacity
    * 0.62
    * prestigeBoost
    * rivalry
    * competitionBoost
    * positionContext
    * rivalQuality
    * seasonalMoment
    * bigMatchBoost
    * (moodFactor[homeTeam.fanMood] || 1)
    * (0.9 + random() * 0.14);
  const attendance = Math.max(3500, Math.min(homeTeam.stadium.capacity, Math.round(expected)));
  const occupancy = Math.round((attendance / homeTeam.stadium.capacity) * 100);
  return { attendance, occupancy };
}
