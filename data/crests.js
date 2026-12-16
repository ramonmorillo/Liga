// Escudos de los clubes (archivos locales, funcionan sin conexión).
// El identificador estable de un club es su NOMBRE (el id d1-3 depende del orden de la lista): la clave es el nombre
// en minúsculas, sin tildes ni signos (p. ej. "Atlético de Madrid" → "atletico-de-madrid").
// Para añadir un escudo: guarda el archivo en assets/crests/<clave>.svg (o .png/.webp) y añade una línea aquí.
// Solo se piden al navegador los archivos listados: un club sin línea usa el escudo genérico (colores del club).
// Los escudos son marcas registradas de cada club: usa solo archivos cuyo uso esté autorizado. Ver assets/crests/LEEME.md.
export const CREST_FILES = {
  'ad-ceuta-fc': 'ad-ceuta-fc.png',
  'albacete-balompie': 'albacete-balompie.png',
  'athletic-club': 'athletic-club.png',
  'atletico-de-madrid': 'atletico-de-madrid.png',
  'burgos-cf': 'burgos-cf.png',
  'ca-osasuna': 'ca-osasuna.png',
  'cadiz-cf': 'cadiz-cf.png',
  'cd-castellon': 'cd-castellon.png',
  'cd-eldense': 'cd-eldense.png',
  'cd-leganes': 'cd-leganes.png',
  'cd-tenerife': 'cd-tenerife.png',
  'ce-sabadell': 'ce-sabadell.png',
  'celta-de-vigo': 'celta-de-vigo.png',
  'cordoba-cf': 'cordoba-cf.png',
  'deportivo-alaves': 'deportivo-alaves.png',
  'elche-cf': 'elche-cf.png',
  'fc-andorra': 'fc-andorra.png',
  'fc-barcelona': 'fc-barcelona.png',
  'getafe-cf': 'getafe-cf.png',
  'girona-fc': 'girona-fc.png',
  'granada-cf': 'granada-cf.png',
  'levante-ud': 'levante-ud.png',
  'malaga-cf': 'malaga-cf.png',
  'rayo-vallecano': 'rayo-vallecano.png',
  'rc-celta-b': 'rc-celta-b.png',
  'rc-deportivo': 'rc-deportivo.png',
  'rcd-espanyol': 'rcd-espanyol.png',
  'rcd-mallorca': 'rcd-mallorca.png',
  'real-betis': 'real-betis.png',
  'real-madrid': 'real-madrid.png',
  'real-oviedo': 'real-oviedo.png',
  'real-racing-club': 'real-racing-club.png',
  'real-sociedad': 'real-sociedad.png',
  'real-sociedad-b': 'real-sociedad-b.png',
  'real-sporting-de-gijon': 'real-sporting-de-gijon.png',
  'real-valladolid': 'real-valladolid.png',
  'sd-eibar': 'sd-eibar.png',
  'sevilla-fc': 'sevilla-fc.png',
  'ud-almeria': 'ud-almeria.png',
  'ud-las-palmas': 'ud-las-palmas.png',
  'valencia-cf': 'valencia-cf.png',
  'villarreal-cf': 'villarreal-cf.png',
  // Serie A: escudos de media-sdp.legaseriea.it (web oficial de la Lega Serie A, uso autorizado por el dueño del proyecto, 16-12-2026).
  'atalanta': 'atalanta.webp',
  'bolonia': 'bolonia.webp',
  'cagliari': 'cagliari.webp',
  'como': 'como.webp',
  'fiorentina': 'fiorentina.webp',
  'frosinone': 'frosinone.webp',
  'genoa': 'genoa.webp',
  'inter': 'inter.webp',
  'juventus': 'juventus.webp',
  'lazio': 'lazio.webp',
  'lecce': 'lecce.webp',
  'milan': 'milan.webp',
  'monza': 'monza.webp',
  'napoli': 'napoli.webp',
  'parma': 'parma.webp',
  'roma': 'roma.webp',
  'sassuolo': 'sassuolo.webp',
  'torino': 'torino.webp',
  'udinese': 'udinese.webp',
  'venezia': 'venezia.webp',
};

export function crestKey(name) {
  return String(name || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function crestUrl(team) {
  const file = team ? CREST_FILES[crestKey(team.name)] : null;
  return file ? `assets/crests/${file}` : '';
}
