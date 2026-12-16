// Motor de partido por eventos. Un partido = PHASES posesiones; cada una puede acabar en ocasión, tiro y gol según los
// atributos enfrentados y las tácticas. El mismo código sirve para el modo rápido y el directo (con narración):
// el texto se decide sin azar, así los dos modos consumen EXACTAMENTE el mismo azar y dan el mismo resultado.
// El generador se pasa como parámetro explícito: `rand()` devuelve un número en [0, 1).
import { trainingMatchEffect } from './training.js';
import { ATTRIBUTES } from './attributes.js';
import { narrate } from './narration.js';
import { tacticEffects } from './tactics.js';

const A = Object.fromEntries(ATTRIBUTES.map((a, i) => [a.key, i]));
const REF = 13; // valor de referencia de un atributo medio de club

// Constantes de calibración (ver tests/calibrate.js).
export const K = {
  PHASES: 48,
  HOME: 1.125, // ventaja de local sobre las ocasiones
  CHANCE_BASE: 0.40, // probabilidad de ocasión en una posesión entre equipos iguales
  CHANCE_EXP: 1.3,
  CTRL_EXP: 1.2,
  XG_MIN: 0.03,
  XG_SPAN: 0.33,
  XG_SHAPE: 2.5,
  FIN_EXP: 1.1,
  GK_EXP: 1.0,
  PENALTY: 0.016,
  YELLOW: 0.095,
  DIRECT_RED: 0.0012,
  SECOND_YELLOW: 0.15, // con amarilla, solo un 15 % de las faltas acaba en doble amarilla (el jugador se contiene)
  INJURY: 0.007,
  OWN_GOAL: 0.012,
  RED_PENALTY: 0.9,
};

// Los jugadores sin atributos (equipos extranjeros simulados) rinden de forma plana según su valoración.
const attr = (p, key) => (p.attrs ? p.attrs[A[key]] : p.overall / 5);

const mean = (list, fn) => (list.length ? list.reduce((acc, p) => acc + fn(p), 0) / list.length : REF * 0.7);

/** Perfil de un once: medias de atributos (1–20) por función, ajustadas por la condición física. */
function buildProfile(players, team) {
  // Condición física, moral y forma modulan el rendimiento (equipos extranjeros simulados: valores planos).
  const cond = (p) => (0.8 + (0.2 * p.energy) / 100) * (0.97 + (0.03 * (p.morale ?? 75)) / 100) * (0.97 + (0.03 * (p.form ?? 75)) / 100);
  const at = (p, key) => attr(p, key) * cond(p);
  const by = (pos) => players.filter((p) => p.position === pos);
  const [gk, def, mid, fwd] = [by('POR'), by('DEF'), by('MED'), by('DEL')];
  const creators = [...mid, ...fwd];
  const keeper = gk[0];
  const fx = team ? trainingMatchEffect(team) : null;
  const profile = {
    creation: mean(creators, (p) => (at(p, 'pas') + at(p, 'vis') + at(p, 'reg') + at(p, 'des')) / 4),
    finishing: mean([...fwd, ...fwd, ...mid], (p) => at(p, 'fin')),
    defense: 0.65 * mean(def, (p) => (at(p, 'mar') + at(p, 'ent') + at(p, 'col') + at(p, 'cab')) / 4)
      + 0.35 * mean(mid, (p) => (at(p, 'ent') + at(p, 'col') + at(p, 'mar')) / 3),
    build: mean([...mid, ...def], (p) => (at(p, 'pas') + at(p, 'con') + at(p, 'dec')) / 3),
    press: mean(creators, (p) => (at(p, 'res') + at(p, 'agr') + at(p, 'ent')) / 3),
    keeper: keeper ? (2 * at(keeper, 'ref') + at(keeper, 'man') + at(keeper, 'col')) / 4 : REF * 0.6,
  };
  // El entrenamiento de la semana (puesta a punto y foco) escala el perfil: ver training.js.
  return fx ? Object.fromEntries(Object.entries(profile).map(([k, v]) => [k, v * fx.all * (fx[k] || 1)])) : profile;
}

function makeSide(team, lineup, tactics, coachPenalty) {
  const byId = new Map(team.squad.map((p) => [p.id, p]));
  const players = lineup.starters.map((id) => byId.get(id)).filter(Boolean);
  const bench = (lineup.bench || []).map((id) => byId.get(id)).filter(Boolean);
  const side = {
    team, players, bench, tactics, coachPenalty, subs: 0, goals: 0, shots: 0, sot: 0, xg: 0, ball: 0, reds: 0,
    yellow: new Set(), off: new Set(), talk: { attack: 1, defense: 1 }, start: [...players],
  };
  refreshSide(side);
  return side;
}

