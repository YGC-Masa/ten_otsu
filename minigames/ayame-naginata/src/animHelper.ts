import Phaser from 'phaser';
import type { AnimMeta } from './types';

export const ANIM_KEYS = [
  'ayame_run',
  'ayame_slash',
  'ayame_vault',
  'ayame_slide',
  'ayame_spin',
  'ayame_trip',
  'maneki_chase',
] as const;

export type AnimKey = (typeof ANIM_KEYS)[number];

const FALLBACK_META: AnimMeta = {
  origin: [0.5, 0.94],
  textureSize: [256, 256],
  cycleSeconds: 0.55,
  strideHeights: 1.8,
};

/**
 * Reads animation metadata emitted by add_animation (`assets/<anim>/animation.json`),
 * cached by Phaser under `<anim>__anims`.
 */
export function getAnimMeta(scene: Phaser.Scene, key: AnimKey): AnimMeta {
  const raw = scene.cache.json.get(`${key}__anims`) as Record<string, any> | undefined;
  if (!raw) return FALLBACK_META;

  const origin: [number, number] =
    Array.isArray(raw.origin) && raw.origin.length >= 2
      ? [Number(raw.origin[0]) || 0.5, Number(raw.origin[1]) || 0.95]
      : [0.5, 0.95];

  const textureSize: [number, number] =
    Array.isArray(raw.textureSize) && raw.textureSize.length >= 2
      ? [Number(raw.textureSize[0]) || 256, Number(raw.textureSize[1]) || 256]
      : [256, 256];

  const firstAnim = Array.isArray(raw.anims) ? raw.anims[0] : undefined;

  return {
    origin,
    textureSize,
    contentBox: Array.isArray(raw.contentBox) ? (raw.contentBox as [number, number, number, number]) : undefined,
    cycleSeconds: Number.isFinite(raw.cycleSeconds) ? Number(raw.cycleSeconds) : undefined,
    strideHeights: Number.isFinite(raw.strideHeights) ? Number(raw.strideHeights) : undefined,
    frameRate: Number.isFinite(firstAnim?.frameRate) ? Number(firstAnim.frameRate) : undefined,
    frameCount: Array.isArray(firstAnim?.frames) ? firstAnim.frames.length : undefined,
  };
}

/**
 * Safely plays an animation on a sprite and aligns its origin from animation.json.
 * Keeps uniform scale intact so characters never pop or shift across clips.
 */
export function playAlignedAnim(
  scene: Phaser.Scene,
  sprite: Phaser.GameObjects.Sprite,
  key: AnimKey,
  ignoreIfPlaying = true,
  timeScale = 1,
): void {
  if (!scene.anims.exists(key)) return;
  const meta = getAnimMeta(scene, key);
  sprite.setOrigin(meta.origin[0], meta.origin[1]);
  sprite.anims.timeScale = timeScale;
  sprite.play(key, ignoreIfPlaying);
}
