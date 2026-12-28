import { evaluateBlocker } from './blocker';
import { vfxRandom } from './prng';
import type {
  ChamberDef,
  ChuteDef,
  FlowEvent,
  MovingBlockerDef,
  PuzzleDef,
  PuzzleState,
  Substance,
} from './types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  kind: 'steam' | 'sparkle' | 'ember' | 'water' | 'boom' | 'glitch';
  color: string;
}

interface TravelingItem {
  substance: Substance;
  fromId: string;
  toId: string;
  t: number; // 0..maxT
  maxT: number;
  delay: number;
  duration: number;
}

interface LinkGroupStyle {
  label: string;
  color: string;
  glow: string;
  rim: string;
  badgeText: string;
  frameTint: string;
}

const LINK_GROUP_PALETTE: readonly LinkGroupStyle[] = [
  {
    label: 'A',
    color: '#ff2b45', // 1st group: Vivid Red
    glow: '#ff7084',
    rim: '#ffe4e8',
    badgeText: '#ffffff',
    frameTint: '#4f101a',
  },
  {
    label: 'B',
    color: '#ffd91a', // 2nd group: Bright Yellow
    glow: '#fff078',
    rim: '#fffbe0',
    badgeText: '#1a1300',
    frameTint: '#4d3f08',
  },
  {
    label: 'C',
    color: '#1ce0ff', // 3rd group: Vivid Cyan
    glow: '#80f2ff',
    rim: '#e0fbff',
    badgeText: '#001c24',
    frameTint: '#083a47',
  },
  {
    label: 'D',
    color: '#e048ff', // 4th group: Vivid Magenta
    glow: '#f299ff',
    rim: '#fce6ff',
    badgeText: '#ffffff',
    frameTint: '#3e104d',
  },
  {
    label: 'E',
    color: '#ff8a1f', // 5th group: Vivid Orange
    glow: '#ffbd75',
    rim: '#fff0de',
    badgeText: '#1f0d00',
    frameTint: '#4d2608',
  },
  {
    label: 'F',
    color: '#7dff2e', // 6th group: Vivid Lime
    glow: '#b8ff85',
    rim: '#ecffe0',
    badgeText: '#0e2200',
    frameTint: '#20450a',
  },
];

function getLinkGroupStyle(index: number): LinkGroupStyle {
  const base = LINK_GROUP_PALETTE[index % LINK_GROUP_PALETTE.length];
  if (index < LINK_GROUP_PALETTE.length) return base;
  return {
    ...base,
    label: String.fromCharCode(65 + (index % 26)),
  };
}

interface PinGeometry {
  pinId: string;
  keyNumber: number; // 1-based keyboard/display badge number (1..N)
  cx: number; // shutter center x
  cy: number; // shutter center y
  angle: number; // angle across the corridor (perpendicular to chute, oriented left-to-right)
  slideDir: -1 | 1; // -1 = slides left into left storage pod, +1 = slides right into right storage pod
  innerW: number; // corridor aperture width spanned by the single sliding door plate
  leftPodW: number; // width of left frame/housing pod
  rightPodW: number; // width of right frame/housing pod
  totalW: number; // innerW + leftPodW + rightPodW
  plateH: number; // thickness of sliding armor plate along corridor
  frameH: number; // thickness of outer shutter frame along corridor
  linkGroup?: string; // set ONLY for actually linked groups (>= 2 pins)
  linkStyle?: LinkGroupStyle;
}

