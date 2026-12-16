// Países jugables. España = 2 divisiones (datos de clubs.js). El resto = solo la 1.ª división, SIN ascensos ni descensos
// (decisión del dueño, 16-12-2026). Los clubes extranjeros salen de data/europeClubs.js (estimaciones ajustables).
import { EUROPE_LEAGUES } from './europeClubs.js';
import { realFirstDivision, realSecondDivision } from './clubs.js';

export const COUNTRIES = {
  es: { key: 'es', name: 'España', leagueKey: 'iberia', firstName: 'Primera División', secondName: 'Segunda División', firstShort: 'Primera', secondShort: 'Segunda', cupName: 'Copa del Rey' },
  en: { key: 'en', name: 'Inglaterra', leagueKey: 'albion', firstName: 'Premier League', firstShort: 'Premier', cupName: 'FA Cup' },
  it: { key: 'it', name: 'Italia', leagueKey: 'italia', firstName: 'Serie A', firstShort: 'Serie A', cupName: 'Coppa Italia' },
  de: { key: 'de', name: 'Alemania', leagueKey: 'teutonia', firstName: 'Bundesliga', firstShort: 'Bundesliga', cupName: 'DFB-Pokal' },
  fr: { key: 'fr', name: 'Francia', leagueKey: 'gaulle', firstName: 'Ligue 1', firstShort: 'Ligue 1', cupName: 'Coupe de France' },
};

export const countryOf = (state) => COUNTRIES[state?.country] || COUNTRIES.es;

// Escala del motor (Primera española: fuerza 59–79) ↔ escala de europeClubs.js (56–83).
export const engineStrength = (eu) => Math.round(59 + ((eu - 56) * 20) / 27);
export const euStrength = (s) => Math.max(55, Math.min(86, Math.round(56 + ((s - 59) * 27) / 20)));

const STYLES = ['Posesión', 'Bloque bajo', 'Juego físico', 'Transiciones', 'Ataque directo', 'Presión alta', 'Contraataque'];
const PROFILES = ['ofensivo', 'defensivo', 'cantera'];

/** Clubes de un país en el formato bruto que espera createNewGame (sin azar: estilo y perfil salen del orden). */
export function rawClubsFor(countryKey) {
  if (countryKey === 'es') return { d1: realFirstDivision, d2: realSecondDivision };
  const meta = EUROPE_LEAGUES.find((l) => l.key === COUNTRIES[countryKey]?.leagueKey);
  const sorted = [...meta.clubs].sort((a, b) => b.strength - a.strength);
  const d1 = meta.clubs.map((club, idx) => {
    const s = engineStrength(club.strength);
    const rank = sorted.indexOf(club);
    return {
      name: club.name,
      shortName: club.name.replace(/[^A-Za-zÀ-ÿ ]/g, '').slice(0, 3).toUpperCase(),
      style: STYLES[(idx * 5 + club.prestige) % STYLES.length],
      profile: rank < 3 && club.prestige >= 75 ? 'gigante' : rank >= sorted.length - 6 ? 'modesto' : PROFILES[idx % PROFILES.length],
      prestige: club.prestige,
      budget: Math.round(44 + (s - 59) * 2.1),
      strength: s,
      colors: club.colors,
    };
  });
  return { d1, d2: [] };
}

/** Liga de España en formato europeClubs (para simularla en versión ligera cuando se juega en otro país). */
export function spainAsEuropeLeague() {
  return {
    key: 'iberia', country: 'España', language: 'es', familyName: 'Primera División', tierName: 'División', cupName: 'Copa del Rey', full: true,
    clubs: realFirstDivision.map((c) => ({ name: c.name, strength: euStrength(c.strength), prestige: c.prestige, colors: c.colors })),
  };
}
