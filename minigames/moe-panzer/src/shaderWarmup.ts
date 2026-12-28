import * as THREE from 'three';

export async function warmupShaders(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
): Promise<void> {
  try {
    await renderer.compileAsync(scene, camera);
    renderer.render(scene, camera);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  } catch {
    renderer.render(scene, camera);
  }
}
