export function moreView(state) {
  const tile = (ico, title, text, attrs) => `<button class="tile" ${attrs}><span class="tile-ico">${ico}</span><strong>${title}</strong><span class="small">${text}</span></button>`;
  return `<section class="card"><h2>Más opciones</h2>
    <div class="tiles">
      ${tile('📜', 'Historia', 'Temporadas pasadas, campeones y clasificaciones', 'data-go="history"')}
      ${tile('🏅', 'Palmarés', 'Trofeos de tu club y de la liga', 'data-go="honours"')}
      ${tile('🔚', 'Fin de temporada', 'Cierre, ascensos y descensos', 'data-go="endSeason"')}
      ${tile('❓', 'Ayuda', 'Cómo se juega y aviso legal', 'data-go="help"')}
      ${tile('💾', 'Exportar partida', 'Descarga tu partida como archivo', 'data-app="export"')}
      ${tile('📂', 'Importar partida', 'Carga un archivo exportado', 'data-app="import"')}
      ${tile('🏠', 'Menú principal', 'Volver a la pantalla de inicio', 'data-app="menu"')}
      ${tile('🆕', 'Nueva partida', 'Empieza de cero con otro club', 'data-app="new"')}
    </div>
    <p class="small">Partida de ${state.manager?.name || 'Mánager'} · se guarda sola en este navegador.</p>
  </section>`;
}
