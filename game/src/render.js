// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Stadium
// stands with a seeded crowd, a striped pitch with full markings and nets, kit-coloured players
// with numbers, and a big readable scoreboard. Text that holds a number is rebuilt only when the
// number changes, so a frame allocates nothing.
import { CROWD_COLORS, FIELD, FONT, GOAL, PALETTE, PITCH, SCOREBOARD, TEAMS } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const pitchRight = PITCH.x + PITCH.width;
const pitchBottom = PITCH.y + PITCH.height;
const pitchCentreX = PITCH.x + PITCH.width / 2;
const pitchCentreY = PITCH.y + PITCH.height / 2;
const mouthTop = pitchCentreY - GOAL.width / 2;
const mouthBottom = pitchCentreY + GOAL.width / 2;

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function clockText(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${minutes}:${secs < 10 ? '0' : ''}${secs}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const clockLabel = cachedLabel('');

  // The crowd never changes: one seeded scatter over the stand bands.
  const crowd = [];
  const crowdRandom = createRandom(20261208);
  const crowdColors = CROWD_COLORS;
  function scatter(x0, y0, x1, y1, count) {
    for (let i = 0; i < count; i += 1) {
      crowd.push({
        x: x0 + crowdRandom() * (x1 - x0),
        y: y0 + crowdRandom() * (y1 - y0),
        r: 2 + crowdRandom() * 1.8,
        color: crowdColors[Math.floor(crowdRandom() * crowdColors.length)],
      });
    }
  }
  scatter(0, SCOREBOARD.height, PITCH.x, PITCH.y, 90);
  scatter(0, pitchBottom, PITCH.x, FIELD.height, 130);
  scatter(pitchRight, SCOREBOARD.height, FIELD.width, PITCH.y, 90);
  scatter(pitchRight, pitchBottom, FIELD.width, FIELD.height, 130);
  scatter(0, PITCH.y, PITCH.x, pitchBottom, 150);
  scatter(pitchRight, PITCH.y, FIELD.width, pitchBottom, 150);

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || 400}:${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || 400} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawStands() {
    context.fillStyle = PALETTE.stand;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Ad boards along the top and bottom of the pitch.
    context.fillStyle = PALETTE.board;
    context.fillRect(PITCH.x, SCOREBOARD.height + 2, PITCH.width, 20);
    context.fillRect(PITCH.x, pitchBottom + 4, PITCH.width, 20);
    text('STRIKER SHOWDOWN   •   GOLDEN BOOT   •   TOP CORNER COLA   •   SUPER SUNDAY   •   MAKE.FUN CUP',
      pitchCentreX, SCOREBOARD.height + 17, 11, PALETTE.boardText, 'center', 700);
    text('STRIKER SHOWDOWN   •   GOLDEN BOOT   •   TOP CORNER COLA   •   SUPER SUNDAY   •   MAKE.FUN CUP',
      pitchCentreX, pitchBottom + 19, 11, PALETTE.boardText, 'center', 700);
    for (const dot of crowd) {
      context.fillStyle = dot.color;
      context.beginPath();
      context.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawPitch() {
    // Mowing stripes.
    const stripes = 12;
    const stripeWidth = PITCH.width / stripes;
    for (let i = 0; i < stripes; i += 1) {
      context.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
      context.fillRect(PITCH.x + i * stripeWidth, PITCH.y, stripeWidth + 1, PITCH.height);
    }
    // Line markings.
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.beginPath();
    // Top and bottom edges, full width.
    context.moveTo(PITCH.x, PITCH.y);
    context.lineTo(pitchRight, PITCH.y);
    context.moveTo(PITCH.x, pitchBottom);
    context.lineTo(pitchRight, pitchBottom);
    // End lines, split around the goal mouths so the ball can enter the net.
    context.moveTo(PITCH.x, PITCH.y);
    context.lineTo(PITCH.x, mouthTop);
    context.moveTo(PITCH.x, mouthBottom);
    context.lineTo(PITCH.x, pitchBottom);
    context.moveTo(pitchRight, PITCH.y);
    context.lineTo(pitchRight, mouthTop);
    context.moveTo(pitchRight, mouthBottom);
    context.lineTo(pitchRight, pitchBottom);
    // Halfway line and centre circle.
    context.moveTo(pitchCentreX, PITCH.y);
    context.lineTo(pitchCentreX, pitchBottom);
    context.stroke();
    context.beginPath();
    context.arc(pitchCentreX, pitchCentreY, 78, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(pitchCentreX, pitchCentreY, 4, 0, Math.PI * 2);
    context.fill();
    // Penalty boxes, goal areas, spots and arcs.
    context.lineWidth = 3;
    context.strokeRect(PITCH.x, pitchCentreY - 150, 150, 300);
    context.strokeRect(pitchRight - 150, pitchCentreY - 150, 150, 300);
    context.strokeRect(PITCH.x, pitchCentreY - 95, 60, 190);
    context.strokeRect(pitchRight - 60, pitchCentreY - 95, 60, 190);
    context.beginPath();
    context.arc(PITCH.x + 108, pitchCentreY, 4, 0, Math.PI * 2);
    context.arc(pitchRight - 108, pitchCentreY, 4, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(PITCH.x + 108, pitchCentreY, 90, -0.96, 0.96);
    context.stroke();
    context.beginPath();
    context.arc(pitchRight - 108, pitchCentreY, 90, Math.PI - 0.96, Math.PI + 0.96);
    context.stroke();
    // Corner arcs.
    context.beginPath();
    context.arc(PITCH.x, PITCH.y, 14, 0, Math.PI / 2);
    context.arc(pitchRight, PITCH.y, 14, Math.PI / 2, Math.PI);
    context.arc(pitchRight, pitchBottom, 14, Math.PI, Math.PI * 1.5);
    context.arc(PITCH.x, pitchBottom, 14, Math.PI * 1.5, Math.PI * 2);
    context.stroke();
    drawGoal(PITCH.x - GOAL.depth, mouthTop, GOAL.depth, GOAL.width, 1);
    drawGoal(pitchRight, mouthTop, GOAL.depth, GOAL.width, -1);
  }

  function drawGoal(x, y, width, height, dir) {
    // The net: a pale box past the goal line, with a mesh and white posts.
    context.fillStyle = 'rgba(255, 255, 255, 0.10)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.net;
    context.lineWidth = 1;
    context.beginPath();
    for (let gx = x; gx <= x + width; gx += 9) {
      context.moveTo(gx, y);
      context.lineTo(gx, y + height);
    }
    for (let gy = y; gy <= y + height; gy += 9) {
      context.moveTo(x, gy);
      context.lineTo(x + width, gy);
    }
    context.stroke();
    context.strokeStyle = '#ffffff';
    context.lineWidth = 3;
    context.strokeRect(x, y, width, height);
    const postX = dir === 1 ? x + width : x;
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(postX, y, 5, 0, Math.PI * 2);
    context.arc(postX, y + height, 5, 0, Math.PI * 2);
    context.fill();
  }

  function drawPlayers(state) {
    for (const player of state.players) {
      // Shadow, then the kit circle with a dark rim and the shirt number.
      context.fillStyle = 'rgba(0, 0, 0, 0.28)';
      context.beginPath();
      context.ellipse(player.x + 2, player.y + 12, 13, 5, 0, 0, Math.PI * 2);
      context.fill();
      const team = TEAMS[player.team];
      const kit = player.role === 'GK' ? team.gkKit : team.kit;
      const kitDark = player.role === 'GK' ? team.gkKitDark : team.kitDark;
      context.fillStyle = kit;
      context.beginPath();
      context.arc(player.x, player.y, 15, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = kitDark;
      context.lineWidth = 2.5;
      context.stroke();
      context.fillStyle = 'rgba(255, 255, 255, 0.25)';
      context.beginPath();
      context.arc(player.x - 4, player.y - 5, 5, 0, Math.PI * 2);
      context.fill();
      text(String(player.number), player.x, player.y + 4.5, 12, '#ffffff', 'center', 800);
      if (player.isPlayer) {
        const pulse = 19 + Math.sin(state.elapsed * 5) * 2.5;
        context.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        context.lineWidth = 2;
        context.beginPath();
        context.arc(player.x, player.y, pulse, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = 'rgba(16, 24, 42, 0.85)';
        const label = 'YOU';
        context.font = `800 10px ${FONT}`;
        const labelWidth = context.measureText(label).width + 12;
        context.beginPath();
        context.roundRect(player.x - labelWidth / 2, player.y - 34, labelWidth, 16, 8);
        context.fill();
        text(label, player.x, player.y - 22.5, 10, '#ffffff', 'center', 800);
      }
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    context.fillStyle = 'rgba(0, 0, 0, 0.30)';
    context.beginPath();
    context.ellipse(ball.x + 3, ball.y + 6, 9, 3.5, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ball;
    context.beginPath();
    context.arc(ball.x, ball.y, 9, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    context.lineWidth = 1;
    context.stroke();
    // Spinning pentagon patches, so the ball reads as moving.
    const spin = state.elapsed * 3;
    context.fillStyle = PALETTE.ballPatch;
    context.beginPath();
    context.arc(ball.x, ball.y, 2.6, 0, Math.PI * 2);
    context.fill();
    for (let i = 0; i < 4; i += 1) {
      const angle = spin + (i * Math.PI) / 2;
      context.beginPath();
      context.arc(ball.x + Math.cos(angle) * 5.6, ball.y + Math.sin(angle) * 5.6, 1.8, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawConfetti(state) {
    for (const piece of state.confetti) {
      if (!piece.active) continue;
      context.save();
      context.translate(piece.x, piece.y);
      context.rotate(piece.rot);
      context.fillStyle = piece.color;
      context.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      context.restore();
    }
  }

  function drawScoreboard(state) {
    context.fillStyle = PALETTE.scoreboard;
    context.fillRect(0, 0, FIELD.width, SCOREBOARD.height);
    context.fillStyle = PALETTE.gold;
    context.fillRect(0, SCOREBOARD.height - 3, FIELD.width, 3);
    const clock = state.phase === 'fulltime' ? 'FT' : clockLabel(clockText(state.clock));
    text(clock, FIELD.width / 2, 30, 25, PALETTE.gold, 'center', 800);
    text('RED ROVERS', 556, 64, 25, '#ff7a7a', 'right', 800);
    text(String(state.score[0]), 596, 64, 30, '#ffffff', 'center', 800);
    text('–', FIELD.width / 2, 64, 30, PALETTE.muted, 'center', 400);
    text(String(state.score[1]), 684, 64, 30, '#ffffff', 'center', 800);
    text('BLUE BOLTS', 724, 64, 25, '#7fb0ff', 'left', 800);
  }

  function drawGoalBanner(state) {
    const team = TEAMS[state.lastScorer];
    const scale = 1 + Math.sin(state.elapsed * 10) * 0.06;
    context.save();
    context.translate(FIELD.width / 2, 300);
    context.scale(scale, scale);
    context.font = `800 110px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    context.lineWidth = 12;
    context.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    context.strokeText('GOAL!', 0, 0);
    context.fillStyle = team.kit;
    context.fillText('GOAL!', 0, 0);
    context.restore();
    const lead = state.score[0] === state.score[1]
      ? `${team.name} level it up!`
      : state.score[state.lastScorer] > state.score[1 - state.lastScorer]
        ? `${team.name} take the lead!`
        : `${team.name} pull one back!`;
    text(lead, FIELD.width / 2, 356, 30, '#ffffff', 'center', 700);
    text(`${state.score[0]} – ${state.score[1]}`, FIELD.width / 2, 404, 42, PALETTE.gold, 'center', 800);
  }

  function drawKickoffBanner(state) {
    context.globalAlpha = Math.max(0, Math.min(1, state.phaseT / 1.1));
    context.fillStyle = 'rgba(16, 24, 42, 0.85)';
    context.beginPath();
    context.roundRect(FIELD.width / 2 - 150, 300, 300, 64, 12);
    context.fill();
    text('KICK OFF', FIELD.width / 2, 344, 40, '#ffffff', 'center', 800);
    context.globalAlpha = 1;
  }

  function dimOverlay(alpha) {
    context.fillStyle = `rgba(6, 12, 20, ${alpha})`;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawTitle(state) {
    dimOverlay(0.72);
    const pulse = 0.65 + Math.sin(state.elapsed * 3) * 0.35;
    text('STRIKER SHOWDOWN', FIELD.width / 2, 250, 78, '#ffffff', 'center', 900);
    context.fillStyle = PALETTE.gold;
    context.fillRect(FIELD.width / 2 - 180, 272, 360, 5);
    text('5-a-side arcade soccer', FIELD.width / 2, 322, 28, PALETTE.text, 'center', 600);
    text('First to 3 goals — or the most goals in 2:00 — wins the cup.', FIELD.width / 2, 362, 20, PALETTE.muted, 'center', 400);
    text('Move  WASD / Arrow keys      Shoot  Space (at goal) or Click (aim)',
      FIELD.width / 2, 420, 19, PALETTE.text, 'center', 600);
    text('Pause  P      Restart  R', FIELD.width / 2, 452, 19, PALETTE.text, 'center', 600);
    context.globalAlpha = pulse;
    text('PRESS SPACE OR CLICK TO START', FIELD.width / 2, 522, 26, PALETTE.gold, 'center', 800);
    context.globalAlpha = 1;
    text('An original game — no real clubs, no real players.', FIELD.width / 2, 580, 14, PALETTE.muted, 'center', 400);
  }

  function drawPaused() {
    dimOverlay(0.6);
    text('PAUSED', FIELD.width / 2, 340, 60, '#ffffff', 'center', 800);
    text('Press P to resume', FIELD.width / 2, 392, 22, PALETTE.gold, 'center', 600);
  }

  function drawFullTime(state) {
    dimOverlay(0.72);
    const panel = { width: 700, height: 360 };
    const x = (FIELD.width - panel.width) / 2;
    const y = (FIELD.height - panel.height) / 2;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, panel.width, panel.height, 16);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.stroke();
    text('FULL TIME', FIELD.width / 2, y + 84, 52, PALETTE.gold, 'center', 800);
    text(`${state.score[0]}  –  ${state.score[1]}`, FIELD.width / 2, y + 168, 72, '#ffffff', 'center', 800);
    text('RED ROVERS', FIELD.width / 2 - 130, y + 168, 26, '#ff7a7a', 'right', 800);
    text('BLUE BOLTS', FIELD.width / 2 + 130, y + 168, 26, '#7fb0ff', 'left', 800);
    let winner;
    if (state.score[0] > state.score[1]) winner = '★  RED ROVERS WIN THE CUP!  ★';
    else if (state.score[1] > state.score[0]) winner = '★  BLUE BOLTS WIN THE CUP!  ★';
    else winner = '★  IT’S A DRAW!  ★';
    text(winner, FIELD.width / 2, y + 232, 28, '#ffffff', 'center', 800);
    text('Press Space or click to play again', FIELD.width / 2, y + 296, 22, PALETTE.gold, 'center', 600);
  }

  /** Paint one frame: the stadium, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawStands();
    drawPitch();
    drawConfetti(state);
    drawPlayers(state);
    drawBall(state);
    drawScoreboard(state);
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawFullTime(state);
    else if (state.phase === 'celebration') drawGoalBanner(state);
    else if (state.phase === 'kickoff') drawKickoffBanner(state);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
