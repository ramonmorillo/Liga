// Clubes extranjeros REALES de las competiciones europeas. Origen: listas de equipos de la UEFA Champions League,
// UEFA Europa League y UEFA Conference League 2026/27 en es.uefa.com (consultadas el 14-12-2026).
// Solo nombre y colores; los jugadores de estos clubes no existen en el juego (se generan genéricos).
// ⚠ ESTIMACIONES AJUSTABLES: fuerza (60-83) y prestigio (48-82) son valoraciones mías, no datos oficiales;
// los colores son aproximados. Cada liga simula con los clubes de ese país que figuran en las listas de la UEFA
// (no con la liga completa): de 5 a 8 clubes por país.
function c(name, strength, prestige, c1, c2) {
  return { name, strength, prestige, colors: [c1, c2] };
}

export const EUROPE_LEAGUES = [
  {
    key: 'albion', country: 'Inglaterra', language: 'en', familyName: 'Premier League', tierName: 'Division', cupName: 'FA Cup',
    clubs: [c('Manchester City', 83, 82, '#6cabdd', '#f5f5f5'), c('Arsenal', 82, 80, '#ef0107', '#f5f5f5'), c('Liverpool', 82, 81, '#c8102e', '#f5f5f5'),
      c('Manchester United', 79, 79, '#da291c', '#1a1a1a'), c('Aston Villa', 77, 70, '#670e36', '#95bfe5'), c('Brighton', 71, 60, '#0057b8', '#f5f5f5'),
      c('Bournemouth', 70, 58, '#da291c', '#1a1a1a'), c('Crystal Palace', 70, 58, '#1b458f', '#c4122e')],
  },
  {
    key: 'teutonia', country: 'Alemania', language: 'de', familyName: 'Bundesliga', tierName: 'Staffel', cupName: 'DFB-Pokal',
    clubs: [c('Bayern München', 83, 82, '#dc052d', '#f5f5f5'), c('Bayer Leverkusen', 79, 74, '#e32221', '#1a1a1a'), c('Borussia Dortmund', 78, 75, '#fde100', '#1a1a1a'),
      c('RB Leipzig', 77, 68, '#dd0741', '#f5f5f5'), c('VfB Stuttgart', 73, 62, '#e32219', '#f5f5f5'), c('Friburgo', 69, 56, '#1a1a1a', '#c8102e'),
      c('Hoffenheim', 68, 55, '#1961b5', '#f5f5f5')],
  },
  {
    key: 'italia', country: 'Italia', language: 'it', familyName: 'Serie A', tierName: 'Divisione', cupName: 'Coppa Italia',
    clubs: [c('Inter', 81, 79, '#0068a8', '#1a1a1a'), c('Juventus', 79, 78, '#f5f5f5', '#1a1a1a'), c('Milan', 78, 77, '#fb090b', '#1a1a1a'),
      c('Napoli', 78, 74, '#12a0d7', '#f5f5f5'), c('Atalanta', 77, 68, '#1e71b8', '#1a1a1a'), c('Roma', 75, 71, '#8e1f2f', '#f0bc42'),
      c('Como', 68, 52, '#0057b8', '#f5f5f5')],
  },
  {
    key: 'gaulle', country: 'Francia', language: 'fr', familyName: 'Ligue 1', tierName: 'Division', cupName: 'Coupe de France',
    clubs: [c('Paris Saint-Germain', 83, 81, '#004170', '#da291c'), c('Marseille', 74, 72, '#2faee0', '#f5f5f5'), c('Mónaco', 74, 68, '#e2001a', '#f5f5f5'),
      c('Lille', 73, 64, '#e2001a', '#1d2951'), c('Lyon', 73, 70, '#0a3d91', '#e2001a'), c('Lens', 72, 62, '#f9c20a', '#e2001a'),
      c('Rennes', 69, 60, '#e2001a', '#1a1a1a')],
  },
  {
    key: 'lusitania', country: 'Portugal', language: 'pt', familyName: 'Primeira Liga', tierName: 'Divisão', cupName: 'Taça de Portugal',
    clubs: [c('Sporting CP', 78, 74, '#00875a', '#f5f5f5'), c('Benfica', 77, 76, '#e30613', '#f5f5f5'), c('Porto', 77, 76, '#003e7e', '#f5f5f5'),
      c('Braga', 70, 60, '#e30613', '#f5f5f5'), c('Torreense', 60, 48, '#c8102e', '#f5f5f5')],
  },
  {
    key: 'oranje', country: 'Países Bajos', language: 'nl', familyName: 'Eredivisie', tierName: 'Divisie', cupName: 'KNVB Beker',
    clubs: [c('PSV', 74, 68, '#e2001a', '#f5f5f5'), c('Feyenoord', 73, 68, '#e2001a', '#f5f5f5'), c('Ajax', 72, 72, '#e2001a', '#f5f5f5'),
      c('AZ Alkmaar', 68, 58, '#c8102e', '#f5f5f5'), c('Twente', 66, 55, '#e2001a', '#f5f5f5'), c('N.E.C.', 63, 50, '#e2001a', '#1a1a1a')],
  },
];

export const EUROPEAN_COMPETITION_NAMES = {
  champions: 'UEFA Champions League',
  cupWinners: 'UEFA Europa League',
  continental2: 'UEFA Conference League',
  internationalSupercup: 'Supercopa de Europa',
};
