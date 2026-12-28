import * as THREE from 'three';
import type { WeaponTier } from './types';

export interface PlayerProjectile {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  tier: WeaponTier | 'enoki';
  damage: number;
  blastRadius: number;
  piercing: boolean;
  hitIds: Set<number>;
  age: number;
  maxAge: number;
  active: boolean;
}

export interface RearBomb {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  fuse: number;
  active: boolean;
}

export interface EnemyBolt {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  age: number;
  maxAge: number;
  active: boolean;
}

export interface SporeOrb {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  value: number;
  age: number;
  active: boolean;
}

export class WeaponSystem {
  public readonly playerProjectiles: PlayerProjectile[] = [];
  public readonly rearBombs: RearBomb[] = [];
  public readonly enemyBolts: EnemyBolt[] = [];
  public readonly sporeOrbs: SporeOrb[] = [];
  public readonly root: THREE.Group;

  private stemMat = new THREE.MeshStandardMaterial({ color: 0xfef5df, roughness: 0.55 });
  private shimejiCapMat = new THREE.MeshStandardMaterial({ color: 0x9c6538, roughness: 0.5 });
  private eringiCapMat = new THREE.MeshStandardMaterial({ color: 0xd9b88c, roughness: 0.45, emissive: 0x443311, emissiveIntensity: 0.25 });
  private matsutakeCapMat = new THREE.MeshStandardMaterial({ color: 0x7c3e16, roughness: 0.4, emissive: 0xff6600, emissiveIntensity: 0.55 });
  private giantCapMat = new THREE.MeshStandardMaterial({ color: 0xffb703, roughness: 0.3, emissive: 0xff7b00, emissiveIntensity: 1.25 });
  private bombCapMat = new THREE.MeshStandardMaterial({ color: 0xe62e3d, roughness: 0.4, emissive: 0xaa1111, emissiveIntensity: 0.5 });
  private enokiMat = new THREE.MeshBasicMaterial({ color: 0xfffdf0 });
  private enemyBoltMat = new THREE.MeshBasicMaterial({ color: 0xff4d3b });
  private sporeMat = new THREE.MeshStandardMaterial({ color: 0x9eff66, emissive: 0x55e038, emissiveIntensity: 1.1 });

  constructor(scene: THREE.Scene) {
    this.root = new THREE.Group();
    scene.add(this.root);
  }

  public clear(): void {
    for (const p of this.playerProjectiles) this.root.remove(p.mesh);
    this.playerProjectiles.length = 0;

    for (const b of this.rearBombs) this.root.remove(b.mesh);
    this.rearBombs.length = 0;

    for (const eb of this.enemyBolts) this.root.remove(eb.mesh);
    this.enemyBolts.length = 0;

    for (const s of this.sporeOrbs) this.root.remove(s.mesh);
    this.sporeOrbs.length = 0;
  }

