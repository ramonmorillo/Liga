// Avisos y confirmaciones propios (sustituyen a alert/confirm del navegador).
import { inboxFromResult } from '../engine/inbox.js';

let toastTimer = null;

/** Aviso breve en pantalla (no bloquea). */
export function toast(text, ok = true) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = text;
  el.className = `toast ${ok ? '' : 'toast-error'}`;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 5000);
}

/** Resultado de una acción del jugador `{ ok, message }`: se guarda en la bandeja y se muestra un aviso. */
export function notify(app, title, result) {
  inboxFromResult(app.state, title, result);
  toast(result.message, result.ok !== false);
}

/** Confirmación con ventana propia. Devuelve una promesa con true/false. */
export function confirmDialog(message) {
  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    const box = document.createElement('div');
    box.className = 'modal';
    box.setAttribute('role', 'dialog');
    const text = document.createElement('p');
    text.textContent = message;
    const yes = document.createElement('button');
    yes.className = 'btn primary';
    yes.textContent = 'Aceptar';
    const no = document.createElement('button');
    no.className = 'btn';
    no.textContent = 'Cancelar';
    const close = (value) => {
      backdrop.remove();
      resolve(value);
    };
    yes.addEventListener('click', () => close(true));
    no.addEventListener('click', () => close(false));
    box.append(text, yes, no);
    backdrop.append(box);
    document.body.append(backdrop);
    yes.focus();
  });
}
