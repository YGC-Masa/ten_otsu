export const LOGICAL_WIDTH = 540;
export const LOGICAL_HEIGHT = 960;

export const TOTAL_DISTANCE = 300; // meters
export const TIME_LIMIT = 60.0; // seconds
export const BASE_SPEED = 6.0; // m/s
export const BOOST_SPEED = 11.2; // m/s during 3s invincible boost

export const STUN_DURATION = 1.6; // seconds
export const INVINCIBLE_DURATION = 1.5; // seconds after stun ends
export const BOOST_DURATION = 3.0; // seconds for 1-stage boost
export const BOOST_DURATIONS_BY_STAGE = [0, 3.0, 7.5, 12.0] as const;
export const CUTIN_DURATION = 0.85; // seconds for non-blocking eye-strip cut-in
export const COUNTDOWN_STEP_SECONDS = 0.72; // 3, 2, 1

export const VISIBLE_DISTANCE = 28.0; // meters ahead (> 1.8s even at boost speed)
export const SPAWN_START_DISTANCE = 18.0; // first obstacle spawns at 18m from start
export const GOAL_CLEAR_ZONE = 15.0; // no obstacles in final 15m before patisserie

export const JUMP_VELOCITY = 6.8; // m/s upward
export const JUMP_GRAVITY = 20.5; // m/s^2
export const LOW_OBSTACLE_CLEAR_HEIGHT = 0.38; // jumpHeight >= 0.38m clears crate/puddle

export const HIT_Z_MIN = -0.55;
export const HIT_Z_MAX = 0.75;

export const SPECIAL_STAGE_UNIT = 100;
export const SPECIAL_MAX_STAGES = 3;
export const SPECIAL_GAUGE_INITIAL = 100;
export const SPECIAL_GAUGE_MAX = SPECIAL_STAGE_UNIT * SPECIAL_MAX_STAGES;
export const SPECIAL_GAIN_STEP = 25;
export const RECOVERY_MARK_START = 25.0; // meters
export const RECOVERY_MARK_INTERVAL = 25.0; // meters

export function getBoostDurationForStages(stages: number): number {
  const clamped = Math.max(0, Math.min(SPECIAL_MAX_STAGES, Math.floor(stages)));
  return BOOST_DURATIONS_BY_STAGE[clamped];
}

export const LANE_LOCK_Z = 5.5; // moving obstacles lock their lane well before reaching player
export const SOBA_BIKE_APPROACH_SPEED = 9.0; // + 6.0 base = 15.0 m/s (~2.5x normal speed)
export const SOBA_BIKE_SPAWN_Z = 38.0; // spawns farther ahead with early bell+arrow warning

export const INPUT_COOLDOWN_MS = 65;

export const ASSETS = {
  expectation: 'assets/images/al_satomi_expression_11_expectation.webp',
  cutin: 'assets/images/cutin_satomi_test.webp',
  cutinDetermined: 'assets/images/cutin_satomi_determined.webp',
  cutinShy: 'assets/images/cutin_satomi_shy.webp',
  cutinSmile: 'assets/images/cutin_satomi_smile.webp',
  smile: 'assets/images/satomi-chocolat.png',
  sadness: 'assets/images/al_satomi_expression_06_sadness.webp',
} as const;

export const CUTIN_EXPRESSION_LIST = [
  'expectation',
  'determined',
  'shy',
  'smile',
] as const;

export const CUTIN_EXPRESSION_META = {
  expectation: {
    src: ASSETS.cutin,
    alt: '期待する目元の里美',
  },
  determined: {
    src: ASSETS.cutinDetermined,
    alt: '真剣な目元の里美',
  },
  shy: {
    src: ASSETS.cutinShy,
    alt: '照れた目元の里美',
  },
  smile: {
    src: ASSETS.cutinSmile,
    alt: 'にっこりした目元の里美',
  },
} as const;

export const STORAGE_KEY_BEST_TIME = 'satomi_sweets_60s_best_time_v1';

export const PALETTE = {
  strawberry: '#E6485C',
  strawberryDark: '#C83247',
  strawberryLight: '#FF8596',
  vanilla: '#FFF8EC',
  vanillaWarm: '#FFEED2',
  choco: '#4A2B1D',
  chocoMid: '#6E4532',
  mint: '#7BD3B6',
  mintDark: '#47A88A',
  gold: '#D4AF37',
  goldLight: '#F8DC78',
} as const;
