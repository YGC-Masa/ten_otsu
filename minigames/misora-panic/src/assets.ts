import type { TargetKind } from './types';

export interface GameAssets {
  dojoBg: HTMLImageElement | null;
  misora: HTMLImageElement | null;
  bananaSingle: HTMLImageElement | null;
  targets: Record<TargetKind, HTMLImageElement | null>;
}

const ASSET_PATHS = {
  dojoBg: 'assets/backgrounds/dojo_bg.png',
  misora: 'assets/images/misora_budo_gi_main40.webp',
  bananaSingle: 'assets/sprites/banana_single.png',
  pineapple: 'assets/sprites/pineapple.png',
  banana_bunch: 'assets/sprites/banana_bunch.png',
  watermelon: 'assets/sprites/watermelon.png',
  apple: 'assets/sprites/apple.png',
  bamboo: 'assets/sprites/bamboo.png',
  makiwara: 'assets/sprites/makiwara.png',
  bomb: 'assets/sprites/bomb.png',
  omamori: 'assets/sprites/omamori.png',
} as const;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function loadAllAssets(): Promise<GameAssets> {
  const [
    dojoBg,
    misora,
    bananaSingle,
    pineapple,
    banana_bunch,
    watermelon,
    apple,
    bamboo,
    makiwara,
    bomb,
    omamori,
  ] = await Promise.all([
    loadImage(ASSET_PATHS.dojoBg),
    loadImage(ASSET_PATHS.misora),
    loadImage(ASSET_PATHS.bananaSingle),
    loadImage(ASSET_PATHS.pineapple),
    loadImage(ASSET_PATHS.banana_bunch),
    loadImage(ASSET_PATHS.watermelon),
    loadImage(ASSET_PATHS.apple),
    loadImage(ASSET_PATHS.bamboo),
    loadImage(ASSET_PATHS.makiwara),
    loadImage(ASSET_PATHS.bomb),
    loadImage(ASSET_PATHS.omamori),
  ]);

  return {
    dojoBg,
    misora,
    bananaSingle,
    targets: {
      pineapple,
      banana_bunch,
      watermelon,
      apple,
      bamboo,
      makiwara,
      bomb,
      omamori,
    },
  };
}
