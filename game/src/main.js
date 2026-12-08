// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { PITCH, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_WHISTLE } from './world.js';
import { ACTION_CONFIRM, ACTION_KICK, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
const KICK_POWER = 660;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    input.takeKickTarget();
    accumulator = 0;
    screen = SCREEN_PLAY;
    sound.unlock();
    announce('Playing. Red Rovers versus Blue Bolts. First to 3 goals, or most goals in 2 minutes, wins.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    sound.whistle(true);
    announce(`Full time. Red Rovers ${world.state.score[0]}, Blue Bolts ${world.state.score[1]}.`);
  }

  /** Handle one-shot presses; returns true when a press started (or restarted) the match. */
  function handleActions(actions) {
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      startGame();
      return true;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return true;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    return false;
  }

  function step(control) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, null, false, true);
      return;
    }
    const events = world.step(STEP, control, false, false);
    if (events & EVENT_FULLTIME) endGame();
    else if (events & EVENT_WHISTLE) sound.whistle(false);
    if (events & EVENT_GOAL) {
      sound.goal();
      announce(`Goal! Red Rovers ${world.state.score[0]}, Blue Bolts ${world.state.score[1]}.`);
    }
    if (events & EVENT_KICK) sound.kick();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const justStarted = handleActions(actions);
    let control = null;
    if (screen === SCREEN_PLAY && !justStarted) {
      const move = input.move();
      let kick = null;
      if (actions & ACTION_KICK) {
        const ball = world.state.ball;
        const target = input.takeKickTarget();
        if (target !== null) {
          kick = { dx: target.x - ball.x, dy: target.y - ball.y };
        } else {
          // Space shoots at goal, aimed a little toward where the ball already is.
          const goalY = PITCH.y + PITCH.height / 2 + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.25;
          kick = { dx: PITCH.x + PITCH.width - ball.x, dy: goalY - ball.y };
        }
      }
      control = { mx: move.mx, my: move.my, kick, power: KICK_POWER };
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(control);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen);
  }

  // Leaving the tab pauses a running game rather than letting the match run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Striker Showdown. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