interface BoardRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export class VaultRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private width = 390;
  private height = 844;
  private board: BoardRect = { x: 16, y: 120, w: 358, h: 560 };

  private titleBgImg: HTMLImageElement | null = null;
  private mbBgImg: HTMLImageElement | null = null;
  private ssdImg: HTMLImageElement | null = null;
  private dataFileImg: HTMLImageElement | null = null;
  private bugImg: HTMLImageElement | null = null;
  private binImg: HTMLImageElement | null = null;
  private keyImg: HTMLImageElement | null = null;

  private isTitleMode = true;
  private isLargeMap = false;
  private time = 0;
  private particles: Particle[] = [];
  private dustMotes: Array<{ x: number; y: number; r: number; sp: number; ph: number }> = [];
  private boardLeds: Array<{ x: number; y: number; color: string; ph: number; speed: number }> = [];
  private traveling: TravelingItem[] = [];
  private pinPullProgress: Record<string, number> = {};
  private pinFlashTimer: Record<string, number> = {};
  private pinGeoms: PinGeometry[] = [];
  private hoveredPinId: string | null = null;
  private hintPinId: string | null = null;
  private hasRuleBanner = false;
  private hasSuspendBar = false;
  private shakeTime = 0;
  private shakeMag = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;

    for (let i = 0; i < 22; i++) {
      this.dustMotes.push({
        x: vfxRandom(),
        y: vfxRandom(),
        r: 1.1 + vfxRandom() * 1.8,
        sp: 0.014 + vfxRandom() * 0.022,
        ph: vfxRandom() * Math.PI * 2,
      });
    }

    // Subtle status LEDs around motherboard edges
    this.boardLeds = [
      { x: 0.08, y: 0.14, color: '#38f2a6', ph: 0.2, speed: 1.9 },
      { x: 0.92, y: 0.16, color: '#38f2a6', ph: 1.8, speed: 1.5 },
      { x: 0.07, y: 0.48, color: '#f3c653', ph: 3.1, speed: 2.3 },
      { x: 0.93, y: 0.54, color: '#45d4ff', ph: 4.5, speed: 1.7 },
      { x: 0.10, y: 0.86, color: '#38f2a6', ph: 2.4, speed: 2.1 },
      { x: 0.91, y: 0.88, color: '#f3c653', ph: 0.9, speed: 1.6 },
    ];

    this.loadImage('assets/backgrounds/title_desk_bg.png', (img) => (this.titleBgImg = img));
    this.loadImage('assets/backgrounds/motherboard_bg.png', (img) => (this.mbBgImg = img));
    this.loadImage('assets/sprites/dest_ssd.png', (img) => (this.ssdImg = img));
    this.loadImage('assets/sprites/data_file.png', (img) => (this.dataFileImg = img));
    this.loadImage('assets/sprites/red_bug.png', (img) => (this.bugImg = img));
    this.loadImage('assets/sprites/quarantine_bin.png', (img) => (this.binImg = img));
    this.loadImage('assets/sprites/access_key.png', (img) => (this.keyImg = img));
    this.resize();
  }

  private loadImage(src: string, onLoad: (img: HTMLImageElement) => void): void {
    const img = new Image();
    img.onload = () => onLoad(img);
    img.src = src;
  }

  setTitleMode(isTitle: boolean): void {
    this.isTitleMode = isTitle;
  }

  setHasRuleBanner(hasBanner: boolean): void {
    if (this.hasRuleBanner !== hasBanner) {
      this.hasRuleBanner = hasBanner;
      this.resize();
    }
  }

  setHasSuspendBar(hasBar: boolean): void {
    if (this.hasSuspendBar !== hasBar) {
      this.hasSuspendBar = hasBar;
      this.resize();
    }
  }

  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(320, rect.width || window.innerWidth);
    this.height = Math.max(320, rect.height || window.innerHeight);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);

    // Reserve clean top/bottom safe zones for HUD + optional 1-line rule banner + endless suspend bar
    const compact = this.height < 520;
    const bannerExtra = this.hasRuleBanner ? (compact ? 24 : 30) : 0;
    const suspendExtra = this.hasSuspendBar && !compact ? 54 : 0;
    const topMargin = (compact ? 94 : 126) + bannerExtra;
    const bottomMargin = (compact ? 58 : 74) + suspendExtra;
    const availH = Math.max(190, this.height - topMargin - bottomMargin);
    const availW = Math.min(460, this.width - 20);

    // For large multi-tier hard maps on tall/portrait screens, expand vertically to use free height
    let targetAspect = 0.74;
    if (this.isLargeMap) {
      if (availH > availW * 1.25) {
        targetAspect = Math.max(0.56, availW / availH);
      } else {
        targetAspect = 0.78;
      }
    }

    let bw = availW;
    let bh = bw / targetAspect;
    if (bh > availH) {
      bh = availH;
      bw = Math.min(availW, bh * targetAspect);
    }
    this.board = {
      x: (this.width - bw) / 2,
      y: topMargin + (availH - bh) / 2,
      w: bw,
      h: bh,
    };
  }

  resetForPuzzle(puzzle: PuzzleDef): void {
    const nextLarge = Boolean(puzzle.isLargeMap);
    if (this.isLargeMap !== nextLarge) {
      this.isLargeMap = nextLarge;
      this.resize();
    }
    this.particles = [];
    this.traveling = [];
    this.pinPullProgress = {};
    this.pinFlashTimer = {};
    this.hintPinId = null;
    this.shakeTime = 0;
    for (const p of puzzle.pins) {
      this.pinPullProgress[p.id] = 0;
      this.pinFlashTimer[p.id] = 0;
    }
    const chamberMap = new Map(puzzle.chambers.map((c) => [c.id, c]));
    this.computePinGeometries(puzzle, chamberMap);
  }

  exportBoardVisualState(): {
    pinPullProgress: Record<string, number>;
    traveling: TravelingItem[];
    hintPinId: string | null;
  } {
    return {
      pinPullProgress: { ...this.pinPullProgress },
      traveling: this.traveling.map((tr) => ({ ...tr })),
      hintPinId: this.hintPinId,
    };
  }

  restoreBoardVisualState(
    puzzle: PuzzleDef,
    state: PuzzleState,
    visual: {
      pinPullProgress: Record<string, number>;
      traveling: TravelingItem[];
      hintPinId: string | null;
    },
  ): void {
    const validChambers = new Set(puzzle.chambers.map((c) => c.id));
    const validPins = new Set(puzzle.pins.map((p) => p.id));

    for (const p of puzzle.pins) {
      const savedProg = visual.pinPullProgress[p.id];
      if (typeof savedProg === 'number' && Number.isFinite(savedProg)) {
        this.pinPullProgress[p.id] = Math.min(1, Math.max(0, savedProg));
      } else {
        this.pinPullProgress[p.id] = state.pulledPins.has(p.id) ? 1 : 0;
      }
      this.pinFlashTimer[p.id] = 0;
    }

    this.traveling = visual.traveling
      .filter((tr) => validChambers.has(tr.fromId) && validChambers.has(tr.toId))
      .map((tr) => ({ ...tr }));

    this.hintPinId =
      visual.hintPinId && validPins.has(visual.hintPinId) && !state.pulledPins.has(visual.hintPinId)
        ? visual.hintPinId
        : null;
  }

  getTravelingCount(): number {
    return this.traveling.length;
  }

  setHintPin(pinId: string | null): void {
    this.hintPinId = pinId;
  }

  setHoveredPin(pinId: string | null): void {
    this.hoveredPinId = pinId;
  }

  triggerBlockerImpact(normX: number, normY: number): void {
    const cx = this.bx(normX);
    const cy = this.by(normY);
    this.shakeTime = 0.36;
    this.shakeMag = 9;
    for (let i = 0; i < 30; i++) {
      const ang = vfxRandom() * Math.PI * 2;
      const sp = 55 + vfxRandom() * 170;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        r: 4 + vfxRandom() * 6.5,
        life: 0,
        maxLife: 0.42 + vfxRandom() * 0.28,
        kind: i % 2 === 0 ? 'glitch' : 'boom',
        color: i % 3 === 0 ? '#ff3b4f' : i % 3 === 1 ? '#ffb830' : '#ff6b7b',
      });
    }
  }

  triggerEvents(
    puzzle: PuzzleDef,
    events: FlowEvent[],
    truncatedHit?: { chuteId: string; maxT: number; substance: Substance },
  ): void {
    const chamberMap = new Map(puzzle.chambers.map((c) => [c.id, c]));
    // Track per-substance chained hop delays so multi-hop moves animate sequentially
    const arrivalDelayByChamberSub = new Map<string, number>();

    for (const ev of events) {
      if (ev.type === 'pin_pull' && ev.pinIds) {
        for (const id of ev.pinIds) {
          this.pinFlashTimer[id] = 0.65;
        }
      } else if (ev.type === 'move' && ev.from && ev.to && ev.substance) {
        const dur = ev.substance === 'water' || ev.substance === 'lava' ? 0.34 : 0.40;
        const fromKey = `${ev.from}|${ev.substance}`;
        const delay = arrivalDelayByChamberSub.get(fromKey) ?? 0;
        const isHitHop =
          Boolean(truncatedHit) &&
          ev.chuteId === truncatedHit!.chuteId &&
          ev.substance === truncatedHit!.substance;
        const maxT = isHitHop ? truncatedHit!.maxT : 1;
        this.traveling.push({
          substance: ev.substance,
          fromId: ev.from,
          toId: ev.to,
          t: 0,
          maxT,
          delay,
          duration: dur,
        });
        if (!isHitHop) {
          arrivalDelayByChamberSub.set(`${ev.to}|${ev.substance}`, delay + dur * 0.85);
        }
      } else if (ev.type === 'cool_steam' && ev.chamberId) {
        // Cryo cooling mist + cyan data frost sparks
        const ch = chamberMap.get(ev.chamberId);
        if (ch) {
          const cx = this.bx(ch.x);
          const cy = this.by(ch.y);
          for (let i = 0; i < 20; i++) {
            const ang = vfxRandom() * Math.PI * 2;
            const sp = 24 + vfxRandom() * 72;
            this.particles.push({
              x: cx + (vfxRandom() - 0.5) * this.bw(ch.w) * 0.5,
              y: cy + (vfxRandom() - 0.5) * this.bh(ch.h) * 0.3,
              vx: Math.cos(ang) * sp * 0.6,
              vy: -32 - vfxRandom() * 75,
              r: 7 + vfxRandom() * 12,
              life: 0,
              maxLife: 0.7 + vfxRandom() * 0.45,
              kind: 'steam',
              color: i % 2 === 0 ? 'rgba(130, 238, 255, 0.72)' : 'rgba(220, 252, 255, 0.8)',
            });
          }
          for (let i = 0; i < 12; i++) {
            const ang = vfxRandom() * Math.PI * 2;
            const sp = 45 + vfxRandom() * 110;
            this.particles.push({
              x: cx,
              y: cy,
              vx: Math.cos(ang) * sp,
              vy: Math.sin(ang) * sp - 20,
              r: 3 + vfxRandom() * 3.5,
              life: 0,
              maxLife: 0.5 + vfxRandom() * 0.35,
              kind: 'sparkle',
              color: '#6ceeff',
            });
          }
        }
      } else if (ev.type === 'explode' && ev.chamberId) {
        // Red bug glitch / error burst
        const ch = chamberMap.get(ev.chamberId);
        if (ch) {
          const cx = this.bx(ch.x);
          const cy = this.by(ch.y);
          this.shakeTime = 0.32;
          this.shakeMag = 8;
          for (let i = 0; i < 28; i++) {
            const ang = vfxRandom() * Math.PI * 2;
            const sp = 55 + vfxRandom() * 165;
            this.particles.push({
              x: cx,
              y: cy,
              vx: Math.cos(ang) * sp,
              vy: Math.sin(ang) * sp,
              r: 4 + vfxRandom() * 7,
              life: 0,
              maxLife: 0.4 + vfxRandom() * 0.3,
              kind: i % 3 === 0 ? 'boom' : 'glitch',
              color: i % 3 === 0 ? '#ff4252' : i % 3 === 1 ? '#ff2a85' : '#ff9138',
            });
          }
        }
      } else if (ev.type === 'key_unlock' && ev.chamberId) {
        // Access key authentication burst (gold + cyan)
        const ch = chamberMap.get(ev.chamberId);
        if (ch) {
          const cx = this.bx(ch.x);
          const cy = this.by(ch.y);
          for (let i = 0; i < 24; i++) {
            const ang = vfxRandom() * Math.PI * 2;
            const sp = 40 + vfxRandom() * 115;
            this.particles.push({
              x: cx,
              y: cy,
              vx: Math.cos(ang) * sp,
              vy: Math.sin(ang) * sp - 20,
              r: 3.5 + vfxRandom() * 4.5,
              life: 0,
              maxLife: 0.58 + vfxRandom() * 0.4,
              kind: i % 2 === 0 ? 'sparkle' : 'glitch',
              color: i % 2 === 0 ? '#ffe588' : '#5ef2ff',
            });
          }
        }
      } else if (ev.type === 'gem_collect' && ev.chamberId) {
        // Data file transfer to SSD (bright emerald + gold data bits)
        const ch = chamberMap.get(ev.chamberId);
        if (ch) {
          const cx = this.bx(ch.x);
          const cy = this.by(ch.y);
          for (let i = 0; i < 28; i++) {
            const ang = vfxRandom() * Math.PI * 2;
            const sp = 35 + vfxRandom() * 125;
            this.particles.push({
              x: cx,
              y: cy,
              vx: Math.cos(ang) * sp,
              vy: Math.sin(ang) * sp - 35,
              r: 3 + vfxRandom() * 4.8,
              life: 0,
              maxLife: 0.65 + vfxRandom() * 0.45,
              kind: i % 3 === 0 ? 'glitch' : 'sparkle',
              color: i % 2 === 0 ? '#57ffb8' : '#ffe588',
            });
          }
        }
      }
    }
  }

  private bx(nx: number): number {
    return this.board.x + nx * this.board.w;
  }
  private by(ny: number): number {
    return this.board.y + ny * this.board.h;
  }
  private bw(nw: number): number {
    return nw * this.board.w;
  }
  private bh(nh: number): number {
    return nh * this.board.h;
  }

  update(dt: number, puzzle: PuzzleDef | null, state: PuzzleState | null): void {
    this.time += dt;
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    if (puzzle && state) {
      for (const p of puzzle.pins) {
        const pulled = state.pulledPins.has(p.id);
        const cur = this.pinPullProgress[p.id] ?? 0;
        const target = pulled ? 1 : 0;
        if (cur !== target) {
          const speed = 5.2;
          this.pinPullProgress[p.id] =
            cur < target ? Math.min(1, cur + dt * speed) : Math.max(0, cur - dt * speed);
        }
        const fl = this.pinFlashTimer[p.id] ?? 0;
        if (fl > 0) {
          this.pinFlashTimer[p.id] = Math.max(0, fl - dt);
        }
      }
    }

    for (let i = this.traveling.length - 1; i >= 0; i--) {
      const tr = this.traveling[i];
      if (tr.delay > 0) {
        tr.delay = Math.max(0, tr.delay - dt);
        continue;
      }
      tr.t += dt / tr.duration;
      if (tr.t >= tr.maxT) {
        this.traveling.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'steam') {
        p.r += dt * 15;
        p.vx *= 0.96;
      } else if (p.kind === 'sparkle') {
        p.vy += 110 * dt;
      } else if (p.kind === 'boom' || p.kind === 'glitch') {
        p.vx *= 0.92;
        p.vy *= 0.92;
      }
    }
  }

  /**
   * Oriented mechanical shutter hit-test guaranteeing >=44px mobile tap targets
   * while resolving strictly to the closest shutter so adjacent shutters never misfire.
   */
  hitTestPin(clientX: number, clientY: number, state: PuzzleState | null): string | null {
    if (!state || state.status !== 'active') return null;
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    let bestId: string | null = null;
    let bestVisualDist = Infinity;
    let bestCenterDist = Infinity;

    for (const g of this.pinGeoms) {
      if (state.pulledPins.has(g.pinId)) continue;

      // Transform tap into shutter's local coordinate frame (lx across corridor, ly along corridor)
      const dx = x - g.cx;
      const dy = y - g.cy;
      const cos = Math.cos(-g.angle);
      const sin = Math.sin(-g.angle);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;

      const halfInner = g.innerW * 0.5;
      const minX = -halfInner - g.leftPodW;
      const maxX = halfInner + g.rightPodW;
      const visMidX = (minX + maxX) * 0.5;
      const visHalfW = (maxX - minX) * 0.5;
      const visHalfH = g.frameH * 0.5;
      // Guarantee at least 44x44px touch target on mobile
      const hitHalfW = Math.max(22, visHalfW + 4);
      const hitHalfH = Math.max(22, visHalfH + 10);

      if (Math.abs(lx - visMidX) <= hitHalfW && Math.abs(ly) <= hitHalfH) {
        // Distance to actual visual shutter body (0 if directly on the shutter)
        const ex = lx < minX ? minX - lx : lx > maxX ? lx - maxX : 0;
        const ey = Math.max(0, Math.abs(ly) - visHalfH);
        const visualDist = Math.hypot(ex, ey);
        const centerDist = Math.hypot(lx - visMidX, ly);

        if (
          visualDist < bestVisualDist - 0.5 ||
          (Math.abs(visualDist - bestVisualDist) <= 0.5 && centerDist < bestCenterDist)
        ) {
          bestVisualDist = visualDist;
          bestCenterDist = centerDist;
          bestId = g.pinId;
        }
      }
    }

    return bestId;
  }

  getPinCenter(pinId: string): { x: number; y: number } | null {
    const g = this.pinGeoms.find((p) => p.pinId === pinId);
    if (!g) return null;
    return { x: g.cx, y: g.cy };
  }

  getPinIdByNumber(keyNumber: number): string | null {
    const g = this.pinGeoms.find((p) => p.keyNumber === keyNumber);
    return g ? g.pinId : null;
  }

  getPinNumberMap(): Record<number, string> {
    const map: Record<number, string> = {};
    for (const g of this.pinGeoms) {
      map[g.keyNumber] = g.pinId;
    }
    return map;
  }

  render(puzzle: PuzzleDef | null, state: PuzzleState | null, puzzleTime = 0): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Title PC desk background OR deep-green motherboard gameplay background
    this.drawBackground(ctx);

    if (!this.isTitleMode && puzzle && state) {
      ctx.save();
      if (this.shakeTime > 0) {
        const s = (this.shakeTime / 0.32) * this.shakeMag;
        ctx.translate((vfxRandom() - 0.5) * s * 2, (vfxRandom() - 0.5) * s * 2);
      }

      this.drawBoardFrame(ctx);
      const chamberMap = new Map(puzzle.chambers.map((c) => [c.id, c]));

      // 2. Thick, glowing playable transfer circuits (high contrast against dark PCB)
      for (const ct of puzzle.chutes) {
        const from = chamberMap.get(ct.from);
        const to = chamberMap.get(ct.to);
        if (from && to) this.drawChute(ctx, ct, from, to, state);
      }

      // 3. PCB module bays (backgrounds + contents)
      for (const ch of puzzle.chambers) {
        this.drawChamberBack(ctx, ch, state);
      }
      for (const ch of puzzle.chambers) {
        this.drawChamberContents(ctx, ch, state.contents[ch.id] || [], state);
      }

      // 4. Smoothly traveling items moving along transfer circuits
      this.drawTravelingItems(ctx, chamberMap);

      // 5. Chamber front glass/frame specular highlights & metallic rims
      for (const ch of puzzle.chambers) {
        this.drawChamberFront(ctx, ch, state);
      }

      // 5b. Hard-mode periodic horizontal moving obstacle blocks (rails + direction + passable gap)
      if (puzzle.blockers && puzzle.blockers.length > 0) {
        this.drawMovingBlockers(ctx, puzzle, chamberMap, puzzleTime);
      }

      // 6. Linked terminal pin connector lines
      this.computePinGeometries(puzzle, chamberMap);
      this.drawLinkedPinConnectors(ctx, state);

      // 7. Mechanical shutters with linked A/B badges and 1..9 number badges
      for (const g of this.pinGeoms) {
        this.drawPin(ctx, g, state);
      }

      // 8. PC data-rescue VFX particles
      this.drawParticles(ctx);

      ctx.restore();
    }

    ctx.restore();
  }

  private drawBackground(ctx: CanvasRenderingContext2D): void {
    // Deep PCB emerald base gradient
    const grad = ctx.createLinearGradient(0, 0, 0, this.height);
    grad.addColorStop(0, '#04140f');
    grad.addColorStop(0.5, '#072219');
    grad.addColorStop(1, '#030d0a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    const activeBg = this.isTitleMode ? this.titleBgImg : this.mbBgImg;
    if (activeBg && activeBg.complete && activeBg.naturalWidth > 0) {
      const iw = activeBg.naturalWidth;
      const ih = activeBg.naturalHeight;
      const scale = Math.max(this.width / iw, this.height / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.save();
      // Keep title desk vibrant and clear; keep motherboard rich yet dark so foreground circuits pop
      ctx.globalAlpha = this.isTitleMode ? 0.96 : 0.78;
      ctx.drawImage(activeBg, (this.width - dw) / 2, (this.height - dh) / 2, dw, dh);
      ctx.restore();
    }

    // Vignette & dark wash so playable elements always pop crisply
    const vig = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.45,
      Math.min(this.width, this.height) * 0.18,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.78,
    );
    if (this.isTitleMode) {
      vig.addColorStop(0, 'rgba(4, 18, 14, 0.02)');
      vig.addColorStop(1, 'rgba(2, 9, 7, 0.44)');
    } else {
      vig.addColorStop(0, 'rgba(3, 15, 11, 0.22)');
      vig.addColorStop(1, 'rgba(1, 8, 6, 0.72)');
    }
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle blinking LEDs on motherboard during gameplay
    if (!this.isTitleMode) {
      for (const led of this.boardLeds) {
        const blink = 0.28 + 0.55 * (0.5 + 0.5 * Math.sin(this.time * led.speed + led.ph));
        const lx = led.x * this.width;
        const ly = led.y * this.height;
        ctx.save();
        ctx.globalAlpha = blink * 0.55;
        ctx.fillStyle = led.color;
        ctx.shadowColor = led.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(lx, ly, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Subtle floating emerald/cyan data motes
    for (const m of this.dustMotes) {
      const my = ((m.y - this.time * m.sp) % 1 + 1) % 1;
      const mx = m.x + Math.sin(this.time * 0.8 + m.ph) * 0.012;
      const alpha = 0.16 + 0.2 * Math.sin(this.time * 1.8 + m.ph);
      ctx.fillStyle = `rgba(92, 245, 192, ${alpha.toFixed(2)})`;
      ctx.fillRect(mx * this.width, my * this.height, m.r * 1.3, m.r * 1.3);
    }
  }

  private drawBoardFrame(ctx: CanvasRenderingContext2D): void {
    const { x, y, w, h } = this.board;
    const pad = 8;
    ctx.save();

    // Dark emerald PCB substrate behind puzzle area
    ctx.fillStyle = 'rgba(4, 18, 13, 0.56)';
    ctx.strokeStyle = 'rgba(212, 170, 82, 0.55)';
    ctx.lineWidth = 2;
    this.roundRect(ctx, x - pad, y - pad, w + pad * 2, h + pad * 2, 16);
    ctx.fill();
    ctx.stroke();

    // Very dark, subtle decorative PCB traces inside the board frame (never competes with playable circuits)
    ctx.save();
    this.roundRect(ctx, x - pad + 2, y - pad + 2, w + pad * 2 - 4, h + pad * 2 - 4, 14);
    ctx.clip();
    ctx.strokeStyle = 'rgba(34, 108, 80, 0.15)';
    ctx.lineWidth = 1.2;
    for (let i = 1; i <= 5; i++) {
      const gx = x + (w * i) / 6;
      ctx.beginPath();
      ctx.moveTo(gx, y - pad);
      ctx.lineTo(gx, y + h * 0.35);
      ctx.lineTo(gx + (i % 2 === 0 ? 14 : -14), y + h * 0.35 + 14);
      ctx.lineTo(gx + (i % 2 === 0 ? 14 : -14), y + h + pad);
      ctx.stroke();
    }
    for (let j = 1; j <= 4; j++) {
      const gy = y + (h * j) / 5;
      ctx.beginPath();
      ctx.moveTo(x - pad, gy);
      ctx.lineTo(x + w + pad, gy);
      ctx.stroke();
    }
    ctx.restore();

    // Corner gold PCB mounting pads
    const corners = [
      [x - pad + 10, y - pad + 10],
      [x + w + pad - 10, y - pad + 10],
      [x - pad + 10, y + h + pad - 10],
      [x + w + pad - 10, y + h + pad - 10],
    ];
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#1b352a';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(232, 192, 98, 0.72)';
      ctx.stroke();
    }

    // Inner subtle emerald trace border
    ctx.strokeStyle = 'rgba(80, 232, 174, 0.16)';
    ctx.lineWidth = 1;
    this.roundRect(ctx, x - pad + 4, y - pad + 4, w + pad * 2 - 8, h + pad * 2 - 8, 13);
    ctx.stroke();
    ctx.restore();
  }

  private drawChute(
    ctx: CanvasRenderingContext2D,
    ct: ChuteDef,
    from: ChamberDef,
    to: ChamberDef,
    state: PuzzleState,
  ): void {
    const x1 = this.bx(from.x);
    const y1 = this.by(from.y);
    const x2 = this.bx(to.x);
    const y2 = this.by(to.y);
    const chuteW = Math.max(24, this.board.w * (ct.width ?? 0.088));
    const isLocked = Boolean(ct.lockedByKey && !state.keyUnlocked);
    const isOpen = (ct.pinId === null || state.pulledPins.has(ct.pinId)) && !isLocked;

    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);

    ctx.save();
    ctx.lineCap = 'round';

    // 1. Subtle outer glow for thick playable transfer circuit
    ctx.save();
    ctx.strokeStyle = isLocked
      ? 'rgba(245, 190, 66, 0.36)'
      : isOpen
        ? 'rgba(56, 248, 176, 0.35)'
        : 'rgba(66, 212, 158, 0.22)';
    ctx.lineWidth = chuteW + 12;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();

    // 2. Thick metallic circuit bus casing (high-contrast rim)
    ctx.strokeStyle = isLocked ? '#f0be4a' : isOpen ? '#59f2b8' : '#3ca882';
    ctx.lineWidth = chuteW + 6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // 3. Inner dark high-speed bus conduit
    ctx.strokeStyle = isLocked
      ? 'rgba(42, 28, 10, 0.96)'
      : isOpen
        ? 'rgba(9, 44, 34, 0.96)'
        : 'rgba(6, 28, 22, 0.96)';
    ctx.lineWidth = chuteW;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // 4. Center glowing optical transfer rail
    ctx.strokeStyle = isLocked
      ? 'rgba(245, 198, 86, 0.38)'
      : isOpen
        ? 'rgba(92, 255, 200, 0.55)'
        : 'rgba(72, 205, 160, 0.32)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // 5. Animated glowing light pulses running along the playable transfer circuit
    const pulseCount = 2;
    const speed = isOpen ? 0.85 : 0.42;
    for (let i = 0; i < pulseCount; i++) {
      const frac = (this.time * speed + i / pulseCount) % 1;
      const segLen = Math.min(24, len * 0.18);
      const px1 = x1 + dx * frac;
      const py1 = y1 + dy * frac;
      const ux = dx / len;
      const uy = dy / len;
      const px0 = px1 - ux * segLen;
      const py0 = py1 - uy * segLen;

      const pGrad = ctx.createLinearGradient(px0, py0, px1, py1);
      if (isLocked) {
        pGrad.addColorStop(0, 'rgba(255, 212, 102, 0)');
        pGrad.addColorStop(1, 'rgba(255, 220, 118, 0.72)');
      } else if (isOpen) {
        pGrad.addColorStop(0, 'rgba(84, 255, 198, 0)');
        pGrad.addColorStop(1, 'rgba(165, 255, 228, 0.95)');
      } else {
        pGrad.addColorStop(0, 'rgba(74, 232, 178, 0)');
        pGrad.addColorStop(1, 'rgba(115, 245, 202, 0.58)');
      }
      ctx.strokeStyle = pGrad;
      ctx.lineWidth = isOpen ? 5 : 3.5;
      ctx.beginPath();
      ctx.moveTo(px0, py0);
      ctx.lineTo(px1, py1);
      ctx.stroke();
    }

    // 6. Directional flow chevrons inside transfer circuit
    for (const frac of [0.35, 0.65]) {
      const mx = x1 + dx * frac;
      const my = y1 + dy * frac;
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(ang);
      ctx.strokeStyle = isOpen ? 'rgba(155, 255, 222, 0.78)' : 'rgba(130, 230, 196, 0.42)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-4, -5);
      ctx.lineTo(3.5, 0);
      ctx.lineTo(-4, 5);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Locked-by-key firewall bars & golden security lock badge
    if (isLocked) {
      const lockFrac = ct.pinId ? 0.72 : 0.52;
      const lx = x1 + dx * lockFrac;
      const ly = y1 + dy * lockFrac;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang + Math.PI / 2);

      // Security lock bars across circuit
      ctx.strokeStyle = '#ffd66b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-chuteW * 0.62, -4);
      ctx.lineTo(chuteW * 0.62, -4);
      ctx.moveTo(-chuteW * 0.62, 4);
      ctx.lineTo(chuteW * 0.62, 4);
      ctx.stroke();
      ctx.restore();

      // Upright security padlock badge
      ctx.save();
      ctx.translate(lx, ly);
      ctx.fillStyle = '#251a07';
      ctx.strokeStyle = '#ffd977';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#ffe588';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -3, 3.8, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#f3c653';
      ctx.fillRect(-5, -2.5, 10, 8);
      ctx.fillStyle = '#251a07';
      ctx.beginPath();
      ctx.arc(0, 1.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  private traceChamberPath(ctx: CanvasRenderingContext2D, ch: ChamberDef): void {
    const cx = this.bx(ch.x);
    const cy = this.by(ch.y);
    const w = this.bw(ch.w);
    const h = this.bh(ch.h);
    const l = cx - w / 2;
    const t = cy - h / 2;

    if (ch.shape === 'hex') {
      const cut = Math.min(w, h) * 0.2;
      ctx.beginPath();
      ctx.moveTo(l + cut, t);
      ctx.lineTo(l + w - cut, t);
      ctx.lineTo(l + w, t + cut);
      ctx.lineTo(l + w, t + h - cut);
      ctx.lineTo(l + w - cut, t + h);
      ctx.lineTo(l + cut, t + h);
      ctx.lineTo(l, t + h - cut);
      ctx.lineTo(l, t + cut);
      ctx.closePath();
    } else if (ch.shape === 'funnel') {
      const taper = w * 0.14;
      ctx.beginPath();
      ctx.moveTo(l + 8, t);
      ctx.lineTo(l + w - 8, t);
      ctx.quadraticCurveTo(l + w, t, l + w, t + 8);
      ctx.lineTo(l + w, t + h * 0.56);
      ctx.lineTo(l + w - taper, t + h);
      ctx.lineTo(l + taper, t + h);
      ctx.lineTo(l, t + h * 0.56);
      ctx.lineTo(l, t + 8);
      ctx.quadraticCurveTo(l, t, l + 8, t);
      ctx.closePath();
    } else {
      this.roundRect(ctx, l, t, w, h, 10);
    }
  }

  private drawChamberBack(
    ctx: CanvasRenderingContext2D,
    ch: ChamberDef,
    state: PuzzleState,
  ): void {
    const cx = this.bx(ch.x);
    const cy = this.by(ch.y);
    const h = this.bh(ch.h);
    ctx.save();
    this.traceChamberPath(ctx, ch);

    const g = ctx.createLinearGradient(cx, cy - h / 2, cx, cy + h / 2);
    if (ch.role === 'chest') {
      // Destination SSD bay
      g.addColorStop(0, 'rgba(13, 56, 42, 0.95)');
      g.addColorStop(1, 'rgba(6, 28, 22, 0.98)');
    } else if (ch.role === 'drain') {
      // Quarantine trash bay
      g.addColorStop(0, 'rgba(42, 16, 18, 0.94)');
      g.addColorStop(1, 'rgba(20, 8, 10, 0.98)');
    } else if (ch.role === 'keyhole') {
      if (state.keyUnlocked) {
        g.addColorStop(0, 'rgba(14, 72, 54, 0.94)');
        g.addColorStop(1, 'rgba(8, 38, 29, 0.98)');
      } else {
        g.addColorStop(0, 'rgba(50, 38, 14, 0.94)');
        g.addColorStop(1, 'rgba(24, 18, 7, 0.98)');
      }
    } else {
      // PCB transfer node chamber
      g.addColorStop(0, 'rgba(10, 38, 30, 0.92)');
      g.addColorStop(1, 'rgba(5, 20, 16, 0.96)');
    }
    ctx.fillStyle = g;
    ctx.fill();

    // Quarantine hazard stripe pattern
    if (ch.role === 'drain') {
      ctx.save();
      ctx.clip();
      const l = cx - this.bw(ch.w) / 2;
      const t = cy - h / 2;
      ctx.strokeStyle = 'rgba(235, 76, 76, 0.22)';
      ctx.lineWidth = 4;
      for (let x = l - h; x < l + this.bw(ch.w) + h; x += 14) {
        ctx.beginPath();
        ctx.moveTo(x, t);
        ctx.lineTo(x + h * 0.6, t + h);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private drawPillLabel(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    textColor: string,
    borderColor: string,
  ): void {
    ctx.save();
    const fontSize = this.board.w < 330 ? 9.5 : 10.5;
    ctx.font = `700 ${fontSize}px "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif`;
    const metrics = ctx.measureText(text);
    const padX = 5;
    const pillW = metrics.width + padX * 2;
    const pillH = fontSize + 5;
    const rx = x - pillW / 2;
    const ry = y - pillH / 2;

    ctx.fillStyle = 'rgba(3, 13, 10, 0.88)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    this.roundRect(ctx, rx, ry, pillW, pillH, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  private drawChamberContents(
    ctx: CanvasRenderingContext2D,
    ch: ChamberDef,
    items: Substance[],
    state: PuzzleState,
  ): void {
    const cx = this.bx(ch.x);
    const cy = this.by(ch.y);
    const w = this.bw(ch.w);
    const h = this.bh(ch.h);

    ctx.save();
    this.traceChamberPath(ctx, ch);
    ctx.clip();

    // 1. Cooled chip (stone), cooling pulse (water), overheated chip (lava)
    if (items.includes('stone')) {
      this.drawCooledChip(ctx, cx, cy, w, h);
    }

    if (items.includes('water')) {
      this.drawCoolingPulse(ctx, cx, cy, w, h);
    }
    if (items.includes('lava')) {
      this.drawOverheatedChip(ctx, cx, cy, w, h);
    }

    // 2. Destination SSD if chest chamber
    if (ch.role === 'chest') {
      const size = Math.min(w * 0.64, h * 0.76, 56);
      // Soft emerald glow behind SSD
      const glow = ctx.createRadialGradient(cx, cy - h * 0.08, 2, cx, cy - h * 0.08, size * 0.72);
      glow.addColorStop(0, 'rgba(72, 255, 184, 0.36)');
      glow.addColorStop(1, 'rgba(72, 255, 184, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy - h * 0.08, size * 0.72, 0, Math.PI * 2);
      ctx.fill();

      if (this.ssdImg && this.ssdImg.complete) {
        ctx.drawImage(this.ssdImg, cx - size / 2, cy - size / 2 - h * 0.09, size, size);
      } else {
        ctx.fillStyle = '#28a97b';
        ctx.fillRect(cx - size * 0.35, cy - size * 0.3, size * 0.7, size * 0.55);
      }
      this.drawPillLabel(ctx, '保存先SSD', cx, cy + h * 0.31, '#98ffd6', 'rgba(92, 245, 184, 0.65)');
    }

    // 2b. Access Key Auth Port (keyhole chamber)
    if (ch.role === 'keyhole') {
      const unlocked = state.keyUnlocked;
      const r = Math.min(w, h) * 0.24;
      ctx.save();
      ctx.translate(cx, cy - h * 0.12);
      ctx.fillStyle = unlocked ? 'rgba(92, 248, 190, 0.26)' : 'rgba(243, 215, 138, 0.18)';
      ctx.strokeStyle = unlocked ? '#7be8bd' : '#ffd977';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Digital key port / check icon
      if (unlocked) {
        ctx.strokeStyle = '#8ef8d3';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-r * 0.42, 0);
        ctx.lineTo(-r * 0.1, r * 0.34);
        ctx.lineTo(r * 0.46, -r * 0.34);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ffd977';
        ctx.beginPath();
        ctx.arc(0, -r * 0.18, r * 0.26, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-r * 0.15, -r * 0.04);
        ctx.lineTo(r * 0.15, -r * 0.04);
        ctx.lineTo(r * 0.23, r * 0.45);
        ctx.lineTo(-r * 0.23, r * 0.45);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      this.drawPillLabel(
        ctx,
        unlocked ? '認証済' : '認証ポート',
        cx,
        cy + h * 0.30,
        unlocked ? '#8ef8d3' : '#ffe588',
        unlocked ? 'rgba(123, 232, 189, 0.65)' : 'rgba(243, 215, 138, 0.65)',
      );
    }

    // 3. Quarantine Trash Bin (drain chamber)
    if (ch.role === 'drain') {
      const size = Math.min(w * 0.58, h * 0.68, 48);
      if (this.binImg && this.binImg.complete) {
        ctx.drawImage(this.binImg, cx - size / 2, cy - size / 2 - h * 0.10, size, size);
      }
      this.drawPillLabel(ctx, '隔離ゴミ箱', cx, cy + h * 0.31, '#ffb3a7', 'rgba(235, 96, 86, 0.65)');
    }

    // 4. Solid objects (data files, red bugs, access keys)
    const solids = items.filter((s) => s === 'gem' || s === 'bomb' || s === 'key');
    solids.forEach((sub, idx) => {
      const spread = solids.length > 1 ? (idx - (solids.length - 1) / 2) * (w * 0.36) : 0;
      const bob = Math.sin(this.time * 3.2 + idx * 1.5) * 2.2;
      const size = Math.min(w * 0.52, h * 0.62, 48);
      const sx = cx + spread;
      const sy = cy - h * 0.10 + bob;
      this.drawSolidSprite(ctx, sub, sx, sy, size);

      // Short, unmistakable Japanese label below solid icon (only once if stacked identical)
      if (solids.length === 1 || idx === 0) {
        const labelX = solids.length > 1 ? cx : sx;
        const labelY = cy + h * 0.31;
        if (sub === 'gem') {
          this.drawPillLabel(
            ctx,
            solids.length > 1 ? `データ×${solids.length}` : 'データ',
            labelX,
            labelY,
            '#8fffd0',
            'rgba(78, 245, 178, 0.65)',
          );
        } else if (sub === 'bomb') {
          this.drawPillLabel(ctx, 'バグ', labelX, labelY, '#ff9d96', 'rgba(255, 78, 78, 0.72)');
        } else if (sub === 'key') {
          this.drawPillLabel(ctx, 'キー', labelX, labelY, '#ffe994', 'rgba(245, 210, 96, 0.72)');
        }
      }
    });

    ctx.restore();
  }

  private drawCooledChip(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    w: number,
    h: number,
  ): void {
    const cw = Math.min(w * 0.66, 56);
    const ch = Math.min(h * 0.34, 24);
    const sx = cx - cw / 2;
    const sy = cy + h * 0.08 - ch / 2;

    // Stabilized dark-titanium cooled processor block
    const sg = ctx.createLinearGradient(cx, sy, cx, sy + ch);
    sg.addColorStop(0, '#3a565c');
    sg.addColorStop(1, '#1d2f34');
    ctx.fillStyle = sg;
    ctx.strokeStyle = 'rgba(116, 224, 238, 0.65)';
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, sx, sy, cw, ch, 4);
    ctx.fill();
    ctx.stroke();

    // Cool cyan stabilized status indicator
    ctx.fillStyle = '#6cf0ff';
    ctx.beginPath();
    ctx.arc(cx, sy + ch * 0.5, 3, 0, Math.PI * 2);
    ctx.fill();

    this.drawPillLabel(ctx, '冷却済', cx, cy + h * 0.33, '#a8f4ff', 'rgba(108, 240, 255, 0.5)');
  }

  private drawCoolingPulse(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    w: number,
    h: number,
  ): void {
    const levelY = cy - h * 0.14;
    const bottomY = cy + h / 2 + 2;
    const leftX = cx - w / 2;
    const rightX = cx + w / 2;

    // Translucent cyan energy field
    const g = ctx.createLinearGradient(cx, levelY, cx, bottomY);
    g.addColorStop(0, 'rgba(56, 206, 255, 0.45)');
    g.addColorStop(0.5, 'rgba(28, 152, 238, 0.68)');
    g.addColorStop(1, 'rgba(12, 82, 168, 0.85)');
    ctx.fillStyle = g;
    ctx.fillRect(leftX, levelY, w, bottomY - levelY);

    // Animated twin cryo-pulse waveforms
    const steps = 14;
    for (let waveIdx = 0; waveIdx < 2; waveIdx++) {
      ctx.beginPath();
      const baseY = cy - h * 0.08 + waveIdx * 10;
      for (let i = 0; i <= steps; i++) {
        const fx = i / steps;
        const px = leftX + fx * w;
        const amp = waveIdx === 0 ? 4.2 : 2.8;
        const dy = Math.sin(this.time * (5.2 - waveIdx) + fx * Math.PI * 3.5 + waveIdx * 1.4) * amp;
        if (i === 0) ctx.moveTo(px, baseY + dy);
        else ctx.lineTo(px, baseY + dy);
      }
      ctx.strokeStyle = waveIdx === 0 ? 'rgba(170, 245, 255, 0.95)' : 'rgba(92, 218, 255, 0.65)';
      ctx.lineWidth = waveIdx === 0 ? 2.4 : 1.6;
      ctx.stroke();
    }

    // Glowing cryo-pulse core rings
    const pulseR = 6 + ((this.time * 14) % 10);
    const pulseAlpha = Math.max(0, 1 - (pulseR - 6) / 10);
    ctx.strokeStyle = `rgba(180, 250, 255, ${(pulseAlpha * 0.8).toFixed(2)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy - h * 0.08, pulseR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#c8f8ff';
    ctx.beginPath();
    ctx.arc(cx, cy - h * 0.08, 4.2, 0, Math.PI * 2);
    ctx.fill();

    this.drawPillLabel(ctx, '冷却パルス', cx, cy + h * 0.30, '#9beeff', 'rgba(84, 216, 255, 0.72)');
  }

  private drawOverheatedChip(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    w: number,
    h: number,
  ): void {
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 6.2);
    const chipY = cy - h * 0.08;
    const chipW = Math.min(w * 0.52, 46);
    const chipH = Math.min(h * 0.44, 34);

    // Thermal danger radial glow
    const glow = ctx.createRadialGradient(cx, chipY, 4, cx, chipY, Math.max(w, h) * 0.55);
    glow.addColorStop(0, `rgba(255, 96, 36, ${(0.55 + pulse * 0.22).toFixed(2)})`);
    glow.addColorStop(0.6, 'rgba(220, 38, 18, 0.28)');
    glow.addColorStop(1, 'rgba(180, 16, 8, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - w / 2, cy - h / 2, w, h);

    // Metallic gold IC pins sticking out from left/right/top/bottom of chip
    ctx.strokeStyle = '#ffbe55';
    ctx.lineWidth = 2;
    const pinCount = 4;
    for (let i = 0; i < pinCount; i++) {
      const frac = (i + 0.5) / pinCount;
      const py = chipY - chipH / 2 + frac * chipH;
      ctx.beginPath();
      ctx.moveTo(cx - chipW / 2 - 5, py);
      ctx.lineTo(cx - chipW / 2, py);
      ctx.moveTo(cx + chipW / 2, py);
      ctx.lineTo(cx + chipW / 2 + 5, py);
      ctx.stroke();

      const px = cx - chipW / 2 + frac * chipW;
      ctx.beginPath();
      ctx.moveTo(px, chipY - chipH / 2 - 4);
      ctx.lineTo(px, chipY - chipH / 2);
      ctx.moveTo(px, chipY + chipH / 2);
      ctx.lineTo(px, chipY + chipH / 2 + 4);
      ctx.stroke();
    }

    // Red-hot silicon chip body
    const cg = ctx.createLinearGradient(cx, chipY - chipH / 2, cx, chipY + chipH / 2);
    cg.addColorStop(0, '#ff8838');
    cg.addColorStop(0.45, '#e82d1a');
    cg.addColorStop(1, '#7a0d0a');
    ctx.fillStyle = cg;
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 1.8;
    this.roundRect(ctx, cx - chipW / 2, chipY - chipH / 2, chipW, chipH, 4);
    ctx.fill();
    ctx.stroke();

    // Glowing incandescent core die
    ctx.fillStyle = `rgba(255, 232, 128, ${(0.68 + pulse * 0.3).toFixed(2)})`;
    this.roundRect(ctx, cx - chipW * 0.25, chipY - chipH * 0.25, chipW * 0.5, chipH * 0.5, 2);
    ctx.fill();

    // Rising heat wave ripples
    ctx.strokeStyle = 'rgba(255, 198, 102, 0.55)';
    ctx.lineWidth = 1.4;
    for (let b = -1; b <= 1; b++) {
      const wx = cx + b * (chipW * 0.28);
      const phase = (this.time * 1.4 + (b + 1) * 0.33) % 1;
      const wy = chipY - chipH * 0.4 - phase * 12;
      ctx.globalAlpha = 1 - phase;
      ctx.beginPath();
      ctx.arc(wx, wy, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe082';
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    this.drawPillLabel(ctx, '赤熱チップ', cx, cy + h * 0.30, '#ffb48a', 'rgba(255, 96, 52, 0.78)');
  }

  private drawSolidSprite(
    ctx: CanvasRenderingContext2D,
    sub: Substance,
    x: number,
    y: number,
    size: number,
  ): void {
    if (sub === 'gem') {
      // Bright emerald holographic glow behind green data file
      const halo = ctx.createRadialGradient(x, y, 2, x, y, size * 0.68);
      halo.addColorStop(0, 'rgba(84, 255, 186, 0.62)');
      halo.addColorStop(1, 'rgba(84, 255, 186, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, size * 0.68, 0, Math.PI * 2);
      ctx.fill();

      if (this.dataFileImg && this.dataFileImg.complete) {
        ctx.drawImage(this.dataFileImg, x - size / 2, y - size / 2, size, size);
      } else {
        ctx.fillStyle = '#38f09c';
        ctx.fillRect(x - size * 0.34, y - size * 0.42, size * 0.68, size * 0.84);
      }
    } else if (sub === 'bomb') {
      // Menacing crimson red bug pulse
      const pulse = 1 + Math.sin(this.time * 7.5) * 0.045;
      const s = size * pulse;
      const halo = ctx.createRadialGradient(x, y, 2, x, y, s * 0.62);
      halo.addColorStop(0, 'rgba(255, 52, 68, 0.42)');
      halo.addColorStop(1, 'rgba(255, 52, 68, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, s * 0.62, 0, Math.PI * 2);
      ctx.fill();

      if (this.bugImg && this.bugImg.complete) {
        ctx.drawImage(this.bugImg, x - s / 2, y - s / 2, s, s);
      } else {
        ctx.fillStyle = '#e62e3d';
        ctx.beginPath();
        ctx.arc(x, y, s * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Red error warning blip
      const sparkR = 2.6 + Math.sin(this.time * 22) * 1.2;
      ctx.fillStyle = '#ff5263';
      ctx.beginPath();
      ctx.arc(x + s * 0.28, y - s * 0.34, sparkR, 0, Math.PI * 2);
      ctx.fill();
    } else if (sub === 'key') {
      // Golden-cyan access key
      const halo = ctx.createRadialGradient(x, y, 2, x, y, size * 0.65);
      halo.addColorStop(0, 'rgba(255, 224, 118, 0.55)');
      halo.addColorStop(1, 'rgba(255, 224, 118, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, size * 0.65, 0, Math.PI * 2);
      ctx.fill();

      if (this.keyImg && this.keyImg.complete) {
        ctx.drawImage(this.keyImg, x - size / 2, y - size / 2, size, size);
      } else {
        ctx.fillStyle = '#ffd966';
        ctx.beginPath();
        ctx.arc(x, y, size * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawTravelingItems(
    ctx: CanvasRenderingContext2D,
    chamberMap: Map<string, ChamberDef>,
  ): void {
    for (const tr of this.traveling) {
      if (tr.delay > 0) continue;
      const from = chamberMap.get(tr.fromId);
      const to = chamberMap.get(tr.toId);
      if (!from || !to) continue;
      const tClamped = Math.max(0, Math.min(tr.maxT, tr.t));
      const ease = tr.maxT < 0.99 ? tClamped : tClamped * tClamped * (3 - 2 * tClamped);
      const x = this.bx(from.x + (to.x - from.x) * ease);
      const y = this.by(from.y + (to.y - from.y) * ease);

      if (tr.substance === 'water' || tr.substance === 'lava') {
        ctx.save();
        ctx.fillStyle = tr.substance === 'water' ? '#5ae2ff' : '#ff5a24';
        ctx.shadowColor = tr.substance === 'water' ? '#4cc8ff' : '#ff3c11';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        this.drawSolidSprite(ctx, tr.substance, x, y, 42);
      }
    }
  }

  private drawChamberFront(
    ctx: CanvasRenderingContext2D,
    ch: ChamberDef,
    state: PuzzleState,
  ): void {
    const cx = this.bx(ch.x);
    const cy = this.by(ch.y);
    const w = this.bw(ch.w);
    const h = this.bh(ch.h);

    ctx.save();
    this.traceChamberPath(ctx, ch);
    ctx.strokeStyle =
      ch.role === 'chest'
        ? '#7ef7c6'
        : ch.role === 'drain'
          ? '#e86858'
          : ch.role === 'keyhole'
            ? state.keyUnlocked
              ? '#7be8bd'
              : '#ffd977'
            : '#c7a454';
    ctx.lineWidth = ch.role === 'chest' || ch.role === 'keyhole' ? 2.6 : 2.1;
    ctx.stroke();

    // Subtle glass-panel sheen
    ctx.clip();
    const sheen = ctx.createLinearGradient(cx - w / 2, cy - h / 2, cx + w * 0.2, cy + h * 0.2);
    sheen.addColorStop(0, 'rgba(180, 255, 230, 0.12)');
    sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.02)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(cx - w / 2, cy - h / 2, w, h * 0.5);
    ctx.restore();
  }

  /**
   * Draws hard-mode periodic horizontal moving obstacle blocks with:
   * - Horizontal rail + end bumpers
   * - Visual passable gap highlight across the chute (emerald when clear, red warning when blocked)
   * - Hazard-striped moving block with bold directional arrow showing current travel direction
   */
  private drawMovingBlockers(
    ctx: CanvasRenderingContext2D,
    puzzle: PuzzleDef,
    chamberMap: Map<string, ChamberDef>,
    puzzleTime: number,
  ): void {
    const blockers: MovingBlockerDef[] = puzzle.blockers ?? [];
    const chuteMap = new Map(puzzle.chutes.map((c) => [c.id, c]));

    for (const blk of blockers) {
      const ct = chuteMap.get(blk.chuteId);
      if (!ct) continue;
      const from = chamberMap.get(ct.from);
      const to = chamberMap.get(ct.to);
      if (!from || !to) continue;

      const snap = evaluateBlocker(blk, from, to, puzzleTime);
      const railL = this.bx(snap.railMinX);
      const railR = this.bx(snap.railMaxX);
      const railY = this.by(snap.crossY);
      const crossX = this.bx(snap.crossX);
      const blockCx = this.bx(snap.blockX);
      const blockW = Math.max(26, this.bw(blk.blockHalfWidth * 2));
      const blockH = Math.max(18, Math.min(26, this.bh(blk.blockHeight)));
      const chuteW = Math.max(24, this.board.w * (ct.width ?? 0.088));

      ctx.save();

      // 1. Horizontal metallic patrol rail
      const railH = 9;
      ctx.fillStyle = 'rgba(10, 18, 22, 0.92)';
      ctx.strokeStyle = 'rgba(218, 174, 88, 0.72)';
      ctx.lineWidth = 1.4;
      this.roundRect(ctx, railL - 5, railY - railH / 2, railR - railL + 10, railH, 4.5);
      ctx.fill();
      ctx.stroke();

      // Inner dark guide groove
      ctx.fillStyle = '#04090c';
      ctx.fillRect(railL, railY - 2, railR - railL, 4);

      // Subtle animated direction chevrons along the rail showing block's travel direction
      ctx.save();
      ctx.strokeStyle = snap.isBlocking
        ? 'rgba(255, 118, 102, 0.55)'
        : 'rgba(110, 245, 198, 0.52)';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const step = 18;
      const scroll = ((this.time * 28 * snap.dir) % step + step) % step;
      for (let gx = railL + 8 + scroll; gx < railR - 8; gx += step) {
        if (Math.abs(gx - blockCx) < blockW * 0.55) continue;
        ctx.beginPath();
        ctx.moveTo(gx - snap.dir * 3, railY - 2.6);
        ctx.lineTo(gx + snap.dir * 2.5, railY);
        ctx.lineTo(gx - snap.dir * 3, railY + 2.6);
        ctx.stroke();
      }
      ctx.restore();

      // Rail end-stop bumpers
      for (const endX of [railL - 5, railR + 5]) {
        ctx.fillStyle = '#2a3842';
        ctx.strokeStyle = '#e0b65c';
        ctx.lineWidth = 1.4;
        this.roundRect(ctx, endX - 4, railY - 8, 8, 16, 2.5);
        ctx.fill();
        ctx.stroke();
      }

      // 2. Passable gap / crossing zone indicator on the chute
      const zoneW = chuteW + 10;
      const zoneH = blockH + 8;
      if (!snap.isBlocking) {
        // Clear passable gap: bright emerald-cyan safe window glow & brackets
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 8);
        ctx.save();
        ctx.fillStyle = `rgba(48, 245, 176, ${(0.18 + pulse * 0.14).toFixed(2)})`;
        this.roundRect(ctx, crossX - zoneW / 2, railY - zoneH / 2, zoneW, zoneH, 5);
        ctx.fill();

        ctx.strokeStyle = '#6bffca';
        ctx.shadowColor = '#28f0a4';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 2.2;
        const bxL = crossX - zoneW / 2;
        const bxR = crossX + zoneW / 2;
        const byT = railY - zoneH / 2;
        const byB = railY + zoneH / 2;
        const br = 6;
        ctx.beginPath();
        // Left bracket [
        ctx.moveTo(bxL + br, byT);
        ctx.lineTo(bxL, byT);
        ctx.lineTo(bxL, byB);
        ctx.lineTo(bxL + br, byB);
        // Right bracket ]
        ctx.moveTo(bxR - br, byT);
        ctx.lineTo(bxR, byT);
        ctx.lineTo(bxR, byB);
        ctx.lineTo(bxR - br, byB);
        ctx.stroke();
        ctx.restore();
      } else {
        // Blocked warning tint over crossing zone
        ctx.save();
        ctx.fillStyle = 'rgba(255, 58, 72, 0.24)';
        this.roundRect(ctx, crossX - zoneW / 2, railY - zoneH / 2, zoneW, zoneH, 5);
        ctx.fill();
        ctx.restore();
      }

      // 3. The Moving Obstacle Block itself
      const bx0 = blockCx - blockW / 2;
      const by0 = railY - blockH / 2;

      // Drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
      this.roundRect(ctx, bx0, by0 + 3, blockW, blockH, 5);
      ctx.fill();

      // Main armored chassis
      const bodyGrad = ctx.createLinearGradient(bx0, by0, bx0, by0 + blockH);
      if (snap.isBlocking) {
        bodyGrad.addColorStop(0, '#5a1622');
        bodyGrad.addColorStop(0.5, '#330c14');
        bodyGrad.addColorStop(1, '#1c060a');
      } else {
        bodyGrad.addColorStop(0, '#442028');
        bodyGrad.addColorStop(0.5, '#271217');
        bodyGrad.addColorStop(1, '#16090c');
      }
      ctx.fillStyle = bodyGrad;
      this.roundRect(ctx, bx0, by0, blockW, blockH, 5);
      ctx.fill();

      // Hazard diagonal yellow/amber stripes along top & bottom edges (clipped to body)
      ctx.save();
      this.roundRect(ctx, bx0 + 1, by0 + 1, blockW - 2, blockH - 2, 4);
      ctx.clip();
      ctx.fillStyle = '#ffbe30';
      const stripeW = 5;
      for (let sx = bx0 - blockH; sx < bx0 + blockW + blockH; sx += stripeW * 2) {
        // Top stripe band
        ctx.beginPath();
        ctx.moveTo(sx, by0);
        ctx.lineTo(sx + stripeW, by0);
        ctx.lineTo(sx + stripeW - 4, by0 + 4.5);
        ctx.lineTo(sx - 4, by0 + 4.5);
        ctx.closePath();
        ctx.fill();
        // Bottom stripe band
        ctx.beginPath();
        ctx.moveTo(sx, by0 + blockH - 4.5);
        ctx.lineTo(sx + stripeW, by0 + blockH - 4.5);
        ctx.lineTo(sx + stripeW - 4, by0 + blockH);
        ctx.lineTo(sx - 4, by0 + blockH);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Outer glowing rim
      ctx.save();
      ctx.strokeStyle = snap.isBlocking ? '#ff4a5c' : '#ffaa3b';
      ctx.shadowColor = snap.isBlocking ? '#ff2b42' : '#ff8c24';
      ctx.shadowBlur = snap.isBlocking ? 12 : 6;
      ctx.lineWidth = 2;
      this.roundRect(ctx, bx0, by0, blockW, blockH, 5);
      ctx.stroke();
      ctx.restore();

      // Bold directional arrow inside the block pointing in current travel direction
      ctx.save();
      const arrowLen = Math.min(8.5, blockW * 0.24);
      const arrowH = Math.min(5.2, blockH * 0.24);
      const d = snap.dir;
      ctx.fillStyle = '#fff5dc';
      ctx.strokeStyle = '#1a060a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(blockCx + d * arrowLen, railY);
      ctx.lineTo(blockCx - d * (arrowLen * 0.1), railY - arrowH);
      ctx.lineTo(blockCx - d * (arrowLen * 0.1), railY - arrowH * 0.42);
      ctx.lineTo(blockCx - d * arrowLen, railY - arrowH * 0.42);
      ctx.lineTo(blockCx - d * arrowLen, railY + arrowH * 0.42);
      ctx.lineTo(blockCx - d * (arrowLen * 0.1), railY + arrowH * 0.42);
      ctx.lineTo(blockCx - d * (arrowLen * 0.1), railY + arrowH);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    }
  }

  /**
   * Computes oriented single-sliding (片開き) mechanical shutter geometries perpendicular
   * to each corridor (including diagonal corridors), assigns vivid color + letter
   * styles to actually linked shutter groups (>= 2 pins sharing a linkGroup),
   * and assigns 1..N keyboard/display numbers in natural top-to-bottom, left-to-right order.
   */
  private computePinGeometries(
    puzzle: PuzzleDef,
    chamberMap: Map<string, ChamberDef>,
  ): void {
    const geoms: PinGeometry[] = [];
    const chuteMap = new Map(puzzle.chutes.map((c) => [c.id, c]));

    // Identify actually linked groups (>= 2 pins) in deterministic pin order
    const groupCounts = new Map<string, number>();
    for (const pin of puzzle.pins) {
      if (!pin.linkGroup) continue;
      groupCounts.set(pin.linkGroup, (groupCounts.get(pin.linkGroup) ?? 0) + 1);
    }
    const groupStyleMap = new Map<string, LinkGroupStyle>();
    let nextGroupIdx = 0;
    for (const pin of puzzle.pins) {
      if (!pin.linkGroup) continue;
      if ((groupCounts.get(pin.linkGroup) ?? 0) >= 2 && !groupStyleMap.has(pin.linkGroup)) {
        groupStyleMap.set(pin.linkGroup, getLinkGroupStyle(nextGroupIdx));
        nextGroupIdx++;
      }
    }

    for (const pin of puzzle.pins) {
      const primaryChute = chuteMap.get(pin.chuteIds[0]);
      if (!primaryChute) continue;
      const from = chamberMap.get(primaryChute.from);
      const to = chamberMap.get(primaryChute.to);
      if (!from || !to) continue;

      const xA = this.bx(from.x);
      const yA = this.by(from.y);
      const xB = this.bx(to.x);
      const yB = this.by(to.y);

      const tPos = pin.tPos ?? 0.48;
      const cx = xA + (xB - xA) * tPos;
      const cy = yA + (yB - yA) * tPos;

      const cdx = xB - xA;
      const cdy = yB - yA;
      const clen = Math.hypot(cdx, cdy) || 1;

      // Axis perpendicular to the corridor (always oriented left-to-right across the chute)
      let ax = cdy / clen;
      let ay = -cdx / clen;
      if (ax < 0 || (Math.abs(ax) < 1e-4 && ay < 0)) {
        ax = -ax;
        ay = -ay;
      }
      const angle = Math.atan2(ay, ax);

      // Single-sliding direction determined by pin.side (preserved under horizontal mirror)
      const slideDir: -1 | 1 = pin.side === 'left' ? -1 : 1;

      // Span full corridor width + thicker retraction pocket pod on slideDir side & sleek stop pod on opposite side
      const chuteW = Math.max(24, this.board.w * (primaryChute.width ?? 0.088));
      const innerW = chuteW + 6;
      const storagePodW = Math.max(12, Math.min(16, Math.round(chuteW * 0.42)));
      const stopPodW = Math.max(8, Math.min(10, Math.round(chuteW * 0.27)));
      const leftPodW = slideDir === -1 ? storagePodW : stopPodW;
      const rightPodW = slideDir === 1 ? storagePodW : stopPodW;
      const totalW = innerW + leftPodW + rightPodW;
      const plateH = Math.max(17, Math.min(22, Math.round(chuteW * 0.6)));
      const frameH = plateH + 8;

      const linkStyle = pin.linkGroup ? groupStyleMap.get(pin.linkGroup) : undefined;

      geoms.push({
        pinId: pin.id,
        keyNumber: 0,
        cx,
        cy,
        angle,
        slideDir,
        innerW,
        leftPodW,
        rightPodW,
        totalW,
        plateH,
        frameH,
        linkGroup: linkStyle ? pin.linkGroup : undefined,
        linkStyle,
      });
    }

    // Assign stable 1..N key numbers in natural visual reading order (top-to-bottom, left-to-right)
    const rowBand = Math.max(24, this.board.h * 0.06);
    const ordered = [...geoms].sort(
      (a, b) =>
        Math.round(a.cy / rowBand) - Math.round(b.cy / rowBand) ||
        a.cx - b.cx ||
        a.pinId.localeCompare(b.pinId),
    );
    ordered.forEach((g, idx) => {
      g.keyNumber = idx + 1;
    });

    this.pinGeoms = geoms;
  }

  private isPinInTargetGroup(g: PinGeometry, targetPinId: string | null): boolean {
    if (!targetPinId) return false;
    if (g.pinId === targetPinId) return true;
    if (!g.linkGroup) return false;
    const target = this.pinGeoms.find((p) => p.pinId === targetPinId);
    return Boolean(target && target.linkGroup === g.linkGroup);
  }

  private drawLinkedPinConnectors(
    ctx: CanvasRenderingContext2D,
    state: PuzzleState,
  ): void {
    const groups = new Map<string, PinGeometry[]>();
    for (const g of this.pinGeoms) {
      if (!g.linkGroup || !g.linkStyle) continue;
      const list = groups.get(g.linkGroup) ?? [];
      list.push(g);
      groups.set(g.linkGroup, list);
    }

    for (const [, list] of groups) {
      if (list.length < 2) continue;
      const style = list[0].linkStyle!;
      const allOpen = list.every((g) => state.pulledPins.has(g.pinId));
      const groupHint = list.some(
        (g) => this.isPinInTargetGroup(g, this.hintPinId) && !state.pulledPins.has(g.pinId),
      );
      const groupHover = list.some(
        (g) => this.isPinInTargetGroup(g, this.hoveredPinId) && !state.pulledPins.has(g.pinId),
      );
      const groupFlash = Math.max(
        ...list.map((g) => Math.max(0, Math.min(1, (this.pinFlashTimer[g.pinId] ?? 0) / 0.65))),
      );
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 7.5);
      const emphasized = groupHint || groupHover || groupFlash > 0.05;
      const dashSpeed = emphasized ? 36 : allOpen ? 10 : 22;

      for (let i = 0; i < list.length - 1; i++) {
        const a = list[i];
        const b = list[i + 1];

        ctx.save();
        ctx.lineCap = 'round';
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -this.time * dashSpeed;

        // 1. Outer colored glow pass
        ctx.strokeStyle = style.color;
        ctx.globalAlpha = emphasized
          ? 0.55 + (groupHint ? pulse * 0.25 : 0.15)
          : allOpen
            ? 0.34
            : 0.48;
        ctx.lineWidth = emphasized ? 8.5 : allOpen ? 5.5 : 7;
        ctx.shadowColor = style.color;
        ctx.shadowBlur = emphasized ? 18 : allOpen ? 8 : 13;
        ctx.beginPath();
        ctx.moveTo(a.cx, a.cy);
        ctx.lineTo(b.cx, b.cy);
        ctx.stroke();

        // 2. Crisp bright dashed core in group color
        ctx.strokeStyle = emphasized ? style.rim : style.glow;
        ctx.globalAlpha = emphasized ? 1.0 : allOpen ? 0.72 : 0.96;
        ctx.lineWidth = emphasized ? 3.4 : allOpen ? 2.4 : 2.9;
        ctx.shadowColor = style.color;
        ctx.shadowBlur = emphasized ? 12 : 6;
        ctx.beginPath();
        ctx.moveTo(a.cx, a.cy);
        ctx.lineTo(b.cx, b.cy);
        ctx.stroke();

        ctx.restore();
      }
    }
  }

  private drawPin(
    ctx: CanvasRenderingContext2D,
    g: PinGeometry,
    state: PuzzleState,
  ): void {
    const isOpenState = state.pulledPins.has(g.pinId);
    const rawProgress = this.pinPullProgress[g.pinId] ?? (isOpenState ? 1 : 0);
    const progress = Math.max(0, Math.min(1, rawProgress));
    // Smooth snappy single-side retraction into the arrow-indicated housing pod
    const ease = 1 - Math.pow(1 - progress, 3);

    const isHint = this.isPinInTargetGroup(g, this.hintPinId) && !isOpenState;
    const isHover = this.isPinInTargetGroup(g, this.hoveredPinId) && !isOpenState;
    const flashAmt = Math.max(0, Math.min(1, (this.pinFlashTimer[g.pinId] ?? 0) / 0.65));
    const linkStyle = g.linkStyle;
    const isLinked = Boolean(linkStyle);
    const lampOpen = isOpenState || progress >= 0.35;

    const halfInner = g.innerW * 0.5;
    const minX = -halfInner - g.leftPodW;
    const maxX = halfInner + g.rightPodW;
    const halfPlateH = g.plateH * 0.5;
    const halfFrameH = g.frameH * 0.5;
    const railH = 3.6;

    ctx.save();
    ctx.translate(g.cx, g.cy);
    ctx.rotate(g.angle);

    // 1. Group-wide Hint / Tap Flash / Hover / Linked ambient aura
    if (isHint || flashAmt > 0.05) {
      const pulse = isHint ? 0.5 + 0.5 * Math.sin(this.time * 7.5) : flashAmt;
      const auraColor = linkStyle ? linkStyle.color : '#4effbe';
      const auraStroke = linkStyle ? linkStyle.rim : '#b5ffe5';
      ctx.save();
      ctx.shadowColor = auraColor;
      ctx.shadowBlur = 16 + pulse * 14;
      ctx.globalAlpha = 0.28 + pulse * 0.34;
      ctx.fillStyle = auraColor;
      this.roundRect(ctx, minX - 4, -halfFrameH - 4, g.totalW + 8, g.frameH + 8, 7);
      ctx.fill();

      ctx.globalAlpha = 0.78 + pulse * 0.22;
      ctx.strokeStyle = auraStroke;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
    } else if (isHover) {
      ctx.save();
      ctx.shadowColor = linkStyle ? linkStyle.color : '#d2e4f5';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = linkStyle ? linkStyle.glow : 'rgba(220, 236, 250, 0.85)';
      ctx.lineWidth = 2.2;
      this.roundRect(ctx, minX - 2.5, -halfFrameH - 2.5, g.totalW + 5, g.frameH + 5, 6);
      ctx.stroke();
      ctx.restore();
    } else if (linkStyle) {
      // Subtle always-on colored halo so linked shutters stand out clearly even on mobile
      ctx.save();
      ctx.shadowColor = linkStyle.color;
      ctx.shadowBlur = isOpenState ? 6 : 10;
      ctx.strokeStyle = linkStyle.color;
      ctx.globalAlpha = isOpenState ? 0.45 : 0.65;
      ctx.lineWidth = 1.8;
      this.roundRect(ctx, minX - 1.5, -halfFrameH - 1.5, g.totalW + 3, g.frameH + 3, 5);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Grounded drop shadow (under side housings always, and under closed door plate)
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    this.roundRect(ctx, minX, -halfFrameH + 2.5, g.leftPodW, g.frameH, 3.5);
    ctx.fill();
    this.roundRect(ctx, halfInner, -halfFrameH + 2.5, g.rightPodW, g.frameH, 3.5);
    ctx.fill();
    if (ease < 0.98) {
      ctx.globalAlpha = 1 - ease;
      ctx.fillRect(-halfInner, -halfPlateH + 2.5, g.innerW, g.plateH);
    }
    ctx.restore();

    // 3. Single-sliding (片開き) armor door plate with ONE bold directional arrow
    if (ease < 0.995) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-halfInner, -halfPlateH, g.innerW, g.plateH);
      ctx.clip();

      const slideOffset = g.slideDir * ease * (g.innerW + 2);
      const doorX = -halfInner + slideOffset;

      // Brushed metallic steel/silver door plate
      const grad = ctx.createLinearGradient(0, -halfPlateH, 0, halfPlateH);
      grad.addColorStop(0, '#f3f8fc');
      grad.addColorStop(0.28, '#cbd7e3');
      grad.addColorStop(0.7, '#93a4b4');
      grad.addColorStop(1, '#687887');
      ctx.fillStyle = grad;
      ctx.fillRect(doorX, -halfPlateH, g.innerW, g.plateH);

      // Top specular edge & bottom dark bevel
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.fillRect(doorX, -halfPlateH, g.innerW, 1.6);
      ctx.fillStyle = 'rgba(16, 24, 32, 0.6)';
      ctx.fillRect(doorX, halfPlateH - 1.8, g.innerW, 1.8);

      // Vertical mechanical grip ribs near trailing edge
      const trailX = g.slideDir === 1 ? doorX + 4 : doorX + g.innerW - 4;
      ctx.strokeStyle = 'rgba(26, 38, 50, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(trailX, -halfPlateH + 3);
      ctx.lineTo(trailX, halfPlateH - 3);
      ctx.stroke();

      // ONE bold directional arrow pointing toward the retraction frame side
      const arrowCx = doorX + g.innerW * 0.5;
      const dir = g.slideDir;
      const halfLen = Math.min(12.5, g.innerW * 0.3);
      const headLen = halfLen * 0.96;
      const headHalfH = Math.min(6.4, g.plateH * 0.36);
      const shaftHalfH = Math.min(2.7, g.plateH * 0.16);
      const neckX = arrowCx + dir * (halfLen - headLen);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(arrowCx + dir * halfLen, 0); // arrow tip
      ctx.lineTo(neckX, -headHalfH);
      ctx.lineTo(neckX, -shaftHalfH);
      ctx.lineTo(arrowCx - dir * halfLen, -shaftHalfH);
      ctx.lineTo(arrowCx - dir * halfLen, shaftHalfH);
      ctx.lineTo(neckX, shaftHalfH);
      ctx.lineTo(neckX, headHalfH);
      ctx.closePath();

      ctx.fillStyle = '#111b24';
      ctx.fill();
      ctx.lineWidth = 1.15;
      ctx.strokeStyle = 'rgba(248, 252, 255, 0.9)';
      ctx.stroke();
      ctx.restore();

      // Luminous wash across door when hinted or tapped
      if (isHint || flashAmt > 0.05) {
        const pulse = isHint ? 0.5 + 0.5 * Math.sin(this.time * 7.5) : flashAmt;
        ctx.fillStyle = linkStyle ? linkStyle.glow : '#88ffd6';
        ctx.globalAlpha = 0.22 + pulse * 0.26;
        ctx.fillRect(doorX, -halfPlateH, g.innerW, g.plateH);
      }

      ctx.restore();
    }

    // 4. Outer Frame (ALWAYS remains visible after opening! Colored for linked, Silver for solo)
    const frameStroke = linkStyle
      ? isHint || flashAmt > 0.05
        ? linkStyle.rim
        : linkStyle.color
      : isHint
        ? '#9cffd8'
        : isHover
          ? '#eef6ff'
          : '#c8d6e3';

    // 4a. Top and bottom track rails
    const drawRail = (ry: number): void => {
      if (linkStyle) {
        const rGrad = ctx.createLinearGradient(0, ry, 0, ry + railH);
        rGrad.addColorStop(0, linkStyle.color);
        rGrad.addColorStop(0.55, linkStyle.frameTint);
        rGrad.addColorStop(1, '#14181e');
        ctx.fillStyle = rGrad;
      } else {
        // Metallic silver rail for solo shutter
        const rGrad = ctx.createLinearGradient(0, ry, 0, ry + railH);
        rGrad.addColorStop(0, '#dde7f0');
        rGrad.addColorStop(0.5, '#9aaab9');
        rGrad.addColorStop(1, '#586776');
        ctx.fillStyle = rGrad;
      }
      ctx.fillRect(-halfInner - 1, ry, g.innerW + 2, railH);
      ctx.strokeStyle = linkStyle ? linkStyle.color : '#3c4956';
      ctx.lineWidth = linkStyle ? 1.1 : 0.85;
      ctx.strokeRect(-halfInner - 1, ry, g.innerW + 2, railH);

      if (linkStyle) {
        ctx.fillStyle = linkStyle.glow;
        ctx.globalAlpha = isOpenState ? 0.72 : 0.92;
        ctx.fillRect(-halfInner + 1, ry + 0.8, g.innerW - 2, 1.3);
        ctx.globalAlpha = 1;
      }
    };
    drawRail(-halfFrameH);
    drawRail(halfFrameH - railH);

    // 4b. Left & right frame housings (wider storage pod on slideDir side, sleek stop pod on opposite side)
    const drawHousingPod = (px: number, podW: number, isLeft: boolean): void => {
      const isStorageSide = (isLeft && g.slideDir === -1) || (!isLeft && g.slideDir === 1);
      const pGrad = ctx.createLinearGradient(px, -halfFrameH, px + podW, halfFrameH);
      if (linkStyle) {
        pGrad.addColorStop(0, linkStyle.frameTint);
        pGrad.addColorStop(0.5, '#262b33');
        pGrad.addColorStop(1, '#15191f');
      } else {
        // Metallic silver housing for solo shutter
        pGrad.addColorStop(0, '#dce5ef');
        pGrad.addColorStop(0.45, '#9aaab9');
        pGrad.addColorStop(1, '#5d6d7c');
      }

      ctx.fillStyle = pGrad;
      ctx.strokeStyle = frameStroke;
      ctx.lineWidth = isLinked ? 2.2 : isHint ? 1.9 : 1.5;
      this.roundRect(ctx, px, -halfFrameH, podW, g.frameH, 3.2);
      ctx.fill();
      ctx.stroke();

      // Inner edge detail: deep recessed storage slot on retraction side, solid stop bumper on opposite side
      const innerEdgeX = isLeft ? px + podW - 2.6 : px;
      if (isStorageSide) {
        ctx.fillStyle = '#090e13';
        ctx.fillRect(innerEdgeX, -halfPlateH + 0.5, 2.6, g.plateH - 1);
      } else {
        ctx.fillStyle = linkStyle ? linkStyle.color : '#eef5fc';
        ctx.globalAlpha = 0.75;
        ctx.fillRect(isLeft ? px + podW - 2 : px + 0.5, -halfPlateH + 2, 1.5, g.plateH - 4);
        ctx.globalAlpha = 1;
      }

      // 5. Open/Closed Status Lamp ONLY on the storage pod, styled to NEVER clash with Red/Yellow link colors:
      //    Closed = cool muted slate-gray (off), Open = crisp emerald-cyan (powered/open)
      if (isStorageSide) {
        const lampW = Math.max(3.6, podW * 0.34);
        const lampH = Math.max(7.5, g.frameH * 0.42);
        const lx = px + (podW - lampW) * 0.5 + (isLeft ? -0.6 : 0.6);
        const ly = -lampH * 0.5;

        // Dark recessed bezel
        ctx.fillStyle = '#0a0f14';
        this.roundRect(ctx, lx - 1, ly - 1, lampW + 2, lampH + 2, 1.8);
        ctx.fill();

        ctx.save();
        if (lampOpen) {
          ctx.fillStyle = '#2ef2b8';
          ctx.shadowColor = '#1ce6a8';
          ctx.shadowBlur = 8;
        } else {
          ctx.fillStyle = '#475968';
          ctx.shadowBlur = 0;
        }
        this.roundRect(ctx, lx, ly, lampW, lampH, 1.3);
        ctx.fill();

        // Subtle inner core
        ctx.shadowBlur = 0;
        ctx.fillStyle = lampOpen ? '#dcfff4' : '#7b92a3';
        ctx.fillRect(lx + lampW * 0.28, ly + lampH * 0.22, lampW * 0.44, lampH * 0.56);
        ctx.restore();
      } else {
        // Tiny metallic rivets on the stop pod
        const rivetX = px + podW * 0.5;
        ctx.fillStyle = linkStyle ? linkStyle.rim : '#eef6ff';
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.arc(rivetX, -halfFrameH + 4, 1.15, 0, Math.PI * 2);
        ctx.arc(rivetX, halfFrameH - 4, 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    };

    drawHousingPod(minX, g.leftPodW, true);
    drawHousingPod(halfInner, g.rightPodW, false);

    // 6. Upright Linked Group Letter Badge (A, B, ...) — visible BOTH before AND after opening!
    if (linkStyle) {
      const badgeLocalX = 0;
      const badgeLocalY = -halfFrameH - 4.5;
      const badgeR = this.board.w < 330 ? 9.5 : 10.5;

      ctx.save();
      ctx.translate(badgeLocalX, badgeLocalY);
      // Keep badge letter strictly upright even on angled/diagonal shutters
      ctx.rotate(-g.angle);

      // Badge drop shadow / active glow
      ctx.shadowColor = isHint || flashAmt > 0.05 ? linkStyle.rim : 'rgba(0, 0, 0, 0.75)';
      ctx.shadowBlur = isHint || flashAmt > 0.05 ? 12 : 5;
      ctx.shadowOffsetY = isHint || flashAmt > 0.05 ? 0 : 1.5;

      ctx.fillStyle = linkStyle.color;
      ctx.strokeStyle = linkStyle.rim;
      ctx.lineWidth = isHint || flashAmt > 0.05 ? 2.4 : 1.9;
      ctx.beginPath();
      ctx.arc(0, 0, badgeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = linkStyle.badgeText;
      ctx.font = `800 ${this.board.w < 330 ? 12 : 13}px SpaceMonoVault, "Hiragino Kaku Gothic ProN", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(linkStyle.label, 0, 0.5);
      ctx.restore();
    }

    // 7. Small Upright Shutter Number Badge (1..9, 0) for keyboard shortcut & clear reference
    // Placed on the opposite edge (+halfFrameH + 5) from the linked A/B badge (-halfFrameH - 4.5) so they NEVER overlap!
    if (g.keyNumber > 0) {
      const numLabel = g.keyNumber === 10 ? '0' : String(g.keyNumber);
      const keySize = this.board.w < 330 ? 15 : 16;
      const keyHalf = keySize * 0.5;
      const numLocalX = 0;
      const numLocalY = halfFrameH + 5.5;

      ctx.save();
      ctx.translate(numLocalX, numLocalY);
      ctx.rotate(-g.angle);
      if (isOpenState) {
        ctx.globalAlpha = 0.45;
      }

      ctx.shadowColor = isHint ? '#4effbe' : 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = isHint ? 8 : 3.5;
      ctx.shadowOffsetY = isHint ? 0 : 1;

      ctx.fillStyle = isOpenState ? '#0e241d' : '#081e17';
      ctx.strokeStyle = isHint ? '#8effd8' : isOpenState ? '#5b7a6f' : '#f3d78a';
      ctx.lineWidth = isHint ? 1.8 : 1.4;
      this.roundRect(ctx, -keyHalf, -keyHalf, keySize, keySize, 4);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = isOpenState ? '#9ab7ad' : '#fff5d1';
      ctx.font = `700 ${this.board.w < 330 ? 10 : 11}px SpaceMonoVault, ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(numLabel, 0, 0.5);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.kind === 'glitch') {
        // Digital pixel/glitch rectangle
        ctx.fillRect(p.x - p.r * 0.7, p.y - p.r * 0.5, p.r * 1.4, p.r);
      } else if (p.kind === 'sparkle') {
        ctx.beginPath();
        const r = p.r;
        ctx.moveTo(p.x, p.y - r);
        ctx.lineTo(p.x + r * 0.35, p.y - r * 0.35);
        ctx.lineTo(p.x + r, p.y);
        ctx.lineTo(p.x + r * 0.35, p.y + r * 0.35);
        ctx.lineTo(p.x, p.y + r);
        ctx.lineTo(p.x - r * 0.35, p.y + r * 0.35);
        ctx.lineTo(p.x - r, p.y);
        ctx.lineTo(p.x - r * 0.35, p.y - r * 0.35);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
