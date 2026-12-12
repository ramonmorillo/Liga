// Guardado en el navegador: localStorage y exportar/importar JSON.
import { SAVE_KEY, deserializeState, serializeState } from '../core/save.js';
import { createNewGame } from '../engine/newGame.js';

export function saveGame(state) {
  localStorage.setItem(SAVE_KEY, serializeState(state));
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
