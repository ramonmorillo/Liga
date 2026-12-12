import { ensureTraining, FOCUS, INTENSITY, LOW_ENERGY } from '../engine/training.js';

export function trainingPanel(team, editable) {
  ensureTraining(team);
  const select = (key, list) => (editable
    ? `<select data-action="training" data-team="${team.id}" data-key="${key}">${list.map((v) => `<option value="${v}" ${team.training[key] === v ? 'selected' : ''}>${v}</option>`).join('')}</select>`
    : `<strong>${team.training[key]}</strong>`);
  const tired = team.squad.filter((p) => p.energy < LOW_ENERGY).length;
  return `<div class="training-panel"><h4>Entrenamiento semanal</h4>
    <p class="small">Cada fecha es una semana. Más intensidad = más mejora al final de temporada, pero más cansancio y riesgo de lesión; el descanso recupera la condición.</p>
    <div class="form-row"><label>Enfoque ${select('focus', FOCUS)}</label><label>Intensidad ${select('intensity', INTENSITY)}</label></div>
    <p class="small">Cuerpo técnico · Preparación física ${team.staff.fitness} · Técnica ${team.staff.technical} · Porteros ${team.staff.goalkeeping} · Ojeadores ${team.staff.scouting} · Jugadores con condición &lt; ${LOW_ENERGY}: <strong>${tired}</strong></p></div>`;
}
