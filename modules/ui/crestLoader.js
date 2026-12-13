// Muestra el escudo-archivo solo cuando ha cargado bien; si falta o falla, se queda el escudo genérico de debajo.
// 'load' y 'error' no burbujean: se escuchan en captura sobre el documento (vale para todo lo que se pinte después).
export function installCrestLoader(doc = document) {
  doc.addEventListener('load', (event) => {
    const img = event.target;
    if (!img?.classList?.contains('crest-img')) return;
    img.hidden = false;
    img.parentElement?.querySelector('svg.crest')?.setAttribute('hidden', '');
  }, true);
  doc.addEventListener('error', (event) => {
    const img = event.target;
    if (img?.classList?.contains('crest-img')) img.remove();
  }, true);
}
