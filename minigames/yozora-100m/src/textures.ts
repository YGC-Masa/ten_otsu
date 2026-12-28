import * as THREE from 'three';

/**
 * Generates a high-resolution cute "へのへのもへじ" face texture for the scarecrow Head.
 * UV layout: front (+Z in Three.js) is centered at U = 0.5, V = 0.5 (left-to-right = U 0.25..0.75).
 */
export function createHenohenomohejiTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm cream cloth base
  ctx.fillStyle = '#f5ecd7';
  ctx.fillRect(0, 0, w, h);

  // Subtle woven linen grain
  ctx.strokeStyle = 'rgba(175, 152, 114, 0.16)';
  ctx.lineWidth = 2;
  for (let y = 0; y < h; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  for (let x = 0; x < w; x += 10) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  // Soft warm shading near top/bottom poles
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(170, 142, 98, 0.35)');
  grad.addColorStop(0.18, 'rgba(255, 250, 238, 0.0)');
  grad.addColorStop(0.82, 'rgba(255, 250, 238, 0.0)');
  grad.addColorStop(1, 'rgba(155, 128, 86, 0.38)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Cute rosy cheeks around front center (cx = 512, cy = 256)
  const cx = w * 0.5;
  const cy = h * 0.5;
  for (const dir of [-1, 1]) {
    const cg = ctx.createRadialGradient(cx + dir * 78, cy + 32, 4, cx + dir * 78, cy + 32, 34);
    cg.addColorStop(0, 'rgba(235, 118, 126, 0.45)');
    cg.addColorStop(1, 'rgba(235, 118, 126, 0.0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx + dir * 78, cy + 32, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw crisp sumi-ink "へのへのもへじ" as a charming face
  ctx.fillStyle = '#181411';
  ctx.strokeStyle = '#181411';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontFace = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", "Hiragino Kaku Gothic ProN", sans-serif';

  // Left & Right eyebrows: 「へ」「へ」
  ctx.font = `700 54px ${fontFace}`;
  ctx.fillText('へ', cx - 56, cy - 66);
  ctx.fillText('へ', cx + 56, cy - 66);

  // Left & Right eyes: 「の」「の」
  ctx.font = `700 46px ${fontFace}`;
  ctx.fillText('の', cx - 54, cy - 18);
  ctx.fillText('の', cx + 54, cy - 18);

  // Nose: 「も」
  ctx.font = `700 52px ${fontFace}`;
  ctx.fillText('も', cx, cy + 26);

  // Mouth: 「へ」
  ctx.font = `700 48px ${fontFace}`;
  ctx.fillText('へ', cx, cy + 78);

  // Jaw / face contour: large 「じ」 wrapping left-to-bottom-right
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 108, cy - 34);
  ctx.quadraticCurveTo(cx - 116, cy + 108, cx - 10, cy + 126);
  ctx.quadraticCurveTo(cx + 84, cy + 128, cx + 106, cy + 54);
  ctx.stroke();

  // Dakuten marks (゛) for 「じ」 on the right cheek
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx + 106, cy - 6);
  ctx.lineTo(cx + 120, cy + 10);
  ctx.moveTo(cx + 122, cy - 16);
  ctx.lineTo(cx + 136, cy + 0);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a woven golden-straw torso texture with bold black kanji 「店長」
 * cleanly separated from the 3D crimson heart (which sits at upper-right chest u≈0.58, v≈0.78).
 */
export function createTenchoTorsoTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm golden woven straw base
  ctx.fillStyle = '#dec07e';
  ctx.fillRect(0, 0, w, h);

  // Vertical straw bundles
  for (let i = 0; i < 420; i++) {
    const x = (i / 420) * w + ((i * 37) % 5) - 2;
    const tone = i % 3 === 0 ? '#cba860' : i % 3 === 1 ? '#ecd498' : '#b7924a';
    ctx.strokeStyle = tone;
    ctx.lineWidth = 2 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + ((i % 7) - 3) * 2, h);
    ctx.stroke();
  }

  // Horizontal woven twine bands
  ctx.strokeStyle = 'rgba(130, 94, 42, 0.35)';
  ctx.lineWidth = 4;
  for (let y = 70; y < h; y += 92) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Subtle cream cloth apron / signboard panel on front-lower-center so 「店長」 is ultra legible
  // With flipY = false and glTF V flipped: canvas y=0 is bottom (V=0 in Blender), wait:
  // In Blender torso: ri=0 (bottom) had v=0, ri=rings (top) had v=1.
  // glTF exports v_gltf = 1 - v_blender (so top=0, bottom=1).
  // With flipY = false, canvas y=0 maps to v_gltf=0 (TOP) and canvas y=h maps to v_gltf=1 (BOTTOM)!
  // Heart is near upper-right chest (y ≈ 225). Place 「店長」 cleanly in the lower-center chest (y = 430..720).
  const panelX = 338;
  const panelY = 430;
  const panelW = 328;
  const panelH = 290;

  ctx.fillStyle = '#f8f0dc';
  ctx.fillRect(panelX, panelY, panelW, panelH);

  // Navy & gold traditional apron border
  ctx.strokeStyle = '#18284e';
  ctx.lineWidth = 10;
  ctx.strokeRect(panelX + 6, panelY + 6, panelW - 12, panelH - 12);
  ctx.strokeStyle = '#c4983a';
  ctx.lineWidth = 3;
  ctx.strokeRect(panelX + 16, panelY + 16, panelW - 32, panelH - 32);

  // Large bold black kanji 「店長」
  ctx.fillStyle = '#0c0c0c';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 146px "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", "Hiragino Kaku Gothic ProN", sans-serif';
  ctx.fillText('店長', panelX + panelW * 0.5, panelY + panelH * 0.53);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createGlowSpriteTexture(innerRgba: string, midRgba: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0.0, innerRgba);
  grad.addColorStop(0.32, midRgba);
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createWoodDeckTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b2b1e';
  ctx.fillRect(0, 0, size, size);

  const planks = 8;
  const pw = size / planks;
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#443224' : '#3a2a1d';
    ctx.fillRect(i * pw + 2, 0, pw - 4, size);
    ctx.fillStyle = '#22170f';
    ctx.fillRect(i * pw, 0, 3, size);
  }

  ctx.strokeStyle = 'rgba(25, 16, 10, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 70; i++) {
    const x = (i * 47) % size;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + ((i % 5) - 2) * 3, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp, small golden 「振り子 ×2」 badge sprite texture for moving pendulum scarecrows.
 */
