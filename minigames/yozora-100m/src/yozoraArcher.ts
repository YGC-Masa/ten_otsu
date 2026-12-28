import * as THREE from 'three';

export type KyudoPhase = 'yugamae' | 'uchiokoshi' | 'hikiwake' | 'kai' | 'zanshin';

const YOZORA_LOOKBACK_TEX_PATH = 'assets/ui/yozora-lookback-closeup.png';
// Bust-up close-up plane height (m) sized to fill 56° vertical FOV at D=1.24m..1.46m without exposing bottom edge
const BILLBOARD_HEIGHT_M = 1.68;
const BILLBOARD_CENTER_Y = 1.55;

/**
 * Dedicated transparent 16:9 anime close-up illustration of Yozora (夜空) looking back along
 * the arrow's line of sight immediately after release (strong foreshortening on foreground yumi & left fist).
 * Shown exclusively during heart-hit predicted arrow-tip look-back; replaces the full-body zanshin billboard.
 */
export class YozoraArcher {
  public readonly group = new THREE.Group();
  public readonly textures: THREE.Texture[] = [];

  private readonly billboardMesh: THREE.Mesh;
  private readonly billboardMat: THREE.MeshBasicMaterial;
  private readonly tmpRight = new THREE.Vector3();

  private ready = false;
  private currentPhase: KyudoPhase = 'yugamae';
  private billboardHeight = BILLBOARD_HEIGHT_M;

  constructor() {
    this.group.name = 'YozoraLookbackBillboard';
    this.group.visible = false;

    const initialAspect = 16 / 9;
    const initialWidth = this.billboardHeight * initialAspect;

    const planeGeo = new THREE.PlaneGeometry(initialWidth, this.billboardHeight);

    this.billboardMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#eef2ff'),
      transparent: true,
      opacity: 1.0,
      alphaTest: 0.02,
      side: THREE.DoubleSide,
      depthWrite: true,
      fog: false,
    });

    this.billboardMesh = new THREE.Mesh(planeGeo, this.billboardMat);
    this.billboardMesh.name = 'YozoraLookbackPlane';
    this.billboardMesh.frustumCulled = false;
    this.billboardMesh.castShadow = false;
    this.billboardMesh.receiveShadow = false;
    this.group.add(this.billboardMesh);
  }

  public async loadTexture(texLoader: THREE.TextureLoader): Promise<void> {
    const tex = await texLoader.loadAsync(YOZORA_LOOKBACK_TEX_PATH);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;

    const img = tex.image as { width?: number; height?: number } | undefined;
    if (img && img.width && img.height && img.height > 0) {
      const aspect = img.width / img.height;
      const newWidth = this.billboardHeight * aspect;
      const newGeo = new THREE.PlaneGeometry(newWidth, this.billboardHeight);
      this.billboardMesh.geometry.dispose();
      this.billboardMesh.geometry = newGeo;
    }

    this.billboardMat.map = tex;
    this.billboardMat.needsUpdate = true;
    this.textures.push(tex);
    this.ready = true;
  }

  public isVisible(): boolean {
    return this.group.visible;
  }

  public getPhase(): KyudoPhase {
    return this.currentPhase;
  }

  public setOpacity(alpha: number): void {
    this.billboardMat.opacity = THREE.MathUtils.clamp(alpha, 0, 1);
  }

  /**
   * Places the 16:9 close-up look-back illustration at eye height at the archer's firing position
   * and reveals it exclusively for the heart-hit arrow-tip look-back.
   */
  public showForHeartRelease(_tension: number, horizFwd: THREE.Vector3, _elapsedSec: number): void {
    this.group.position.set(-horizFwd.x * 0.25, BILLBOARD_CENTER_Y, -horizFwd.z * 0.25);
    const initialYaw = Math.atan2(horizFwd.x, horizFwd.z);
    this.billboardMesh.rotation.set(0, initialYaw, 0);
    this.billboardMat.opacity = 1.0;
    this.group.visible = true;
    this.currentPhase = 'zanshin';
  }

  public hide(): void {
    this.group.visible = false;
    this.billboardMat.opacity = 1.0;
    this.currentPhase = 'yugamae';
  }

  /**
   * Rotates the upright billboard plane around the world Y axis so Yozora faces the camera cleanly.
   */
  public faceCamera(cameraWorldPos: THREE.Vector3): void {
    if (!this.group.visible) return;
    const dx = cameraWorldPos.x - this.group.position.x;
    const dz = cameraWorldPos.z - this.group.position.z;
    if (dx * dx + dz * dz > 1e-6) {
      this.billboardMesh.rotation.set(0, Math.atan2(dx, dz), 0);
    }
  }

  /**
   * Returns a world-space focus point centered on Yozora's face and foreground bow grip.
   * On narrow portrait viewports, biases slightly toward the right side of the illustration
   * so both her piercing eyes and her gripping left fist remain well-framed.
   */
  public getLookFocusWorldPos(out: THREE.Vector3, aspect = 16 / 9): THREE.Vector3 {
    out.set(this.group.position.x, this.group.position.y + 0.02, this.group.position.z);
    if (aspect < 1.1) {
      const rightShift = THREE.MathUtils.clamp((1.1 - aspect) * 0.26, 0, 0.16);
      const yaw = this.billboardMesh.rotation.y;
      // Local +X of billboard rotated around Y by yaw is (cos(yaw), 0, -sin(yaw))
      this.tmpRight.set(Math.cos(yaw), 0, -Math.sin(yaw));
      out.addScaledVector(this.tmpRight, rightShift);
    }
    return out;
  }

  public update(_dt: number, _elapsedSec: number): void {
    if (!this.ready || !this.group.visible) return;
  }
}
