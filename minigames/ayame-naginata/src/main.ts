import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { ResultScene } from './scenes/ResultScene';
import { TitleScene } from './scenes/TitleScene';
import { getBestScore } from './storage';

/**
 * Phaser 4 TileSprite hardware-repeat UV patch so trilinear mipmapping
 * produces zero 1-2px seams across scrolling tile borders.
 */
function enableTileSpriteHardwareRepeat(game: Phaser.Game): void {
  const nodes = (game.renderer as any)?.renderNodes;
  const submitter = nodes?.getNode?.('SubmitterTileSprite');
  const texturer = nodes?.getNode?.('TexturerTileSprite');
  if (!submitter || !texturer || texturer._hwRepeatPatched) return;
  texturer._hwRepeatPatched = true;
  const origRun = texturer.run;
  texturer.run = function (this: any, ctx: any, go: any, el: any) {
    origRun.call(this, ctx, go, el);
    const f = this.frame;
    const glTex = f?.source?.glTexture;
    const hwRepeat =
      !go.isCropped &&
      glTex?.wrapS === Phaser.Textures.WrapMode.REPEAT &&
      glTex?.wrapT === Phaser.Textures.WrapMode.REPEAT &&
      f.u0 === 0 &&
      f.v0 === 1 &&
      f.u1 === 1 &&
      f.v1 === 0;
    submitter._renderOptions.wrapFrame = !hwRepeat;
    if (hwRepeat) {
      const q = this.uvMatrix.quad;
      q[1] = 1 - q[1];
      q[3] = 1 - q[3];
      q[5] = 1 - q[5];
      q[7] = 1 - q[7];
    }
  };
}

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: window.innerWidth,
  height: window.innerHeight,
  backgroundColor: '#1e122b',
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.NO_CENTER,
  },
  render: {
    antialias: true,
    mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
    roundPixels: false,
  },
  callbacks: {
    postBoot: (game: Phaser.Game) => {
      enableTileSpriteHardwareRepeat(game);
      if (game.canvas) {
        game.canvas.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
        });
      }
    },
  },
  scene: [BootScene, TitleScene, GameScene, ResultScene],
};

const phaserGame = new Phaser.Game(config);

window.game = {
  state: {
    screen: 'title',
    score: 0,
    bestScore: getBestScore(),
    combo: 0,
    maxCombo: 0,
    gauge: 0,
    ougiActive: false,
    ougiRemaining: 0,
    elapsed: 0,
    area: 'cobble',
    lives: 1,
    player: { x: 0, y: 0, state: 'run' },
  },
  sim(seconds: number): void {
    const active = phaserGame.scene.getScene('GameScene') as GameScene | undefined;
    if (!active || !active.scene.isActive()) return;
    const step = 1 / 60;
    let remaining = Math.max(0, seconds);
    while (remaining > 0.0001) {
      const dt = Math.min(step, remaining);
      active.stepSimulation(dt);
      remaining -= dt;
    }
  },
  pause(): void {
    const active = phaserGame.scene.getScene('GameScene') as GameScene | undefined;
    if (active?.scene.isActive()) active.scene.pause();
  },
  resume(): void {
    const active = phaserGame.scene.getScene('GameScene') as GameScene | undefined;
    if (active?.scene.isPaused()) active.scene.resume();
  },
};