export function createPendulumBadgeTexture(): THREE.CanvasTexture {
  const w = 320;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Rounded dark navy pill with warm gold gradient border
  const pad = 8;
  const r = 24;
  const x = pad;
  const y = pad;
  const bw = w - pad * 2;
  const bh = h - pad * 2;

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + bw - r, y);
  ctx.quadraticCurveTo(x + bw, y, x + bw, y + r);
  ctx.lineTo(x + bw, y + bh - r);
  ctx.quadraticCurveTo(x + bw, y + bh, x + bw - r, y + bh);
  ctx.lineTo(x + r, y + bh);
  ctx.quadraticCurveTo(x, y + bh, x, y + bh - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();

  const bgGrad = ctx.createLinearGradient(0, y, 0, y + bh);
  bgGrad.addColorStop(0, 'rgba(18, 29, 58, 0.92)');
  bgGrad.addColorStop(1, 'rgba(7, 13, 28, 0.95)');
  ctx.fillStyle = bgGrad;
  ctx.fill();

  const borderGrad = ctx.createLinearGradient(x, y, x + bw, y + bh);
  borderGrad.addColorStop(0, '#fff2bc');
  borderGrad.addColorStop(0.5, '#e6c36a');
  borderGrad.addColorStop(1, '#c4942e');
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = borderGrad;
  ctx.stroke();

  // Golden text 「振り子 ×2」
  ctx.font = '700 40px "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 6;
  ctx.fillStyle = '#ffe58f';
  ctx.fillText('振り子 ×2', w * 0.5, h * 0.52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