  private buildMushroomMesh(tier: WeaponTier | 'enoki'): THREE.Group {
    const g = new THREE.Group();
    if (tier === 'enoki') {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.95), this.enokiMat);
      g.add(s);
      return g;
    }

    let scale = 1.0;
    let capMat = this.shimejiCapMat;
    let stemLen = 0.65;
    let capW = 0.58;

    if (tier === 'shimeji') {
      scale = 0.95;
      capMat = this.shimejiCapMat;
      stemLen = 0.65;
      capW = 0.54;
    } else if (tier === 'eringi') {
      scale = 1.18;
      capMat = this.eringiCapMat;
      stemLen = 1.15; // tall stout Eringi!
      capW = 0.68;
    } else if (tier === 'matsutake') {
      scale = 1.45;
      capMat = this.matsutakeCapMat;
      stemLen = 0.85;
      capW = 0.9;
    } else {
      // giant_matsutake
      scale = 2.45;
      capMat = this.giantCapMat;
      stemLen = 0.95;
      capW = 1.12;
    }

    // Orient mushroom cap forward along -Z
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.32 * scale, 0.32 * scale, stemLen * scale), this.stemMat);
    stem.position.z = stemLen * 0.3 * scale;
    g.add(stem);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(capW * scale, capW * scale, 0.44 * scale), capMat);
    cap.position.z = -stemLen * 0.32 * scale;
    g.add(cap);

    const tip = new THREE.Mesh(new THREE.BoxGeometry(capW * 0.65 * scale, capW * 0.65 * scale, 0.24 * scale), capMat);
    tip.position.z = -stemLen * 0.55 * scale;
    g.add(tip);

    return g;
  }

  public spawnPlayerShot(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    tier: WeaponTier | 'enoki',
  ): void {
    const mesh = this.buildMushroomMesh(tier);
    mesh.position.copy(origin);
    mesh.lookAt(origin.clone().add(dir));
    this.root.add(mesh);

    let speed = 56;
    let damage = 18;
    let blastRadius = 2.0;
    let piercing = false;
    let maxAge = 1.65;

    if (tier === 'enoki') {
      speed = 92;
      damage = 9;
      blastRadius = 0.8;
      maxAge = 0.9;
    } else if (tier === 'shimeji') {
      speed = 60;
      damage = 18;
      blastRadius = 2.0;
    } else if (tier === 'eringi') {
      speed = 68;
      damage = 30;
      blastRadius = 2.5;
      piercing = true;
    } else if (tier === 'matsutake') {
      speed = 54;
      damage = 54;
      blastRadius = 6.2;
    } else {
      // giant_matsutake
      speed = 50;
      damage = 95;
      blastRadius = 10.5;
      piercing = false;
    }

    this.playerProjectiles.push({
      mesh,
      pos: origin.clone(),
      vel: dir.clone().multiplyScalar(speed),
      tier,
      damage,
      blastRadius,
      piercing,
      hitIds: new Set(),
      age: 0,
      maxAge,
      active: true,
    });
  }

  public spawnRearBomb(origin: THREE.Vector3, rearDir: THREE.Vector3): void {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.65, 0.62), this.stemMat);
    stem.position.y = 0.35;
    g.add(stem);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.65, 1.32), this.bombCapMat);
    cap.position.y = 0.88;
    g.add(cap);
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.32), this.stemMat);
    dot.position.set(0.28, 1.24, 0.18);
    g.add(dot);

    g.position.copy(origin);
    this.root.add(g);

    this.rearBombs.push({
      mesh: g,
      pos: origin.clone(),
      vel: rearDir.clone().multiplyScalar(11.5).add(new THREE.Vector3(0, 6.2, 0)),
      age: 0,
      fuse: 0.48,
      active: true,
    });
  }

  public spawnEnemyBolt(origin: THREE.Vector3, dir: THREE.Vector3, damage: number, speed: number): void {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.95), this.enemyBoltMat);
    mesh.position.copy(origin);
    mesh.lookAt(origin.clone().add(dir));
    this.root.add(mesh);

    this.enemyBolts.push({
      mesh,
      pos: origin.clone(),
      vel: dir.clone().multiplyScalar(speed),
      damage,
      age: 0,
      maxAge: 2.8,
      active: true,
    });
  }

  public spawnSporeOrb(origin: THREE.Vector3, value: number): void {
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), this.sporeMat);
    mesh.position.set(origin.x, Math.max(1.2, origin.y + 1.0), origin.z);
    this.root.add(mesh);

    this.sporeOrbs.push({
      mesh,
      pos: mesh.position.clone(),
      vel: new THREE.Vector3((Math.random() - 0.5) * 6, 5.5, (Math.random() - 0.5) * 6),
      value,
      age: 0,
      active: true,
    });
  }

  public cleanupInactive(): void {
    for (let i = this.playerProjectiles.length - 1; i >= 0; i--) {
      if (!this.playerProjectiles[i].active) {
        this.root.remove(this.playerProjectiles[i].mesh);
        this.playerProjectiles.splice(i, 1);
      }
    }
    for (let i = this.rearBombs.length - 1; i >= 0; i--) {
      if (!this.rearBombs[i].active) {
        this.root.remove(this.rearBombs[i].mesh);
        this.rearBombs.splice(i, 1);
      }
    }
    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      if (!this.enemyBolts[i].active) {
        this.root.remove(this.enemyBolts[i].mesh);
        this.enemyBolts.splice(i, 1);
      }
    }
    for (let i = this.sporeOrbs.length - 1; i >= 0; i--) {
      if (!this.sporeOrbs[i].active) {
        this.root.remove(this.sporeOrbs[i].mesh);
        this.sporeOrbs.splice(i, 1);
      }
    }
  }
}
