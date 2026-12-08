// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, with the red striker driven by the sharper
// autopilot (control null, autopilot on), so the frame is what a short game really looks like
// and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_GOAL } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const MAX_PLAY_SECONDS = 150;
const MAX_GOAL_SECONDS = 180;
const MAX_END_SECONDS = 300;
/** Seconds of open play after the staged goal before the play scene freezes. */
const AFTER_GOAL_SECONDS = 7;

/** Step until `done` says stop, or the time cap runs out. */
function simulate(world, seconds, done) {
  for (let t = 0; t < seconds; t += STEP) {
    const events = world.step(STEP, null, true, false);
    if (done !== undefined && done(events)) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is start) and return
 * the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    // Freeze on the first red goal that makes it 1-0, after a few seconds of open play so the
    // ball is up near the blue goal. Red's sharper autopilot and skill edge make it score first.
    let afterGoal = -1;
    for (let t = 0; t < MAX_PLAY_SECONDS; t += STEP) {
      const events = world.step(STEP, null, true, false);
      if (events & EVENT_GOAL && world.state.score[0] === 1 && world.state.score[1] === 0) {
        afterGoal = AFTER_GOAL_SECONDS;
      }
      if (afterGoal > 0 && world.state.phase === 'play') {
        afterGoal -= STEP;
        if (afterGoal <= 0) break;
      }
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    // Freeze the instant a red goal lands, mid-celebration, confetti in the air.
    simulate(world, MAX_GOAL_SECONDS, (events) => {
      if (events & EVENT_GOAL) return world.state.lastScorer === 0;
      return false;
    });
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    // Play a whole match out: first to 3 goals, or the clock running out.
    simulate(world, MAX_END_SECONDS, () => world.state.phase === 'fulltime');
    return { screen: SCREEN_OVER };
  }
  for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, null, false, true);
  return { screen: SCREEN_TITLE };
}