function refreshSide(side) {
  side.profile = buildProfile(side.players, side.team);
  side.fx = tacticEffects(side.tactics);
}

/** Crea un partido listo para jugarse por tramos (`playUntil`). `rand` es el generador explícito. */
export function createMatch(homeTeam, awayTeam, homeLineup, awayLineup, rand, opts = {}) {
  const penalty = (team) => (team.coach ? opts.coachFit?.(team) ?? 1 : 0.93);
  // Los minutos de todas las posesiones se fijan al crear el partido: jugarlo de golpe o por tramos da el mismo resultado.
  const minutes = Array.from({ length: K.PHASES }, (_, i) => Math.min(90, Math.floor(((i + 0.5 + (rand() - 0.5) * 0.9) * 90) / K.PHASES) + 1));
  return {
    rand,
    minutes,
    narrate: Boolean(opts.narrate),
    sides: [
      makeSide(homeTeam, homeLineup, { ...homeTeam.tactics }, penalty(homeTeam)),
      makeSide(awayTeam, awayLineup, { ...awayTeam.tactics }, penalty(awayTeam)),
    ],
    phase: 0,
    minute: 0,
    events: [],
    perf: new Map(),
  };
}

const pickWeighted = (rand, items, weight) => {
  let total = 0;
  const w = items.map((item) => {
    const value = Math.max(0.01, weight(item));
    total += value;
    return value;
  });
  let u = rand() * total;
  for (let i = 0; i < items.length; i += 1) {
    u -= w[i];
    if (u <= 0) return items[i];
  }
  return items.at(-1);
};

const credit = (m, player, points) => m.perf.set(player.id, (m.perf.get(player.id) || 0) + points);

function addEvent(m, minute, type, sideIndex, player, extra = {}) {
  const event = { minute: String(minute), type, side: sideIndex === 0 ? 'home' : 'away', playerId: player.id, playerName: `${player.name} ${player.surname}`, ...extra };
  if (m.narrate) event.text = narrate(event, m.sides[sideIndex].team.name);
  m.events.push(event);
  return event;
}

/** Quita a un jugador del campo; si hay banquillo, entra uno de su posición (o el mejor disponible). */
function leavePitch(m, sideIndex, player, replace = true) {
  const side = m.sides[sideIndex];
  side.players = side.players.filter((p) => p !== player);
  if (replace && side.subs < 5 && side.bench.length) {
    const same = side.bench.filter((p) => p.position === player.position);
    const incoming = (same.length ? same : side.bench).reduce((a, b) => (b.overall > a.overall ? b : a));
    side.bench = side.bench.filter((p) => p !== incoming);
    side.players.push(incoming);
    side.subs += 1;
  }
  refreshSide(side);
}

/** Cambio manual (partido en directo). Devuelve { ok, message }. */
export function substitute(m, sideIndex, outId, inId) {
  const side = m.sides[sideIndex];
  const out = side.players.find((p) => p.id === outId);
  const incoming = side.bench.find((p) => p.id === inId);
  if (!out || !incoming) return { ok: false, message: 'Cambio no válido' };
  if ((out.position === 'POR') !== (incoming.position === 'POR')) return { ok: false, message: 'El portero solo puede cambiarse por otro portero' };
  if (side.subs >= 5) return { ok: false, message: 'Ya has hecho 5 cambios' };
  side.players = side.players.map((p) => (p === out ? incoming : p));
  side.bench = side.bench.filter((p) => p !== incoming);
  side.subs += 1;
  refreshSide(side);
  return { ok: true, message: `Entra ${incoming.name} ${incoming.surname}`, out, incoming };
}

const TALKS = {
  exigir: { attack: 1.03, defense: 0.99 },
  elogiar: { attack: 1.01, defense: 1.01 },
  calma: { attack: 0.99, defense: 1.02 },
};

/** Charla del descanso: pequeño efecto sobre el resto del partido ('exigir', 'elogiar' o 'calma'). */
export function setTalk(m, sideIndex, kind) {
  m.sides[sideIndex].talk = { ...(TALKS[kind] || { attack: 1, defense: 1 }) };
}

export function setTactics(m, sideIndex, tactics) {
  const side = m.sides[sideIndex];
  side.tactics = { ...side.tactics, ...tactics };
  refreshSide(side);
}

