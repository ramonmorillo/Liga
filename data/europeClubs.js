// Clubes extranjeros REALES de las competiciones europeas. Origen: listas de equipos de la UEFA Champions League,
// UEFA Europa League y UEFA Conference League 2026/27 en es.uefa.com (consultadas el 14-12-2026).
// Solo nombre y colores; los jugadores de estos clubes no existen en el juego (se generan genéricos).
// ⚠ ESTIMACIONES AJUSTABLES: fuerza (60-83) y prestigio (48-82) son valoraciones mías, no datos oficiales;
// los colores son aproximados. Cada liga simula con los clubes de ese país que figuran en las listas de la UEFA
// (no con la liga completa): de 5 a 8 clubes por país. Las 4 ligas marcadas `full: true` (Inglaterra, Italia,
// Alemania, Francia) llevan la 1.ª división completa; composición = temporada 2025-26 (no sé con seguridad quién asciende/desciende
// para 2026-27: revisar). Se simulan fecha a fecha en modules/engine/foreignLeagues.js.
function c(name, strength, prestige, c1, c2) {
  return { name, strength, prestige, colors: [c1, c2] };
}

export const EUROPE_LEAGUES = [
  {
    key: 'albion', country: 'Inglaterra', language: 'en', familyName: 'Premier League', tierName: 'Division', cupName: 'FA Cup', full: true,
    clubs: [
      c('Manchester City', 83, 82, '#6cabdd', '#f5f5f5'),
      c('Arsenal', 82, 80, '#ef0107', '#f5f5f5'),
      c('Liverpool', 82, 81, '#c8102e', '#f5f5f5'),
      c('Manchester United', 79, 79, '#da291c', '#1a1a1a'),
      c('Chelsea', 79, 78, '#034694', '#f5f5f5'),
      c('Tottenham', 77, 75, '#132257', '#f5f5f5'),
      c('Newcastle', 77, 70, '#1a1a1a', '#f5f5f5'),
      c('Aston Villa', 77, 70, '#670e36', '#95bfe5'),
      c('Brighton', 71, 60, '#0057b8', '#f5f5f5'),
      c('Crystal Palace', 70, 58, '#1b458f', '#c4122e'),
      c('Bournemouth', 70, 58, '#da291c', '#1a1a1a'),
      c('West Ham', 70, 63, '#7a263a', '#1bb1e7'),
      c('Brentford', 69, 54, '#e30613', '#f5f5f5'),
      c('Fulham', 68, 56, '#f5f5f5', '#1a1a1a'),
      c('Everton', 67, 62, '#003399', '#f5f5f5'),
      c('Nottingham Forest', 67, 58, '#dd0000', '#f5f5f5'),
      c('Wolverhampton', 65, 56, '#fdb913', '#1a1a1a'),
      c('Leeds United', 65, 57, '#f5f5f5', '#1d428a'),
      c('Sunderland', 62, 52, '#eb172b', '#f5f5f5'),
      c('Burnley', 61, 50, '#6c1d45', '#99d6ea'),
    ],
  },
  {
    key: 'teutonia', country: 'Alemania', language: 'de', familyName: 'Bundesliga', tierName: 'Staffel', cupName: 'DFB-Pokal', full: true,
    clubs: [
      c('Bayern München', 83, 82, '#dc052d', '#f5f5f5'),
      c('Bayer Leverkusen', 79, 74, '#e32221', '#1a1a1a'),
      c('Borussia Dortmund', 78, 75, '#fde100', '#1a1a1a'),
      c('RB Leipzig', 77, 68, '#dd0741', '#f5f5f5'),
      c('Eintracht Fráncfort', 73, 62, '#e1000f', '#1a1a1a'),
      c('VfB Stuttgart', 73, 62, '#e32219', '#f5f5f5'),
      c('Friburgo', 69, 56, '#1a1a1a', '#c8102e'),
      c('Hoffenheim', 68, 55, '#1961b5', '#f5f5f5'),
      c('Wolfsburgo', 66, 56, '#65b32e', '#f5f5f5'),
      c('Mönchengladbach', 65, 60, '#1a1a1a', '#00a650'),
      c('Werder Bremen', 64, 58, '#1d9053', '#f5f5f5'),
      c('Mainz 05', 64, 52, '#c3141e', '#f5f5f5'),
      c('Augsburgo', 62, 50, '#ba3733', '#00a650'),
      c('Unión Berlín', 62, 52, '#eb1923', '#f5f5f5'),
      c('Heidenheim', 58, 44, '#e2001a', '#1c3f95'),
      c('Hamburgo', 60, 56, '#0a3d91', '#f5f5f5'),
      c('Colonia', 60, 54, '#e2001a', '#f5f5f5'),
      c('St. Pauli', 58, 48, '#6e3a1f', '#f5f5f5'),
    ],
  },
  {
    key: 'italia', country: 'Italia', language: 'it', familyName: 'Serie A', tierName: 'Divisione', cupName: 'Coppa Italia', full: true,
    clubs: [
      c('Inter', 81, 79, '#0068a8', '#1a1a1a'),
      c('Juventus', 79, 78, '#f5f5f5', '#1a1a1a'),
      c('Milan', 78, 77, '#fb090b', '#1a1a1a'),
      c('Napoli', 78, 74, '#12a0d7', '#f5f5f5'),
      c('Atalanta', 77, 68, '#1e71b8', '#1a1a1a'),
      c('Roma', 75, 71, '#8e1f2f', '#f0bc42'),
      c('Lazio', 73, 66, '#87d8f7', '#f5f5f5'),
      c('Fiorentina', 70, 62, '#5b2d8e', '#f5f5f5'),
      c('Bolonia', 70, 58, '#a21c26', '#1a2f5a'),
      c('Torino', 66, 56, '#8a1e41', '#f5f5f5'),
      c('Como', 68, 52, '#0057b8', '#f5f5f5'),
      c('Udinese', 64, 52, '#1a1a1a', '#f5f5f5'),
      c('Genoa', 64, 54, '#a6192e', '#1a2f5a'),
      c('Sassuolo', 63, 50, '#00a650', '#1a1a1a'),
      c('Cagliari', 61, 50, '#a6192e', '#1a2f5a'),
      c('Parma', 61, 50, '#f5d000', '#1a2f5a'),
      c('Lecce', 60, 48, '#f5d000', '#c8102e'),
      c('Hellas Verona', 60, 48, '#f5d000', '#1a2f5a'),
      c('Cremonese', 58, 44, '#c8102e', '#7a7a7a'),
      c('Pisa', 58, 44, '#1a1a1a', '#2a6db5'),
    ],
  },
  {
    key: 'gaulle', country: 'Francia', language: 'fr', familyName: 'Ligue 1', tierName: 'Division', cupName: 'Coupe de France', full: true,
    clubs: [
      c('Paris Saint-Germain', 83, 81, '#004170', '#da291c'),
      c('Marseille', 74, 72, '#2faee0', '#f5f5f5'),
      c('Mónaco', 74, 68, '#e2001a', '#f5f5f5'),
      c('Lille', 73, 64, '#e2001a', '#1d2951'),
      c('Lyon', 73, 70, '#0a3d91', '#e2001a'),
      c('Lens', 72, 62, '#f9c20a', '#e2001a'),
      c('Rennes', 69, 60, '#e2001a', '#1a1a1a'),
      c('Niza', 68, 60, '#e2001a', '#1a1a1a'),
      c('Estrasburgo', 65, 52, '#0a5ca8', '#f5f5f5'),
      c('Brest', 63, 48, '#e2001a', '#f5f5f5'),
      c('Toulouse', 62, 50, '#5a2d82', '#f5f5f5'),
      c('Nantes', 61, 56, '#f5d000', '#00a650'),
      c('Auxerre', 58, 46, '#f5f5f5', '#1a5fb4'),
      c('Angers', 57, 44, '#1a1a1a', '#f5f5f5'),
      c('Le Havre', 57, 44, '#7ab8e8', '#1a2f5a'),
      c('Lorient', 57, 44, '#f08a00', '#1a1a1a'),
      c('Metz', 56, 44, '#7a1e3a', '#f5f5f5'),
      c('Paris FC', 57, 46, '#1a5fb4', '#f5f5f5'),
    ],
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
