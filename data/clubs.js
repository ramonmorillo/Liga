// Clubes reales: nombre, nombre corto y dos colores. Los escudos van aparte (data/crests.js + assets/crests/).
// Jugadores, entrenadores y directivos se generan siempre inventados (data/names.js).
//
// ⚠ BORRADOR PENDIENTE DE REVISIÓN. Composición de las ligas (20 + 22) de la temporada 2026-27 según las
//    páginas de clubes de laliga.com consultadas el 13-12-2026 (Primera y Segunda). Prestigio, presupuesto (millones),
//    fuerza, estilo, perfil y colores son ESTIMACIONES AJUSTABLES, no datos oficiales (los de los 4 clubes nuevos y
//    los de los que cambian de categoría son estimaciones mías).
// Escala calibrada con los clubes ficticios (Primera: fuerza 59–79; Segunda: fuerza 50–58) para que el motor
// de partido se comporte igual.
export const CLUBS_DRAFT_SEASON = '2026-27';

function club(name, shortName, style, profile, prestige, budget, strength, c1, c2) {
  return { name, shortName, style, profile, prestige, budget, strength, colors: [c1, c2] };
}

export const realFirstDivision = [
  club('Real Madrid', 'RMA', 'Posesión', 'gigante', 82, 86, 79, '#f5f5f5', '#00529f'),
  club('FC Barcelona', 'BAR', 'Posesión', 'gigante', 81, 82, 78, '#a50044', '#004d98'),
  club('Atlético de Madrid', 'ATM', 'Bloque bajo', 'gigante', 78, 72, 76, '#c8102e', '#1b3a6b'),
  club('Athletic Club', 'ATH', 'Juego físico', 'cantera', 72, 62, 73, '#c8102e', '#f5f5f5'),
  club('Real Sociedad', 'RSO', 'Posesión', 'cantera', 70, 58, 71, '#0067b1', '#f5f5f5'),
  club('Villarreal CF', 'VIL', 'Transiciones', 'cantera', 69, 57, 69, '#f2d200', '#0b4f9c'),
  club('Real Betis', 'BET', 'Ataque directo', 'ofensivo', 68, 56, 68, '#0bb363', '#f5f5f5'),
  club('Sevilla FC', 'SEV', 'Presión alta', 'ofensivo', 67, 56, 66, '#d4202e', '#f5f5f5'),
  club('Valencia CF', 'VAL', 'Contraataque', 'modesto', 66, 54, 65, '#f5f5f5', '#ff7f00'),
  club('Celta de Vigo', 'CEL', 'Transiciones', 'cantera', 62, 51, 63, '#8ac3ee', '#f5f5f5'),
  club('CA Osasuna', 'OSA', 'Juego físico', 'defensivo', 61, 50, 62, '#d91a21', '#0a1f44'),
  club('Getafe CF', 'GET', 'Bloque bajo', 'defensivo', 59, 49, 60, '#005999', '#f5f5f5'),
  club('Rayo Vallecano', 'RAY', 'Presión alta', 'modesto', 58, 48, 60, '#f5f5f5', '#e53025'),
  club('Deportivo Alavés', 'ALA', 'Juego físico', 'defensivo', 57, 47, 59, '#0b3d91', '#f5f5f5'),
  club('RCD Espanyol', 'ESP', 'Contraataque', 'modesto', 57, 47, 59, '#0072bc', '#f5f5f5'),
  club('Elche CF', 'ELC', 'Transiciones', 'modesto', 56, 46, 59, '#00873e', '#f5f5f5'),
  club('Levante UD', 'LEV', 'Ataque directo', 'ofensivo', 56, 46, 59, '#c8102e', '#1d3b8b'),
  club('RC Deportivo', 'DEP', 'Posesión', 'cantera', 55, 45, 59, '#1e5aa8', '#f5f5f5'),
  club('Real Racing Club', 'RAC', 'Presión alta', 'modesto', 54, 44, 59, '#00a859', '#f5f5f5'),
  club('Málaga CF', 'MAL', 'Transiciones', 'modesto', 54, 44, 59, '#1c63b7', '#f5f5f5'),
];

export const realSecondDivision = [
  club('Girona FC', 'GIR', 'Posesión', 'modesto', 56, 47, 58, '#d71920', '#f5f5f5'),
  club('RCD Mallorca', 'MLL', 'Bloque bajo', 'defensivo', 55, 46, 58, '#e20613', '#1a1a1a'),
  club('Real Oviedo', 'OVI', 'Bloque bajo', 'modesto', 54, 45, 57, '#1f4e9c', '#f5f5f5'),
  club('UD Las Palmas', 'LPA', 'Posesión', 'cantera', 54, 45, 57, '#ffd200', '#0057b8'),
  club('Granada CF', 'GRA', 'Contraataque', 'modesto', 53, 44, 57, '#c8102e', '#f5f5f5'),
  club('Real Valladolid', 'VLL', 'Presión alta', 'modesto', 53, 44, 56, '#6a2c91', '#f5f5f5'),
  club('Real Sporting de Gijón', 'SPG', 'Ataque directo', 'cantera', 52, 43, 56, '#d71920', '#f5f5f5'),
  club('Cádiz CF', 'CAD', 'Bloque bajo', 'defensivo', 51, 42, 55, '#ffd200', '#0057b8'),
  club('UD Almería', 'ALM', 'Posesión', 'modesto', 51, 42, 55, '#d71920', '#f5f5f5'),
  club('CD Leganés', 'LEG', 'Juego físico', 'defensivo', 50, 41, 54, '#1d4ed8', '#f5f5f5'),
  club('SD Eibar', 'EIB', 'Presión alta', 'modesto', 49, 40, 54, '#1c4f9c', '#a50034'),
  club('CD Castellón', 'CAS', 'Transiciones', 'modesto', 48, 40, 53, '#1a1a1a', '#f5f5f5'),
  club('Córdoba CF', 'COR', 'Contraataque', 'modesto', 48, 40, 53, '#00a859', '#f5f5f5'),
  club('Albacete Balompié', 'ALB', 'Bloque bajo', 'defensivo', 47, 39, 52, '#f5f5f5', '#1a1a1a'),
  club('Burgos CF', 'BUR', 'Juego físico', 'defensivo', 47, 39, 52, '#f5f5f5', '#1a1a1a'),
  club('CD Tenerife', 'TFE', 'Posesión', 'modesto', 46, 39, 52, '#f5f5f5', '#0057b8'),
  club('CE Sabadell', 'SAB', 'Transiciones', 'modesto', 45, 38, 51, '#1c63b7', '#f5f5f5'),
  club('CD Eldense', 'ELD', 'Contraataque', 'modesto', 45, 38, 51, '#1c4f9c', '#f5f5f5'),
  club('RC Celta B', 'CEB', 'Posesión', 'cantera', 44, 37, 51, '#8ac3ee', '#f5f5f5'),
  club('Real Sociedad B', 'RSB', 'Posesión', 'cantera', 44, 37, 51, '#0067b1', '#f5f5f5'),
  club('AD Ceuta FC', 'CEU', 'Bloque bajo', 'defensivo', 44, 37, 50, '#f5f5f5', '#1c4f9c'),
  club('FC Andorra', 'AND', 'Contraataque', 'modesto', 43, 36, 50, '#ffd200', '#1c4f9c'),
];
