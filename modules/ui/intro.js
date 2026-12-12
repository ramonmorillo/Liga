// Intro de RM Sports (vídeo de 10 s). Se ve una vez por sesión del navegador, se puede saltar,
// empieza sin sonido (los navegadores bloquean el audio automático) y no se muestra con `?sinintro`
// ni si el usuario prefiere movimiento reducido. No toca la partida ni el guardado.
const SEEN_KEY = 'liga-intro-visto';
const VIDEO = 'assets/intro-rm-sports.mp4';

function shouldPlay() {
  if (new URLSearchParams(location.search).has('sinintro')) return false;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return !sessionStorage.getItem(SEEN_KEY);
  } catch {
    return true;
  }
}

export function playIntro() {
  if (!shouldPlay()) return Promise.resolve();
  return new Promise((resolve) => {
    const box = document.createElement('div');
    box.className = 'intro-overlay';
    box.innerHTML = `<video src="${VIDEO}" autoplay muted playsinline preload="auto"></video>
      <div class="intro-controls"><button class="btn" data-intro="sound" aria-pressed="false">🔊 Activar sonido</button><button class="btn primary" data-intro="skip">Saltar intro</button></div>`;
    document.body.append(box);
    const video = box.querySelector('video');
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      try { sessionStorage.setItem(SEEN_KEY, '1'); } catch { /* sin almacenamiento de sesión: se verá otra vez */ }
      box.classList.add('intro-out');
      setTimeout(() => { box.remove(); resolve(); }, 350);
    };
    video.addEventListener('ended', close);
    video.addEventListener('error', close); // si el vídeo no carga, el juego sigue
    box.querySelector('[data-intro="skip"]').addEventListener('click', close);
    box.querySelector('[data-intro="sound"]').addEventListener('click', (event) => {
      video.muted = !video.muted;
      event.currentTarget.setAttribute('aria-pressed', String(!video.muted));
      event.currentTarget.textContent = video.muted ? '🔊 Activar sonido' : '🔇 Quitar sonido';
    });
    video.play().catch(() => {}); // si el navegador impide reproducir, queda el botón Saltar
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); }, { once: true });
  });
}
