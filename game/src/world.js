// The game's rules and state, with no drawing and no browser in it: two 5-a-side teams, ball
// physics, goals, the match clock, kickoffs and celebrations. step() advances one fixed step
// and returns what happened as bit flags, so the caller can react without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.
import {
  AI_SKILL, AUTOPILOT_SKILL, BALL, FORMATION, GOAL, MATCH_SECONDS, NUMBERS,
  PITCH, PLAYER_R, STEP, TEAMS, WIN_GOALS,
} from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_KICK = 4;
export const EVENT_WHISTLE = 8;

const CELEBRATION_SECONDS = 2.4;
const KICKOFF_SECONDS = 1.1;
const KICK_RANGE = 46;
const KICK_COOLDOWN = 0.35;
const CONFETTI_COUNT = 120;

const pitchRight = PITCH.x + PITCH.width;
const pitchBottom = PITCH.y + PITCH.height;
const pitchCentreY = PITCH.y + PITCH.height / 2;

function clamp(value, min, max) {
  return value < min ? min : value > max ? value : value;
}

function homeOf(team, role, index) {
  const spot = role === 'DF' ? FORMATION.DF[index] : FORMATION[role];
  const fx = team === 0 ? spot.fx : 1 - spot.fx;
  return { x: PITCH.x + fx * PITCH.width, y: PITCH.y + spot.fy * PITCH.height };
}

function goalX(team) {
  // The x of the goal the team attacks.
  return team === 0 ? pitchRight : PITCH.x;
}

function ownGoalX(team) {
  return team === 0 ? PITCH.x : pitchRight;
}

