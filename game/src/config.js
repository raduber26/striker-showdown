// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match lasts two minutes; the first team to 3 goals ends it early. */
export const MATCH_SECONDS = 120;
export const WIN_GOALS = 3;

/** The pitch sits inside the stands: scoreboard above, crowd bands around it. */
export const PITCH = { x: 48, y: 96, width: 1184, height: 592 };
export const SCOREBOARD = { height: 72 };

/** The goal mouth, centred on each end line; the net sticks out past the line. */
export const GOAL = { width: 150, depth: 26 };

export const BALL = { radius: 9, friction: 0.55, maxSpeed: 950, kickSpeed: 660 };
export const PLAYER_R = 15;

export const TEAMS = [
  { name: 'RED ROVERS', short: 'RED', kit: '#e23b3b', kitDark: '#a82626', gkKit: '#f2c94c', gkKitDark: '#b8932a', attack: 1 },
  { name: 'BLUE BOLTS', short: 'BLU', kit: '#2f6fe0', kitDark: '#1d4da8', gkKit: '#37b24d', gkKitDark: '#237a33', attack: -1 },
];

/** Formation spots, as fractions of the pitch from the team's own goal line. */
export const FORMATION = {
  GK: { fx: 0.035, fy: 0.5 },
  DF: [{ fx: 0.16, fy: 0.26 }, { fx: 0.16, fy: 0.74 }],
  MF: { fx: 0.34, fy: 0.5 },
  ST: { fx: 0.46, fy: 0.5 },
};

export const NUMBERS = {
  GK: 1,
  DF: [4, 5],
  MF: 8,
  ST: [9, 10],
};

/** AI skill, per team: how far out it shoots, how true its aim is, how close a marker must be to force a pass. */
export const AI_SKILL = [
  { shootRange: 430, aimError: 0.045, passPressure: 34, speed: 246 },
  { shootRange: 380, aimError: 0.09, passPressure: 34, speed: 236 },
];
/** The screenshot autopilot plays the red striker a touch sharper, so the staged scenes read 1-0. */
export const AUTOPILOT_SKILL = { shootRange: 470, aimError: 0.02, passPressure: 30, speed: 252 };

export const PALETTE = {
  backdrop: '#0b1220',
  stand: '#1d2433',
  standDark: '#171d2a',
  pitchA: '#31ad4f',
  pitchB: '#2a9c46',
  line: 'rgba(255, 255, 255, 0.92)',
  net: 'rgba(255, 255, 255, 0.6)',
  board: '#10182a',
  boardText: '#f2c94c',
  scoreboard: '#0e1626',
  gold: '#f2c94c',
  text: '#eef1f5',
  muted: '#aab3c2',
  panel: '#10182a',
  ball: '#f8fafc',
  ballPatch: '#1f2937',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Crowd dot colours, picked from a fixed seed so the stands never change between runs. */
export const CROWD_COLORS = [
  '#f2c94c', '#e5534b', '#4fc3f7', '#f5f5f5', '#8bc34a', '#ff9800',
  '#e91e63', '#9c27b0', '#e8b88a', '#c68642', '#8d5524', '#7ec8e3',
];
