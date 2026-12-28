import * as THREE from 'three';
import { SignalClimbGame } from './game';

async function boot(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  if (!canvas) {
    throw new Error('Missing #game-canvas element');
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const game = new SignalClimbGame();

  const handleResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    game.world.updateViewportFraming(w, h);
  };
  handleResize();
  window.addEventListener('resize', handleResize);

  // Handle WebGL context loss gracefully
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    game.handle.pause();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    game.handle.resume();
  });

  // Pause audio/loop cleanly on background tab
  document.addEventListener('visibilitychange', () => {
    const hidden = document.hidden;
    game.audio.setPaused(hidden);
  });

  // Async WebGL2 shader warm-up behind the Start button gate
  try {
    for (const tex of game.world.getTexturesToWarm()) {
      renderer.initTexture(tex);
    }
    await renderer.compileAsync(game.world.scene, game.world.camera);
    renderer.render(game.world.scene, game.world.camera);
  } catch {
    // Fallback render if compileAsync is unavailable on a driver
    renderer.render(game.world.scene, game.world.camera);
  } finally {
    game.markReady();
  }

  const timer = new THREE.Timer();
  const loop = (now: number): void => {
    requestAnimationFrame(loop);
    timer.update(now);
    const dt = timer.getDelta();
    game.updateFrame(dt);
    renderer.render(game.world.scene, game.world.camera);
  };
  requestAnimationFrame(loop);
}

void boot();
