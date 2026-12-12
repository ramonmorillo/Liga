// Bandeja de entrada: mensajes del juego para el jugador (directiva, resultados de acciones, avisos).
// Sin azar: los identificadores son un contador propio, así no se altera la semilla.
const MAX_MESSAGES = 100;

/**
 * Añade un mensaje al principio de la bandeja.
 * `action` opcional: { view, label } para que la interfaz ofrezca un botón que lleve a esa pantalla.
 */
export function addInbox(state, { type, title, text, action = null }) {
  state.inboxCounter = (state.inboxCounter || 0) + 1;
  state.inbox.unshift({
    id: `m${state.inboxCounter}`,
    season: state.season,
    matchday: state.currentMatchday,
    type,
    title,
    text,
    read: false,
    action,
  });
  state.inbox = state.inbox.slice(0, MAX_MESSAGES);
}

export function unreadCount(state) {
  return (state.inbox || []).filter((message) => !message.read).length;
}

export function markAllRead(state) {
  state.inbox.forEach((message) => {
    message.read = true;
  });
}

/** Convierte el resultado `{ ok, message }` de una acción del jugador en un mensaje de la bandeja. */
export function inboxFromResult(state, title, result) {
  addInbox(state, { type: result.ok === false ? 'aviso' : 'accion', title, text: result.message });
}
