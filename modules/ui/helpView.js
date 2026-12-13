import { CLUBS_DRAFT_SEASON } from '../../data/clubs.js';

export function helpView(state) {
  const review = state.clubsReviewed
    ? '<p>✅ La lista de clubes está marcada como revisada.</p>'
    : `<p>⚠ <strong>LISTA PENDIENTE DE REVISIÓN.</strong> La lista de clubes (borrador ${CLUBS_DRAFT_SEASON}) se escribió de memoria. Contrástala con la temporada que quieras simular y, cuando esté bien, valídala.</p>
       <button class="btn primary" data-action="review-clubs">Marcar la lista como revisada</button>`;
  return `<div class="grid">
    <section class="card"><h2>Ayuda y aviso legal</h2>
      <p><strong>Juego no oficial y no afiliado</strong> a ninguna liga, club, jugador o federación. Los nombres de clubes se usan solo como referencia; los jugadores, entrenadores y directivos son inventados. Los escudos son marcas registradas de sus clubes y de LaLiga, usados solo como referencia.</p>
      <p>Prestigio, presupuesto y fuerza de cada club son estimaciones ajustables, no datos oficiales.</p>
    </section>
    <section class="card"><h2>Cómo se juega</h2>
      <ul>
        <li><strong>Dashboard:</strong> «Simular fecha» juega una semana; «Continuar» juega hasta 5 fechas y se para si te llega un mensaje nuevo. «Jugar mi partido en directo» te deja cambiar tácticas y sustituciones durante el partido.</li>
        <li><strong>Equipos → tu club:</strong> plantilla, once titular, táctica, <em>entrenamiento semanal</em> (cada fecha es una semana) y cuerpo técnico. Vigila la condición: un jugador cansado rinde menos y se lesiona más.</li>
        <li><strong>Mercado:</strong> solo hay jugadores en su último año de contrato. De los rivales ves una franja de valoración; pide informes a tu ojeador para una estimación (con error). Puedes ofertar (te pueden contraofertar), pagar la cláusula o renovar a los tuyos.</li>
        <li><strong>Bandeja:</strong> avisos de la directiva, alineación y mercado. La directiva te pone un objetivo cada temporada y su confianza en ti sube o baja.</li>
      </ul>
    </section>
    <section class="card"><h2>Lista de clubes</h2>${review}</section>
  </div>`;
}