export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    const roles = ['GK', 'DF', 'DF', 'MF', 'ST'];
    for (let index = 0; index < roles.length; index += 1) {
      const role = roles[index];
      const number = role === 'DF' ? NUMBERS.DF[index - 1] : role === 'ST' ? NUMBERS.ST[team] : NUMBERS[role];
      const home = homeOf(team, role, role === 'DF' ? index - 1 : 0);
      players.push({
        team, role, number, homeX: home.x, homeY: home.y,
        x: home.x, y: home.y, vx: 0, vy: 0,
        speed: role === 'GK' ? 300 : role === 'ST' ? AI_SKILL[team].speed : AI_SKILL[team].speed - 8,
        kickCd: 0, isPlayer: team === 0 && role === 'ST',
      });
    }
  }
  const confetti = [];
  for (let index = 0; index < CONFETTI_COUNT; index += 1) {
    confetti.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, size: 4, color: '#ffffff', rot: 0, vr: 0, life: 0 });
  }
  const ball = { x: PITCH.x + PITCH.width / 2, y: pitchCentreY, vx: 0, vy: 0 };
  const state = {
    players, ball, confetti,
    score: [0, 0], clock: MATCH_SECONDS, elapsed: 0,
    phase: 'kickoff', phaseT: KICKOFF_SECONDS, lastScorer: -1, kickoffTeam: 0,
  };

  function resetPositions(kickoffTeam) {
    for (const player of players) {
      player.x = player.homeX;
      player.y = player.homeY;
      player.vx = 0;
      player.vy = 0;
      player.kickCd = 0;
    }
    // The kicking-off striker stands beside the ball.
    const striker = players.find((p) => p.team === kickoffTeam && p.role === 'ST');
    striker.x = PITCH.x + PITCH.width / 2 + (kickoffTeam === 0 ? -34 : 34);
    striker.y = pitchCentreY;
    ball.x = PITCH.x + PITCH.width / 2;
    ball.y = pitchCentreY;
    ball.vx = 0;
    ball.vy = 0;
  }

  function reset() {
    state.score[0] = 0;
    state.score[1] = 0;
    state.clock = MATCH_SECONDS;
    state.elapsed = 0;
    state.lastScorer = -1;
    state.kickoffTeam = 0;
    state.phase = 'kickoff';
    state.phaseT = KICKOFF_SECONDS;
    for (const piece of confetti) piece.active = false;
    resetPositions(0);
  }

  function spawnConfetti(team) {
    const colors = [TEAMS[team].kit, '#ffffff', '#f2c94c', TEAMS[team].kitDark];
    for (const piece of confetti) {
      piece.active = true;
      piece.x = PITCH.x + random() * PITCH.width;
      piece.y = PITCH.y + random() * PITCH.height * 0.35;
      piece.vx = (random() - 0.5) * 70;
      piece.vy = 55 + random() * 130;
      piece.size = 4 + random() * 5;
      piece.color = colors[Math.floor(random() * colors.length)];
      piece.rot = random() * Math.PI * 2;
      piece.vr = (random() - 0.5) * 9;
      piece.life = CELEBRATION_SECONDS + random() * 0.8;
    }
  }

  function kickBall(player, dx, dy, power) {
    const length = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / length) * power + player.vx * 0.2;
    ball.vy = (dy / length) * power + player.vy * 0.2;
    player.kickCd = KICK_COOLDOWN;
    return EVENT_KICK;
  }

  function tryKick(player, dx, dy, power) {
    const dist = Math.hypot(ball.x - player.x, ball.y - player.y);
    if (dist > KICK_RANGE || player.kickCd > 0) return 0;
    return kickBall(player, dx, dy, power);
  }

  function closestToBall(team, except) {
    let best = null;
    let bestDist = Infinity;
    for (const player of players) {
      if (player.team !== team || player === except || player.role === 'GK') continue;
      const dist = Math.hypot(ball.x - player.x, ball.y - player.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = player;
      }
    }
    return best;
  }

  function nearestOpponent(player) {
    let bestDist = Infinity;
    for (const other of players) {
      if (other.team === player.team) continue;
      const dist = Math.hypot(other.x - player.x, other.y - player.y);
      if (dist < bestDist) bestDist = dist;
    }
    return bestDist;
  }

  /** Where an outfield AI player runs, and what it does with the ball when it has it. */
  function aiControl(player, skill) {
    const gx = goalX(player.team);
    const gy = pitchCentreY;
    const distBall = Math.hypot(ball.x - player.x, ball.y - player.y);
    const distGoal = Math.hypot(gx - ball.x, gy - ball.y);
    const chaser = closestToBall(player.team, null);
    if (chaser === player) {
      if (distBall < KICK_RANGE && player.kickCd <= 0) {
        if (distGoal < skill.shootRange) {
          const aimY = gy + (random() - 0.5) * GOAL.width * 0.7;
          return { mx: 0, my: 0, kick: { dx: gx - ball.x, dy: aimY - ball.y }, power: BALL.kickSpeed };
        }
        if (nearestOpponent(player) < skill.passPressure) {
          // Pass to the teammate furthest upfield who is not marked.
          let bestMate = null;
          let bestScore = -Infinity;
          for (const mate of players) {
            if (mate.team !== player.team || mate === player || mate.role === 'GK') continue;
            const forward = (mate.x - player.x) * TEAMS[player.team].attack;
            const mark = nearestOpponent(mate);
            const score = forward * 0.7 + mark;
            if (score > bestScore) {
              bestScore = score;
              bestMate = mate;
            }
          }
          if (bestMate !== null) {
            return { mx: 0, my: 0, kick: { dx: bestMate.x + bestMate.vx * 0.2 - ball.x, dy: bestMate.y + bestMate.vy * 0.2 - ball.y }, power: 430 };
          }
        }
      }
      // Dribble: chase a point just behind the ball, on the goal side, so the run pushes it upfield.
      // The point sits inside contact range (player radius + ball radius is 24), so the chase
      // overlaps the ball and shoves it along instead of stopping short of it.
      const toGoalX = (gx - ball.x) / (distGoal || 1);
      const toGoalY = (gy - ball.y) / (distGoal || 1);
      return {
        mx: ball.x - toGoalX * 12 - player.x,
        my: ball.y - toGoalY * 12 - player.y,
        kick: null, power: 0,
      };
    }
    // Hold a shifted formation spot: partway from home toward the ball.
    const shift = player.role === 'DF' ? 0.42 : player.role === 'MF' ? 0.6 : 0.75;
    const tx = clamp(player.homeX + (ball.x - player.homeX) * shift, PITCH.x + 20, pitchRight - 20);
    const ty = clamp(player.homeY + (ball.y - player.homeY) * shift, PITCH.y + 20, pitchBottom - 20);
    return { mx: tx - player.x, my: ty - player.y, kick: null, power: 0 };
  }

  function gkControl(player) {
    const gx = ownGoalX(player.team) + (player.team === 0 ? 26 : -26);
    const distBall = Math.hypot(ball.x - player.x, ball.y - player.y);
    const ballComing = (player.team === 0 ? ball.vx < -60 : ball.vx > 60) && distBall < 200;
    if (distBall < 130 && (ballComing || distBall < 70)) {
      return { mx: ball.x - player.x, my: ball.y - player.y, kick: null, power: 0 };
    }
    const ty = clamp(ball.y, pitchCentreY - 68, pitchCentreY + 68);
    return { mx: gx - player.x, my: ty - player.y, kick: null, power: 0 };
  }

  function steer(player, control) {
    const length = Math.hypot(control.mx, control.my);
    if (length < 4) {
      player.vx *= Math.max(0, 1 - 10 * STEP);
      player.vy *= Math.max(0, 1 - 10 * STEP);
      return;
    }
    const nx = control.mx / length;
    const ny = control.my / length;
    const rate = 1 - Math.exp(-9 * STEP);
    player.vx += (nx * player.speed - player.vx) * rate;
    player.vy += (ny * player.speed - player.vy) * rate;
  }

  function movePlayers(control, autopilot) {
    let events = 0;
    for (const player of players) {
      if (player.kickCd > 0) player.kickCd -= STEP;
      let move;
      if (player.isPlayer) {
        move = control ?? aiControl(player, autopilot ? AUTOPILOT_SKILL : AI_SKILL[0]);
      } else if (player.role === 'GK') {
        move = gkControl(player);
      } else {
        move = aiControl(player, AI_SKILL[player.team]);
      }
      steer(player, move);
      if (move.kick !== null && player.kickCd <= 0) {
        // The kick only lands if the ball is actually at the player's feet.
        if (Math.hypot(ball.x - player.x, ball.y - player.y) <= KICK_RANGE) {
          events |= kickBall(player, move.kick.dx, move.kick.dy, move.power);
        }
      }
      player.x = clamp(player.x + player.vx * STEP, PITCH.x + PLAYER_R, pitchRight - PLAYER_R);
      player.y = clamp(player.y + player.vy * STEP, PITCH.y + PLAYER_R, pitchBottom - PLAYER_R);
    }
    return events;
  }

  function collideBall() {
    for (const player of players) {
      const dx = ball.x - player.x;
      const dy = ball.y - player.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER_R + BALL.radius;
      if (dist >= min || dist < 0.0001) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = player.x + nx * min;
      ball.y = player.y + ny * min;
      const playerNormal = player.vx * nx + player.vy * ny;
      const ballNormal = ball.vx * nx + ball.vy * ny;
      if (playerNormal > ballNormal) {
        ball.vx += nx * (playerNormal - ballNormal + 60);
        ball.vy += ny * (playerNormal - ballNormal + 60);
      }
      // A keeper parries a fast shot away instead of letting it through.
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      if (player.role === 'GK' && ballSpeed > 260) {
        ball.vx = -ball.vx * 0.45 + nx * 280;
        ball.vy += (random() - 0.5) * 320;
      }
    }
  }

  /**
   * One fixed step. `control` is the red striker's input ({mx, my, kick} or null to let the
   * autopilot play it); `autopilot` picks the sharper red skill for the staged scenes.
   * `attract` runs the title-screen backdrop: the ball bounces off the goal lines, no score.
   */
  function step(dt, control, autopilot, attract) {
    let events = 0;
    state.elapsed += dt;

    if (state.phase === 'kickoff') {
      state.phaseT -= dt;
      if (state.phaseT <= 0) {
        state.phase = 'play';
        events |= EVENT_WHISTLE;
      }
      return events;
    }
    if (state.phase === 'celebration') {
      state.phaseT -= dt;
      for (const piece of confetti) {
        if (!piece.active) continue;
        piece.x += piece.vx * dt;
        piece.y += piece.vy * dt;
        piece.rot += piece.vr * dt;
        piece.life -= dt;
        if (piece.life <= 0) piece.active = false;
      }
      if (state.phaseT <= 0) {
        for (const piece of confetti) piece.active = false;
        if (state.score[state.lastScorer] >= WIN_GOALS || state.clock <= 0) {
          state.phase = 'fulltime';
          events |= EVENT_FULLTIME | EVENT_WHISTLE;
        } else {
          state.kickoffTeam = 1 - state.lastScorer;
          resetPositions(state.kickoffTeam);
          state.phase = 'kickoff';
          state.phaseT = KICKOFF_SECONDS;
        }
      }
      return events;
    }
    if (state.phase === 'fulltime') return events;

    // phase === 'play'
    if (!attract) {
      state.clock -= dt;
      if (state.clock <= 0) {
        state.clock = 0;
        state.phase = 'fulltime';
        return events | EVENT_FULLTIME | EVENT_WHISTLE;
      }
    }

    if (control !== null && control.kick !== null) {
      const striker = players.find((p) => p.isPlayer);
      events |= tryKick(striker, control.kick.dx, control.kick.dy, control.kick.power);
    }
    events |= movePlayers(control, autopilot);
    collideBall();

    // Ball: friction, then the walls. A goal is the ball crossing an end line inside the mouth.
    const damp = Math.exp(-BALL.friction * dt);
    ball.vx *= damp;
    ball.vy *= damp;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > BALL.maxSpeed) {
      ball.vx = (ball.vx / speed) * BALL.maxSpeed;
      ball.vy = (ball.vy / speed) * BALL.maxSpeed;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.y < PITCH.y + BALL.radius) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.55;
    } else if (ball.y > pitchBottom - BALL.radius) {
      ball.y = pitchBottom - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.55;
    }
    const inMouth = Math.abs(ball.y - pitchCentreY) < GOAL.width / 2;
    if (ball.x < PITCH.x + BALL.radius) {
      if (inMouth && !attract) {
        state.score[1] += 1;
        state.lastScorer = 1;
        state.phase = 'celebration';
        state.phaseT = CELEBRATION_SECONDS;
        spawnConfetti(1);
        return events | EVENT_GOAL;
      }
      ball.x = PITCH.x + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.55;
    } else if (ball.x > pitchRight - BALL.radius) {
      if (inMouth && !attract) {
        state.score[0] += 1;
        state.lastScorer = 0;
        state.phase = 'celebration';
        state.phaseT = CELEBRATION_SECONDS;
        spawnConfetti(0);
        return events | EVENT_GOAL;
      }
      ball.x = pitchRight - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
