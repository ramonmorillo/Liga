import { CLUBS_DRAFT_SEASON } from '../../data/clubs.js';

export function helpView(state) {
  const review = state.clubsReviewed
    ? '<p>✅ La lista de clubes está marcada como revisada.</p>'
    : `<p>⚠ <strong>LISTA PENDIENTE DE REVISIÓN.</strong> La lista de clubes (borrador ${CLUBS_DRAFT_SEASON}) se escribió de memoria. Contrástala con la temporada que quieras simular y, cuando esté bien, valídala.</p>
       <button class="btn primary" data-action="review-clubs">Marcar la lista como revisada</button>`;
  return `<div class="grid">
    <section class="card"><h2>Ayuda y aviso legal</h2>
      <p><strong>Juego no oficial y no afiliado</strong> a ninguna liga, club, jugador o federación. Los nombres de clubes se usan solo como referencia; los jugadores, entrenadores y directivos son inventados. No hay escudos ni imágenes de marca.</p>
      <p>Prestigio, presupuesto y fuerza de cada club son estimaciones ajustables, no datos oficiales.</p>
    </section>
    <section class="card"><h2>Lista de clubes</h2>${review}</section>
  </div>`;
}
