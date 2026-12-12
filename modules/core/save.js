// Serialización de partidas: parte pura (sin DOM), para poder probarla en Node.
// La parte que toca el navegador (localStorage, descargas) vive en ui/storage.js.
import { bindRng } from './rng.js';
import { validateState } from './state.js';

/** Clave de localStorage. Cambia junto con CURRENT_STATE_VERSION: las partidas antiguas se ignoran. */
export const SAVE_KEY = 'liga-manager-fm-save-v13';

export function serializeState(state, { pretty = false } = {}) {
  return pretty ? JSON.stringify(state, null, 2) : JSON.stringify(state);
}

/** Texto JSON -> partida válida con el RNG enlazado, o null si no es de esta versión / está corrupta. */
export function deserializeState(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  const valid = validateState(parsed);
  return valid ? bindRng(valid) : null;
}