function attackPhase(m, a, d, aIdx, minute) {
  const rand = m.rand;
  const af = a.fx;
  const df = d.fx;
  const pa = a.profile;
  const pd = d.profile;
  const redA = K.RED_PENALTY ** a.reds;
  const redD = K.RED_PENALTY ** d.reds;
  const home = aIdx === 0 ? K.HOME : 1;
  const fatigue = minute > 60 ? 1 - af.fatigue * ((minute - 60) / 30) : 1;
  const creation = pa.creation * af.attack * a.coachPenalty * redA * fatigue * home * a.talk.attack;
  const defense = pd.defense * df.defense * d.coachPenalty * redD * d.talk.defense;
  const pChance = Math.min(0.7, K.CHANCE_BASE * (creation / defense) ** K.CHANCE_EXP * af.pace);

  // Disciplina (siempre se consume el mismo azar, haya o no ocasión).
  const foulU = rand();
  const redU = rand();
  const injU = rand();
  const chanceU = rand();

  if (foulU < K.YELLOW) {
    const culprit = pickWeighted(rand, d.players.filter((p) => p.position !== 'POR'), (p) => attr(p, 'agr') + (p.position === 'DEF' ? 4 : p.position === 'MED' ? 3 : 0));
    if (d.yellow.has(culprit.id)) {
      if (redU < K.SECOND_YELLOW) {
        addEvent(m, minute, 'red', 1 - aIdx, culprit, { reason: 'doble amarilla' });
        d.off.add(culprit.id);
        d.reds += 1;
        leavePitch(m, 1 - aIdx, culprit, false);
      }
    } else {
      d.yellow.add(culprit.id);
      addEvent(m, minute, 'yellow', 1 - aIdx, culprit);
      credit(m, culprit, -0.3);
    }
  } else if (redU < K.DIRECT_RED) {
    const culprit = pickWeighted(rand, d.players.filter((p) => p.position !== 'POR'), (p) => attr(p, 'agr'));
    addEvent(m, minute, 'red', 1 - aIdx, culprit, { reason: 'roja directa' });
    d.off.add(culprit.id);
    d.reds += 1;
    leavePitch(m, 1 - aIdx, culprit, false);
  }
  const loadFactor = 1 + (100 - (d.players.reduce((acc, p) => acc + p.energy, 0) + a.players.reduce((acc, p) => acc + p.energy, 0)) / Math.max(1, d.players.length + a.players.length)) / 60;
  if (injU < K.INJURY * loadFactor) {
    // Más probable en el equipo más cansado y en los jugadores con menos condición.
    const tired = (s) => 100 - s.players.reduce((acc, p) => acc + p.energy, 0) / Math.max(1, s.players.length);
    const sideIdx = rand() < tired(m.sides[aIdx]) / Math.max(1, tired(m.sides[0]) + tired(m.sides[1])) ? aIdx : 1 - aIdx;
    const hurt = pickWeighted(rand, m.sides[sideIdx].players, (p) => 22 - attr(p, 'res') + (100 - p.energy) / 4);
    const severity = ['leve', 'moderada', 'grave'][Math.floor(rand() * 3)];
    addEvent(m, minute, 'injury', sideIdx, hurt, { severity });
    leavePitch(m, sideIdx, hurt, true);
  }

  if (chanceU >= pChance || !a.players.length) return;

  // Ocasión: calidad (xG), tirador y resultado.
  const isPenalty = rand() < K.PENALTY;
  const xg = isPenalty ? 0.76 : K.XG_MIN + K.XG_SPAN * rand() ** K.XG_SHAPE;
  const shooterPool = a.players.filter((p) => p.position !== 'POR');
  const shooter = isPenalty
    ? shooterPool.reduce((x, y) => (attr(y, 'fin') > attr(x, 'fin') ? y : x))
    : pickWeighted(rand, shooterPool, (p) => (p.position === 'DEL' ? 7 : p.position === 'MED' ? 2.5 : 0.6) * (attr(p, 'fin') / REF) ** 2);
  const pGoal = Math.max(0.005, Math.min(0.92, (xg * (attr(shooter, 'fin') / REF) ** K.FIN_EXP) / (pd.keeper / REF) ** K.GK_EXP));
  a.shots += 1;
  a.xg += xg;
  const shotU = rand();
  const saveU = rand();
  credit(m, shooter, 0.4);
  if (shotU < pGoal) {
    a.sot += 1;
    a.goals += 1;
    const ownGoal = !isPenalty && rand() < K.OWN_GOAL;
    if (ownGoal) {
      const unlucky = pickWeighted(rand, d.players.filter((p) => p.position !== 'POR'), () => 1);
      addEvent(m, minute, 'ownGoal', 1 - aIdx, unlucky, { beneficiary: aIdx === 0 ? 'home' : 'away' });
      credit(m, unlucky, -1);
      return;
    }
    let assister = null;
    const assistU = rand();
    if (!isPenalty && assistU < 0.75) {
      assister = pickWeighted(rand, a.players.filter((p) => p !== shooter && p.position !== 'POR'), (p) => attr(p, 'pas') * (p.position === 'MED' ? 1.5 : 1));
      credit(m, assister, 1.5);
    }
    credit(m, shooter, 3);
    addEvent(m, minute, isPenalty ? 'penalty' : 'goal', aIdx, shooter, assister ? { assistId: assister.id, assistName: `${assister.name} ${assister.surname}` } : {});
  } else {
    const saved = saveU < Math.max(0.1, Math.min(0.8, 0.34 + 0.025 * (pd.keeper - REF)));
    const keeper = d.players.find((p) => p.position === 'POR');
    // Solo informativo (no consume azar): penalti fallado en todos los partidos; paradas solo en el modo directo.
    if (isPenalty) addEvent(m, minute, 'penaltyMiss', aIdx, shooter, { saved });
    else if (saved && keeper && m.narrate) addEvent(m, minute, 'save', 1 - aIdx, keeper, { shooterName: `${shooter.name} ${shooter.surname}` });
    if (saved) {
      a.sot += 1; // parada
      if (keeper) credit(m, keeper, 0.8);
    }
  }
}

