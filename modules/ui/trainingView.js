import { ensureTraining, FOCUS, INTENSITY, LOW_ENERGY, sharpnessOf, trainingMatchEffect } from '../engine/training.js';

export function trainingPanel(team, editable) {
  ensureTraining(team);
  const select = (key, list) => (editable
    ? `<select data-action="training" data-team="${team.id}" data-key="${key}">${list.map((v) => `<option value="${v}" ${team.training[key] === v ? 'selected' : ''}>${v}</option>`).join('')}</select>`
    : `<strong>${team.training[key]}</strong>`);
  const sharp = Math.round(sharpnessOf(team));
  const effect = Math.round((trainingMatchEffect(team).all - 1) * 1000) / 10;
  const tone = sharp >= 70 ? 'ok' : sharp >= 50 ? 'mid' : 'bad';
  const tired = team.squad.filter((p) => p.energy < LOW_ENERGY).length;
  return `<div class="training-panel"><h4>Entrenamiento semanal</h4>
    <p class="small">Cada fecha es una semana. Más intensidad = más mejora al final de temporada, pero más cansancio y riesgo de lesión. Si entrenas poco el equipo se oxida; si entrenas fuerte con la plantilla cansada, también rinde peor.</p>
    <div class="sharp"><span>Puesta a punto <b>${sharp}</b>/100</span><div class="sharp-bar ${tone}"><i style="width:${sharp}%"></i></div><span class="small">Rendimiento en partido: <b>${effect >= 0 ? '+' : ''}${effect}%</b>${team.training.focus === 'equilibrado' ? '' : ` · foco «${team.training.focus}» da un extra`}</span></div>
    <div class="form-row"><label>Enfoque ${select('focus', FOCUS)}</label><label>Intensidad ${select('intensity', INTENSITY)}</label></div>
    <p class="small">Cuerpo técnico · Preparación física ${team.staff.fitness} · Técnica ${team.staff.technical} · Porteros ${team.staff.goalkeeping} · Ojeadores ${team.staff.scouting} · Jugadores con condición &lt; ${LOW_ENERGY}: <strong>${tired}</strong></p></div>`;
}
