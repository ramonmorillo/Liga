// Tema del juego: los colores del club del usuario tiñen botones, menú y fondos (variables CSS --club / --club2).
const FALLBACK = ['#38d6ff', '#1d4ed8'];

function luminance(hex) {
  const n = parseInt(String(hex).replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Elige colores legibles sobre fondo oscuro: ni casi blanco ni casi negro. */
export function themeColors(colors) {
  const usable = (colors || []).filter((c) => /^#[0-9a-f]{6}$/i.test(c) && luminance(c) > 0.04 && luminance(c) < 0.8);
  return [usable[0] || FALLBACK[0], usable[1] || usable[0] || FALLBACK[1]];
}

export function applyTheme(team) {
  const [c1, c2] = themeColors(team?.colors);
  const style = document.documentElement.style;
  style.setProperty('--club', c1);
  style.setProperty('--club2', c2);
}

export function clearTheme() {
  const style = document.documentElement.style;
  style.removeProperty('--club');
  style.removeProperty('--club2');
}
