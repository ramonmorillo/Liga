// Escudos de los clubes (archivos locales, funcionan sin conexión).
// El identificador estable de un club es su NOMBRE (el id d1-3 depende del orden de la lista): la clave es el nombre
// en minúsculas, sin tildes ni signos (p. ej. "Atlético de Madrid" → "atletico-de-madrid").
// Para añadir un escudo: guarda el archivo en assets/crests/<clave>.svg (o .png/.webp) y añade una línea aquí.
// Solo se piden al navegador los archivos listados: un club sin línea usa el escudo genérico (colores del club).
// Los escudos son marcas registradas de cada club: usa solo archivos cuyo uso esté autorizado. Ver assets/crests/LEEME.md.
export const CREST_FILES = {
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
