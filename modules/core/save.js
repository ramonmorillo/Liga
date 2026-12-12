// Serialización de partidas: parte pura (sin DOM), para poder probarla en Node.
// La parte que toca el navegador (localStorage, descargas) vive en ui/storage.js.
import { bindRng } from './rng.js';
import { UI_KEYS, defaultUiState, validateState } from './state.js';

/** Clave de localStorage. Cambia junto con CURRENT_STATE_VERSION: las partidas antiguas se ignoran. */
export const SAVE_KEY = 'liga-manager-fm-save-v17';

/** Guarda la partida sin el estado de interfaz (pestañas, selección): ver UI_KEYS. */
export function serializeState(state, { pretty = false } = {}) {
  const saved = { ...state };
  UI_KEYS.forEach((key) => delete saved[key]);
  return pretty ? JSON.stringify(saved, null, 2) : JSON.stringify(saved);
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
  return valid ? bindRng(Object.assign(valid, defaultUiState(valid))) : null;
}
