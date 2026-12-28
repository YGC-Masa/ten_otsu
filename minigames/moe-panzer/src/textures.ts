import * as THREE from 'three';

export interface GameTextures {
  woodPlank: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  stumpTop: THREE.CanvasTexture;
  forestGround: THREE.CanvasTexture;
  hazardMetal: THREE.CanvasTexture;
  bossSign: THREE.CanvasTexture;
  moeDecal: THREE.Texture;
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function makeWoodPlankTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#b97e48';
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal planks with wood grain
  const plankH = 64;
  const tones = ['#c58b52', '#b3753f', '#be824a', '#ab6f3b'];
  for (let p = 0; p < 4; p++) {
    const y0 = p * plankH;
    ctx.fillStyle = tones[p];
    ctx.fillRect(0, y0, 256, plankH);

    // Grain lines
    for (let g = 0; g < 18; g++) {
      ctx.strokeStyle = g % 2 === 0 ? 'rgba(84, 46, 18, 0.22)' : 'rgba(245, 206, 152, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const gy = y0 + 3 + (g / 18) * (plankH - 6);
      ctx.moveTo(0, gy);
      for (let x = 0; x <= 256; x += 32) {
        ctx.lineTo(x, gy + Math.sin(x * 0.04 + p * 2.1 + g) * 2.2);
      }
      ctx.stroke();
    }

    // Plank seam
    ctx.fillStyle = '#5e371a';
    ctx.fillRect(0, y0 + plankH - 3, 256, 3);

    // Nail rivets
    ctx.fillStyle = '#334d39';
    ctx.beginPath();
    ctx.arc(14, y0 + 14, 3.2, 0, Math.PI * 2);
    ctx.arc(14, y0 + plankH - 16, 3.2, 0, Math.PI * 2);
    ctx.arc(242, y0 + 14, 3.2, 0, Math.PI * 2);
    ctx.arc(242, y0 + plankH - 16, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeBarkTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128, 128);
  ctx.fillStyle = '#6c492b';
  ctx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? '#54361d' : '#7d5634';
    ctx.fillRect(x, 0, 4, 128);
  }
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = i % 3 === 0 ? '#422814' : '#8b633f';
    ctx.fillRect((i * 29) % 124, (i * 47) % 118, 4, 14);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeStumpTopTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#dfbd87';
  ctx.fillRect(0, 0, 256, 256);
  const cx = 128;
  const cy = 128;
  for (let r = 120; r > 8; r -= 11) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = r % 22 === 0 ? '#a87c4a' : '#c49b66';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }
  // Bark rim
  ctx.beginPath();
  ctx.arc(cx, cy, 122, 0, Math.PI * 2);
  ctx.strokeStyle = '#5c3c20';
  ctx.lineWidth = 14;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeForestGroundTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#5ea844';
  ctx.fillRect(0, 0, 512, 512);

  // Soft sunlit dappled patches (木漏れ日)
  for (let i = 0; i < 95; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    const r = 18 + (i % 5) * 11;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(164, 224, 96, 0.28)' : 'rgba(52, 118, 44, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp voxel-ish grass blades and wildflower flecks
  for (let i = 0; i < 420; i++) {
    const x = (i * 97) % 508;
    const y = (i * 193) % 508;
    ctx.fillStyle = i % 2 === 0 ? '#74bd4f' : '#4a8f38';
    ctx.fillRect(x, y, 6, 6);
  }
  const flowerColors = ['#fff8d6', '#ffe45e', '#ff9ec2', '#b8f2ff'];
  for (let i = 0; i < 48; i++) {
    const x = (i * 151) % 504;
    const y = (i * 239) % 504;
    ctx.fillStyle = flowerColors[i % flowerColors.length];
    ctx.fillRect(x, y, 5, 5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  // Scaled 1.4x to match the 1.4x expanded battlefield
  tex.repeat.set(25, 25);
  return tex;
}

function makeHazardMetalTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#e5a910';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#242424';
  for (let i = -256; i < 512; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 24, 0);
    ctx.lineTo(i - 120, 256);
    ctx.lineTo(i - 144, 256);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeBossSignTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(512, 128);
  ctx.fillStyle = '#fffdf0';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#d93223';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);

  // Hazard bar top & bottom
  ctx.fillStyle = '#f2b705';
  ctx.fillRect(14, 14, 484, 14);
  ctx.fillRect(14, 100, 484, 14);

  ctx.fillStyle = '#1b1b1b';
  ctx.font = '900 44px "Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('森林開発株式会社', 256, 65);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Strips any opaque white/near-white background connected to the outer perimeter
 * via flood-fill, while preserving interior white pixels (clothes, collar, eyes).
 * If the image already has native transparency along the edges, native alpha is preserved.
 */
function stripEdgeConnectedWhiteBackground(img: HTMLImageElement): THREE.CanvasTexture {
  const w = img.naturalWidth || img.width || 512;
  const h = img.naturalHeight || img.height || 512;
  const [canvas, ctx] = createCanvas(w, h);
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Check if any perimeter pixels are opaque near-white; only flood-fill if needed
  const isNearWhiteOpaque = (idx: number): boolean => {
    const a = data[idx + 3];
    if (a < 200) return false;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    return r >= 235 && g >= 235 && b >= 235 && Math.max(r, g, b) - Math.min(r, g, b) <= 18;
  };

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const enqueueIfBg = (x: number, y: number) => {
    const p = y * w + x;
    if (visited[p]) return;
    if (isNearWhiteOpaque(p * 4)) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueueIfBg(x, 0);
    enqueueIfBg(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    enqueueIfBg(0, y);
    enqueueIfBg(w - 1, y);
  }

  if (tail > 0) {
    while (head < tail) {
      const p = queue[head++];
      const idx = p * 4;
      data[idx + 3] = 0;

      const x = p % w;
      const y = (p - x) / w;
      if (x > 0) enqueueIfBg(x - 1, y);
      if (x + 1 < w) enqueueIfBg(x + 1, y);
      if (y > 0) enqueueIfBg(x, y - 1);
      if (y + 1 < h) enqueueIfBg(x, y + 1);
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export async function createGameTextures(): Promise<GameTextures> {
  const moeDecal = await new Promise<THREE.Texture>((resolve) => {
    const img = new Image();
    img.onload = () => {
      resolve(stripEdgeConnectedWhiteBackground(img));
    };
    img.onerror = () => {
      const [c, ctx] = createCanvas(128, 128);
      ctx.clearRect(0, 0, 128, 128);
      const fallback = new THREE.CanvasTexture(c);
      fallback.colorSpace = THREE.SRGBColorSpace;
      resolve(fallback);
    };
    img.src = 'assets/moe_decal.png';
  });

  return {
    woodPlank: makeWoodPlankTexture(),
    bark: makeBarkTexture(),
    stumpTop: makeStumpTopTexture(),
    forestGround: makeForestGroundTexture(),
    hazardMetal: makeHazardMetalTexture(),
    bossSign: makeBossSignTexture(),
    moeDecal,
  };
}
