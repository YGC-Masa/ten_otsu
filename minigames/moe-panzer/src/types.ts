export type GameScreen = 'title' | 'countdown' | 'playing' | 'gameover';

export type WeaponTier = 'shimeji' | 'eringi' | 'matsutake' | 'giant_matsutake';

export type EnemyKind = 'logging_tank' | 'armored_car' | 'helicopter' | 'ufo' | 'boss_corp';

export type BossPartName = 'left_arm' | 'right_arm' | 'legs' | 'core';

export type PropKind = 'tree' | 'rock' | 'cabin';

export interface BossPartSnapshot {
  hp: number;
  maxHp: number;
  destroyed: boolean;
}

export interface RunStats {
  victory: boolean;
  score: number;
  forestBonus: number;
  bestScore: number;
  defeatedEnemies: number;
  totalEnemies: number;
  defeatRate: number;
  forestRate: number;
  mushroomsConsumed: number;
  lostForestAchievement: boolean;
}

export interface SaveData {
  schemaVersion: number;
  bestScore: number;
  unlockedLostForest: boolean;
}

export interface GameStateSnapshot {
  screen: GameScreen;
  score: number;
  lives: number;
  hp: number;
  maxHp: number;
  wave: number;
  totalWaves: number;
  forestRate: number;
  spore: number;
  weaponTier: WeaponTier;
  enemiesRemaining: number;
  defeatedEnemies: number;
  totalEnemiesInRun: number;
  mushroomsConsumed: number;
  barrelPitchDeg: number;
  player: {
    x: number;
    y: number;
    z: number;
    hullYaw: number;
    turretYaw: number;
    barrelPitch: number;
  };
  victory: boolean;
  lostForestAchievement: boolean;
  lockOnActive: boolean;
  lockOnTargetId: number | null;
  lockOnTargetKind: EnemyKind | null;
  bossParts: Record<BossPartName, BossPartSnapshot> | null;
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  debugDestroyAllTrees?(): void;
  debugTriggerMax?(): void;
  debugJumpToWave?(wave: number): void;
  debugDamageBossPart?(part: BossPartName, dmg: number): void;
  debugSetElevation?(deg: number): void;
  debugToggleLockOn?(): void;
  debugForceDefeat?(): void;
  debugForceVictory?(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