/** Juega las posesiones pendientes hasta el minuto indicado (90 = partido completo). */
export function playUntil(m, untilMinute = 90) {
  const total = K.PHASES;
  m.minute = Math.max(m.minute, Math.min(90, untilMinute));
  while (m.phase < total) {
    const minute = m.minutes[m.phase];
    if (minute > untilMinute) break;
    const [home, away] = m.sides;
    const ctrl = (s, o) => s.profile.build * s.fx.build * s.coachPenalty * (REF / (o.profile.press * o.fx.press)) ** 0.3;
    const cHome = ctrl(home, away) * K.HOME ** 0.5;
    const cAway = ctrl(away, home);
    const pHome = cHome ** K.CTRL_EXP / (cHome ** K.CTRL_EXP + cAway ** K.CTRL_EXP);
    const homeBall = m.rand() < pHome;
    m.phase += 1;
    if (homeBall) {
      home.ball += 1;
      attackPhase(m, home, away, 0, minute);
    } else {
      away.ball += 1;
      attackPhase(m, away, home, 1, minute);
    }
  }
  return m;
}

/** Cierra el partido y devuelve las estadísticas y eventos (sin atribuir asistencia ni resumen: los pone match.js). */
export function finishMatch(m) {
  playUntil(m, 90);
  const [home, away] = m.sides;
  [home, away].forEach((side) => {
    side.start.forEach((p) => { p.minutesWeek = side.off.has(p.id) ? 60 : 90; });
    side.players.forEach((p) => { if (!side.start.includes(p)) p.minutesWeek = 30; });
  });
  const totalBall = Math.max(1, home.ball + away.ball);
  const homeGoals = home.goals;
  const awayGoals = away.goals;
  const winnerSide = homeGoals === awayGoals ? null : homeGoals > awayGoals ? home : away;
  let mvp = null;
  let best = -Infinity;
  [home, away].forEach((side) => {
    [...side.players, ...side.bench].forEach((p) => {
      const clean = (p.position === 'POR' || p.position === 'DEF') && (side === home ? awayGoals : homeGoals) === 0 ? 1 : 0;
      const score = (m.perf.get(p.id) || 0) + clean + (side === winnerSide ? 0.5 : 0) + p.overall / 400;
      if (score > best) {
        best = score;
        mvp = p;
      }
    });
  });
  return {
    homeGoals,
    awayGoals,
    homePossession: Math.round((100 * home.ball) / totalBall),
    awayPossession: 100 - Math.round((100 * home.ball) / totalBall),
    homeShots: home.shots,
    awayShots: away.shots,
    homeShotsOnTarget: home.sot,
    awayShotsOnTarget: away.sot,
    homeXg: Number(home.xg.toFixed(2)),
    awayXg: Number(away.xg.toFixed(2)),
    events: m.events,
    mvp: mvp ? `${mvp.name} ${mvp.surname}` : '—',
  };
}
