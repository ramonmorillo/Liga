// Guardado en el navegador: localStorage y exportar/importar JSON.
import { SAVE_KEY, deserializeState, serializeState } from '../core/save.js';
import { stripMatchDetail } from '../engine/archive.js';
import { createNewGame } from '../engine/newGame.js';

/**
 * Guarda en localStorage sin lanzar excepciones. Devuelve { ok, emergency, error }.
 * Si no cabe (cuota llena), vacía el detalle de los partidos de la temporada en curso y lo reintenta una vez.
 */
export function saveGame(state) {
  try {
    localStorage.setItem(SAVE_KEY, serializeState(state));
    return { ok: true, emergency: false };
  } catch {
    try {
      stripMatchDetail(state);
      localStorage.setItem(SAVE_KEY, serializeState(state));
      return { ok: true, emergency: true };
    } catch (error) {
      return { ok: false, emergency: true, error: error?.message || 'almacenamiento lleno' };
    }
  }
}

export function loadGame() {
  const raw = localStorage.getItem(SAVE_KEY);
  return raw ? deserializeState(raw) : null;
}

export function clearGame() {
  localStorage.removeItem(SAVE_KEY);
}

export function ensureGame() {
  return loadGame() || createNewGame();
}

export function exportGame(state) {
  const blob = new Blob([serializeState(state, { pretty: true })], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `liga-sim-temporada-${state.season}-j${state.currentMatchday}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function importGame(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const state = deserializeState(reader.result);
      if (state) resolve(state);
      else reject(new Error('JSON inválido o de otra versión del juego'));
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.readAsText(file);
  });
}
