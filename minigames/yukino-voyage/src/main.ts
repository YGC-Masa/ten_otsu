import * as THREE from 'three';
import { WorldRenderer } from './world';
import { NavalGame } from './game';
import { GameUI } from './ui';
import type { GameHandle } from './types';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const world = new WorldRenderer(canvas);

  let ui!: GameUI;
  const game = new NavalGame(
    world,
    (snap) => {
      ui?.updateHud(snap);
    },
    (breakdown, top5, runId) => {
      ui?.showResult(breakdown, top5, runId);
    },
  );
  ui = new GameUI(game);

  const buildPublicState = (): GameHandle['state'] => {
    const snap = game.getHudSnapshot();
    return {
      screen:
        game.screen === 'title'
          ? 'title'
          : game.screen === 'gameover'
            ? 'gameover'
            : 'playing',
      phase: game.screen,
      score: game.score,
      lives: game.hp,
      timeLeft: Number(game.timeLeft.toFixed(2)),
      sunk: game.sunkCount,
      treasures: game.treasureCount,
      tCrossHits: game.tCrossHits,
      enemyCount: snap.radar.enemies.length,
      player: {
        x: Number(game.playerX.toFixed(2)),
        z: Number(game.playerZ.toFixed(2)),
        yaw: Number(game.playerYaw.toFixed(3)),
        speed: Number(game.playerSpeed.toFixed(2)),
        turbo: game.turboActiveTimer > 0,
        braking: game.isBraking,
        uTurning: game.uTurnActive,
        uTurnCooldown: Number(game.uTurnCooldown.toFixed(2)),
        cannonRange: game.getPlayerCannonRange(),
      },
      camera: {
        relYaw: Number(game.camRelYaw.toFixed(3)),
        pitch: Number(game.camPitch.toFixed(3)),
        autoLock: game.autoLockEnabled,
        lockedTarget: game.getAutoLockTargetLabel(),
      },
      bossesSpawned: game.bossesSpawned,
      kraken: game.kraken && !game.kraken.sinking
        ? {
            active: true,
            hp: Number(game.kraken.hp.toFixed(1)),
            maxHp: game.kraken.maxHp,
            x: Number(game.kraken.x.toFixed(2)),
            z: Number(game.kraken.z.toFixed(2)),
            yaw: Number(game.kraken.yaw.toFixed(3)),
            warningActive: game.kraken.telegraph !== null,
          }
        : {
            active: false,
            hp: 0,
            maxHp: 0,
            x: 0,
            z: 0,
            yaw: 0,
            warningActive: false,
          },
    };
  };

  const handle: GameHandle = {
    get state() {
      return buildPublicState();
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = 1 / 60;
      for (let i = 0; i < steps; i++) {
        game.step(dt);
      }
      world.render();
    },
    pause() {
      game.pause();
    },
    resume() {
      game.resume();
    },
    startVoyage() {
      game.startVoyage();
    },
    jumpToBossPhase() {
      game.jumpToBossPhase();
    },
    toggleAutoLock() {
      game.toggleAutoLock();
    },
    fireSalvoOnce() {
      game.fireSalvoOnce();
    },
    triggerUTurn() {
      game.triggerUTurn();
    },
    setBrake(active: boolean) {
      game.holdBrake = active;
    },
  };
  window.game = handle;

  // Wait for fonts & 3D assets + shader warm-up before enabling Start CTA
  await Promise.all([
    document.fonts?.ready?.catch(() => undefined),
    game.init(),
  ]);
  ui.markReady();

  const timer = new THREE.Timer();
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.05);
    game.step(dt);
    world.render();
  };
  requestAnimationFrame(loop);
}

void bootstrap();
