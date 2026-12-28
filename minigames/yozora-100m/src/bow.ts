import * as THREE from 'three';

/**
 * First-person delicate Japanese bow (和弓) and nocked arrow (矢) attached to the camera.
 * Flexes realistically as drawTension increases 0 -> 1, twangs on release,
 * and smoothly tucks away during 4x scope zoom.
 */
export class JapaneseBowViewmodel {
  public readonly group = new THREE.Group();

  private bowPivot = new THREE.Group();
  private limbMesh: THREE.Mesh;
  private stringLine: THREE.Line;
  private stringPositions: Float32Array;
  private nockedArrow = new THREE.Group();

  private currentTension = 0;
  private twangAmp = 0;
  private twangPhase = 0;
  private zoomBlend = 0;
  private arrowVisible = true;
  private lastBuiltTension = -1;

  private readonly bowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#231510'),
    roughness: 0.34,
    metalness: 0.14,
    emissive: new THREE.Color('#180e08'),
    emissiveIntensity: 0.25,
  });

  private readonly goldBandMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e0ba60'),
    roughness: 0.32,
    metalness: 0.65,
    emissive: new THREE.Color('#3b2c0a'),
    emissiveIntensity: 0.3,
  });

  private readonly gripMesh: THREE.Mesh;
  private readonly upperBand: THREE.Mesh;
  private readonly lowerBand: THREE.Mesh;

  constructor() {
    this.group.name = 'JapaneseBowViewmodel';
    this.group.add(this.bowPivot);

    // Position delicately to the right-bottom of the first-person view
    this.bowPivot.position.set(0.32, -0.22, -0.58);
    this.bowPivot.rotation.set(0.06, -0.14, 0.16);

    // 1. Dynamic curved Japanese yumi limb (asymmetrical: upper limb longer than lower)
    const initGeo = this.createBowLimbGeometry(0);
    this.limbMesh = new THREE.Mesh(initGeo, this.bowMat);
    this.bowPivot.add(this.limbMesh);

    // Leather grip (握り) and delicate gold rattan wraps (籐)
    const gripGeo = new THREE.CylinderGeometry(0.014, 0.015, 0.14, 10);
    const gripMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#3e2318'),
      roughness: 0.78,
    });
    this.gripMesh = new THREE.Mesh(gripGeo, gripMat);
    this.gripMesh.position.set(0, -0.05, 0.005);
    this.bowPivot.add(this.gripMesh);

    const bandGeo = new THREE.CylinderGeometry(0.0145, 0.0145, 0.022, 10);
    this.upperBand = new THREE.Mesh(bandGeo, this.goldBandMat);
    this.upperBand.position.set(0, 0.04, 0.005);
    this.bowPivot.add(this.upperBand);

    this.lowerBand = new THREE.Mesh(bandGeo, this.goldBandMat);
    this.lowerBand.position.set(0, -0.14, 0.005);
    this.bowPivot.add(this.lowerBand);

    // 2. Taut white kyudo bowstring (弦)
    this.stringPositions = new Float32Array(3 * 3);
    const stringGeo = new THREE.BufferGeometry();
    stringGeo.setAttribute('position', new THREE.BufferAttribute(this.stringPositions, 3));
    const stringMat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#f7f0de'),
      transparent: true,
      opacity: 0.92,
    });
    this.stringLine = new THREE.Line(stringGeo, stringMat);
    this.bowPivot.add(this.stringLine);

    // 3. Delicate bamboo arrow (矢) with gold-white fletching (羽根)
    this.buildNockedArrow();
    this.bowPivot.add(this.nockedArrow);

    this.updateGeometryForTension(0, 0);
  }

  private buildNockedArrow(): void {
    const shaftGeo = new THREE.CylinderGeometry(0.0042, 0.0042, 0.72, 8);
    shaftGeo.rotateX(Math.PI / 2);
    const shaftMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d9bc7a'),
      roughness: 0.48,
      emissive: new THREE.Color('#2a200c'),
      emissiveIntensity: 0.25,
    });
    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
    shaft.position.z = -0.34;
    this.nockedArrow.add(shaft);

    // Steel arrowhead (鏃)
    const tipGeo = new THREE.ConeGeometry(0.0085, 0.042, 6);
    tipGeo.rotateX(-Math.PI / 2);
    const tipMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d2dae6'),
      roughness: 0.25,
      metalness: 0.85,
    });
    const tip = new THREE.Mesh(tipGeo, tipMat);
    tip.position.z = -0.715;
    this.nockedArrow.add(tip);

    // 3 feathered fletchings (羽根)
    const fletchGeo = new THREE.PlaneGeometry(0.026, 0.095);
    const fletchMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f8f3e6'),
      emissive: new THREE.Color('#5a4e36'),
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.7,
    });
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(fletchGeo, fletchMat);
      const ang = (i / 3) * Math.PI * 2;
      f.rotation.x = Math.PI / 2;
      f.rotation.y = ang;
      f.position.set(Math.cos(ang) * 0.011, Math.sin(ang) * 0.011, -0.055);
      this.nockedArrow.add(f);
    }

    // Gold nock collar
    const nockGeo = new THREE.CylinderGeometry(0.0052, 0.0052, 0.018, 8);
    nockGeo.rotateX(Math.PI / 2);
    const nock = new THREE.Mesh(nockGeo, this.goldBandMat);
    nock.position.z = -0.005;
    this.nockedArrow.add(nock);
  }

  private getBowTips(tension: number): { topTip: THREE.Vector3; botTip: THREE.Vector3 } {
    // Asymmetrical yumi: top tip higher (+0.66) than bottom tip (-0.42),
    // curving strongly back toward the archer (+Z) as tension increases!
    const topBendZ = 0.075 + tension * 0.21;
    const topDropY = 0.66 - tension * 0.095;
    const botBendZ = 0.068 + tension * 0.16;
    const botRiseY = -0.42 + tension * 0.065;
    return {
      topTip: new THREE.Vector3(0, topDropY, topBendZ),
      botTip: new THREE.Vector3(0, botRiseY, botBendZ),
    };
  }

  private createBowLimbGeometry(tension: number): THREE.TubeGeometry {
    const { topTip, botTip } = this.getBowTips(tension);
    const curve = new THREE.CatmullRomCurve3([
      botTip,
      new THREE.Vector3(0, -0.24 + tension * 0.02, 0.02 + tension * 0.055),
      new THREE.Vector3(0, -0.05, 0.0),
      new THREE.Vector3(0, 0.19 - tension * 0.015, 0.01 + tension * 0.045),
      new THREE.Vector3(0, 0.44 - tension * 0.045, 0.035 + tension * 0.12),
      topTip,
    ]);
    return new THREE.TubeGeometry(curve, 24, 0.0092, 7, false);
  }

  private updateGeometryForTension(tension: number, twangOffsetZ: number): void {
    const quantized = Math.round(tension * 60) / 60;
    if (Math.abs(quantized - this.lastBuiltTension) > 0.001) {
      const oldGeo = this.limbMesh.geometry;
      this.limbMesh.geometry = this.createBowLimbGeometry(quantized);
      oldGeo.dispose();
      this.lastBuiltTension = quantized;
    }

    const { topTip, botTip } = this.getBowTips(tension);
    const nockY = 0.03;
    const nockZ = 0.072 + tension * 0.34 + twangOffsetZ;

    this.stringPositions[0] = topTip.x;
    this.stringPositions[1] = topTip.y;
    this.stringPositions[2] = topTip.z;

    this.stringPositions[3] = 0;
    this.stringPositions[4] = nockY;
    this.stringPositions[5] = nockZ;

    this.stringPositions[6] = botTip.x;
    this.stringPositions[7] = botTip.y;
    this.stringPositions[8] = botTip.z;

    const attr = this.stringLine.geometry.attributes.position as THREE.BufferAttribute;
    attr.needsUpdate = true;

    this.nockedArrow.position.set(-0.018, nockY, nockZ);
    this.nockedArrow.visible = this.arrowVisible;
  }

  public triggerRelease(tension: number): void {
    this.twangAmp = 0.045 + tension * 0.06;
    this.twangPhase = 0;
    this.arrowVisible = false;
  }

  public setArrowNocked(visible: boolean): void {
    this.arrowVisible = visible;
    this.nockedArrow.visible = visible;
  }

  public update(dt: number, targetTension: number, zoomLevel: number, elapsedSec: number): void {
    // Smooth tension interpolation
    const lerpRate = targetTension < this.currentTension ? 24 : 16;
    this.currentTension += (targetTension - this.currentTension) * Math.min(1, dt * lerpRate);

    // Damped bowstring twang vibration after release
    let twangZ = 0;
    if (this.twangAmp > 0.0005) {
      this.twangPhase += dt * 46;
      this.twangAmp *= Math.exp(-dt * 9.5);
      twangZ = Math.sin(this.twangPhase) * this.twangAmp;
    } else {
      this.twangAmp = 0;
    }

    // Smoothly tuck bow off to the right edge as scope zooms in (1x -> 4x)
    const zoomTarget = THREE.MathUtils.clamp((zoomLevel - 1) / 1.8, 0, 1);
    this.zoomBlend += (zoomTarget - this.zoomBlend) * Math.min(1, dt * 12);

    // Gentle breathing + subtle high-tension draw tremor
    const breathY = Math.sin(elapsedSec * 1.6) * 0.004;
    const tremor =
      this.currentTension > 0.72
        ? Math.sin(elapsedSec * 34) * 0.0022 * ((this.currentTension - 0.72) / 0.28)
        : 0;

    this.bowPivot.position.set(
      0.30 + this.zoomBlend * 0.42 - this.currentTension * 0.05 + tremor,
      -0.20 + breathY - this.zoomBlend * 0.22 + this.currentTension * 0.03,
      -0.56 - this.currentTension * 0.03
    );
    this.bowPivot.rotation.set(
      0.05 + this.currentTension * 0.04,
      -0.13 - this.zoomBlend * 0.22,
      0.15 - this.currentTension * 0.06
    );
    this.group.visible = this.zoomBlend < 0.96;

    this.updateGeometryForTension(this.currentTension, twangZ);
  }
}
