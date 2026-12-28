import type {
  ChuteDef,
  FlowEvent,
  PuzzleDef,
  PuzzleState,
  Substance,
  TransitionResult,
} from './types';

function cloneContents(
  contents: Record<string, Substance[]>,
): Record<string, Substance[]> {
  const out: Record<string, Substance[]> = {};
  for (const k of Object.keys(contents)) {
    out[k] = [...contents[k]];
  }
  return out;
}

export function isChuteOpen(ct: ChuteDef, state: PuzzleState): boolean {
  const pinOpen = ct.pinId === null || state.pulledPins.has(ct.pinId);
  const lockOpen = !ct.lockedByKey || state.keyUnlocked;
  return pinOpen && lockOpen;
}

export function createInitialState(puzzle: PuzzleDef): PuzzleState {
  const contents: Record<string, Substance[]> = {};
  let totalGems = 0;
  for (const c of puzzle.chambers) {
    const items = puzzle.initialContents[c.id] ? [...puzzle.initialContents[c.id]] : [];
    contents[c.id] = items;
    for (const s of items) {
      if (s === 'gem') totalGems++;
    }
  }
  const base: PuzzleState = {
    pulledPins: new Set<string>(),
    contents,
    keyUnlocked: false,
    status: 'active',
    gemsCollected: 0,
    totalGems,
  };
  // Settle any initially open chutes
  return settleState(puzzle, base, []).nextState;
}

/**
 * Returns all pin IDs that are pulled together when tapping `pinId`
 * (handles linked pins).
 */
export function getLinkedPinIds(puzzle: PuzzleDef, pinId: string): string[] {
  const target = puzzle.pins.find((p) => p.id === pinId);
  if (!target) return [];
  if (!target.linkGroup) return [target.id];
  return puzzle.pins
    .filter((p) => p.linkGroup === target.linkGroup)
    .map((p) => p.id);
}

/**
 * Resolves chamber reactions (cooling, explosions, key unlock, gem collection, failure).
 * Returns true if a new key-locked gate was unlocked during this pass.
 */
function resolveChamberReactions(
  puzzle: PuzzleDef,
  state: PuzzleState,
  events: FlowEvent[],
): boolean {
  let unlockedNewGate = false;

  for (const ch of puzzle.chambers) {
    const list = state.contents[ch.id];
    if (!list || list.length === 0) continue;

    const hasWater = list.includes('water');
    const hasLava = list.includes('lava');

    // 1. Water + Lava -> cools into safe stone + steam!
    if (hasWater && hasLava) {
      const nextList = list.filter((s) => s !== 'water' && s !== 'lava');
      if (!nextList.includes('stone')) nextList.push('stone');
      state.contents[ch.id] = nextList;
      events.push({ type: 'cool_steam', chamberId: ch.id });
    }

    // Re-read after cooling
    const cur = state.contents[ch.id];
    const nowLava = cur.includes('lava');
    const nowBomb = cur.includes('bomb');
    const nowGem = cur.includes('gem');
    const nowKey = cur.includes('key');

    // 2. Drain pit behavior: items entering drain are disposed of
    if (ch.role === 'drain') {
      if (nowGem) {
        state.status = 'lost';
        state.failReason = 'gem_drain';
        state.contents[ch.id] = cur.filter((s) => s !== 'gem');
        events.push({ type: 'fail', chamberId: ch.id, failReason: 'gem_drain' });
        return unlockedNewGate;
      }
      if (nowKey) {
        state.status = 'lost';
        state.failReason = 'key_lost';
        state.contents[ch.id] = cur.filter((s) => s !== 'key');
        events.push({ type: 'fail', chamberId: ch.id, failReason: 'key_lost' });
        return unlockedNewGate;
      }
      if (nowBomb) {
        // Safely detonates/isolated in drain pit
        state.contents[ch.id] = cur.filter((s) => s !== 'bomb');
        events.push({ type: 'explode', chamberId: ch.id });
      }
      // Lava & water & stone in drain stay harmlessly contained in the drain pit
      continue;
    }

    // 3. Lava + Bomb in non-drain chamber -> explosion!
    if (nowLava && nowBomb) {
      events.push({ type: 'explode', chamberId: ch.id });
      state.contents[ch.id] = cur.filter((s) => s !== 'bomb');
      if (nowGem) {
        state.status = 'lost';
        state.failReason = 'bomb_gem';
        events.push({ type: 'fail', chamberId: ch.id, failReason: 'bomb_gem' });
        return unlockedNewGate;
      }
      if (nowKey) {
        state.status = 'lost';
        state.failReason = 'key_lost';
        events.push({ type: 'fail', chamberId: ch.id, failReason: 'key_lost' });
        return unlockedNewGate;
      }
      if (ch.role === 'chest') {
        state.status = 'lost';
        state.failReason = 'bomb_chest';
        events.push({ type: 'fail', chamberId: ch.id, failReason: 'bomb_chest' });
        return unlockedNewGate;
      }
    }

    // Re-read
    const afterBomb = state.contents[ch.id];

    // 4. Lava + Gem -> FAIL
    if (afterBomb.includes('lava') && afterBomb.includes('gem')) {
      state.status = 'lost';
      state.failReason = 'lava_gem';
      events.push({ type: 'fail', chamberId: ch.id, failReason: 'lava_gem' });
      return unlockedNewGate;
    }

    // 4b. Lava + Key -> FAIL (key melts!)
    if (afterBomb.includes('lava') && afterBomb.includes('key')) {
      state.status = 'lost';
      state.failReason = 'key_lost';
      events.push({ type: 'fail', chamberId: ch.id, failReason: 'key_lost' });
      return unlockedNewGate;
    }

    // 5. Lava in Chest -> FAIL
    if (afterBomb.includes('lava') && ch.role === 'chest') {
      state.status = 'lost';
      state.failReason = 'lava_chest';
      events.push({ type: 'fail', chamberId: ch.id, failReason: 'lava_chest' });
      return unlockedNewGate;
    }

    // 6. Bomb + Gem -> FAIL
    if (afterBomb.includes('bomb') && afterBomb.includes('gem')) {
      state.status = 'lost';
      state.failReason = 'bomb_gem';
      events.push({ type: 'explode', chamberId: ch.id });
      events.push({ type: 'fail', chamberId: ch.id, failReason: 'bomb_gem' });
      return unlockedNewGate;
    }

    // 6b. Bomb + Key -> FAIL (key destroyed!)
    if (afterBomb.includes('bomb') && afterBomb.includes('key')) {
      state.status = 'lost';
      state.failReason = 'key_lost';
      events.push({ type: 'explode', chamberId: ch.id });
      events.push({ type: 'fail', chamberId: ch.id, failReason: 'key_lost' });
      return unlockedNewGate;
    }

    // 7. Bomb in Chest -> FAIL
    if (afterBomb.includes('bomb') && ch.role === 'chest') {
      state.status = 'lost';
      state.failReason = 'bomb_chest';
      events.push({ type: 'explode', chamberId: ch.id });
      events.push({ type: 'fail', chamberId: ch.id, failReason: 'bomb_chest' });
      return unlockedNewGate;
    }

    // 8. Key reaches Keyhole -> Unlock all locked gates!
    if (ch.role === 'keyhole' && afterBomb.includes('key')) {
      state.contents[ch.id] = afterBomb.filter((s) => s !== 'key');
      if (!state.keyUnlocked) {
        state.keyUnlocked = true;
        unlockedNewGate = true;
        events.push({ type: 'key_unlock', chamberId: ch.id });
      }
    }

    // 9. Gem reaches Chest -> Collected!
    const afterKey = state.contents[ch.id];
    if (ch.role === 'chest' && afterKey.includes('gem')) {
      const gemCount = afterKey.filter((s) => s === 'gem').length;
      state.gemsCollected += gemCount;
      state.contents[ch.id] = afterKey.filter((s) => s !== 'gem');
      events.push({ type: 'gem_collect', chamberId: ch.id });
    }
  }

  if (state.status === 'active' && state.gemsCollected >= state.totalGems && state.totalGems > 0) {
    state.status = 'won';
  }
  return unlockedNewGate;
}

/**
 * Iteratively moves all movable substances down open chutes until equilibrium,
 * resolving reactions (cooling, explosions, key unlock, gem collection, failure) at every step.
 * This exact function is shared by both the BFS solver and live gameplay!
 */
function settleState(
  puzzle: PuzzleDef,
  initial: PuzzleState,
  events: FlowEvent[],
): TransitionResult {
  const state: PuzzleState = {
    pulledPins: new Set(initial.pulledPins),
    contents: cloneContents(initial.contents),
    keyUnlocked: initial.keyUnlocked,
    status: initial.status,
    failReason: initial.failReason,
    gemsCollected: initial.gemsCollected,
    totalGems: initial.totalGems,
  };

  // Pre-check reactions
  resolveChamberReactions(puzzle, state, events);
  if (state.status !== 'active') {
    return { nextState: state, events };
  }

  // Sort chambers top-to-bottom so gravity cascades naturally
  const chamberById = new Map(puzzle.chambers.map((c) => [c.id, c]));
  const orderedChambers = [...puzzle.chambers].sort((a, b) => a.y - b.y || a.x - b.x);

  const MAX_PASSES = 20;
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    let movedAny = false;

    for (const ch of orderedChambers) {
      if (state.status !== 'active') break;
      const items = state.contents[ch.id];
      if (!items || items.length === 0) continue;

      // Find all open outgoing chutes from this chamber
      const openChutes = puzzle.chutes.filter(
        (ct) => ct.from === ch.id && isChuteOpen(ct, state),
      );
      if (openChutes.length === 0) continue;

      // Movable substances: everything except 'stone' (cooled obsidian stays as safe floor/rock)
      const movable = items.filter((s) => s !== 'stone');
      if (movable.length === 0) continue;

      // Keep stone in place
      state.contents[ch.id] = items.filter((s) => s === 'stone');

      // Priority order: water flows first so if water & gem/key drop together, water cools first
      const priority: Record<Substance, number> = {
        water: 0,
        lava: 1,
        bomb: 2,
        key: 3,
        gem: 4,
        stone: 5,
      };
      movable.sort((a, b) => priority[a] - priority[b]);

      for (const sub of movable) {
        if (openChutes.length === 1) {
          const ct = openChutes[0];
          const targetId = ct.to;
          state.contents[targetId].push(sub);
          events.push({ type: 'move', substance: sub, from: ch.id, to: targetId, chuteId: ct.id });
          movedAny = true;
        } else {
          // Multiple open exits from one chamber:
          // Fluids (water/lava) split into all open exits; solid objects (gem/bomb/key)
          // take the steepest / priority chute (mirror-invariant).
          if (sub === 'water' || sub === 'lava') {
            for (const ct of openChutes) {
              if (!state.contents[ct.to].includes(sub)) {
                state.contents[ct.to].push(sub);
              }
              events.push({ type: 'move', substance: sub, from: ch.id, to: ct.to, chuteId: ct.id });
            }
            movedAny = true;
          } else {
            const sortedExits = [...openChutes].sort((a, b) => {
              const ca = chamberById.get(a.to)!;
              const cb = chamberById.get(b.to)!;
              const dxa = Math.abs(ca.x - ch.x);
              const dxb = Math.abs(cb.x - ch.x);
              if (Math.abs(dxa - dxb) > 0.015) return dxa - dxb;
              const pa = a.priority ?? 0;
              const pb = b.priority ?? 0;
              if (pa !== pb) return pa - pb;
              return a.id.localeCompare(b.id);
            });
            const ct = sortedExits[0];
            const targetId = ct.to;
            state.contents[targetId].push(sub);
            events.push({ type: 'move', substance: sub, from: ch.id, to: targetId, chuteId: ct.id });
            movedAny = true;
          }
        }
      }

      const unlocked = resolveChamberReactions(puzzle, state, events);
      if (unlocked) movedAny = true;
      if (state.status !== 'active') break;
    }

    if (!movedAny || state.status !== 'active') break;
  }

  return { nextState: state, events };
}

/**
 * Exact discrete state transition when player pulls a pin.
 */
export function simulatePinPull(
  puzzle: PuzzleDef,
  current: PuzzleState,
  pinId: string,
): TransitionResult {
  if (current.status !== 'active') {
    return { nextState: current, events: [] };
  }
  const linkedIds = getLinkedPinIds(puzzle, pinId).filter(
    (id) => !current.pulledPins.has(id),
  );
  if (linkedIds.length === 0) {
    return { nextState: current, events: [] };
  }

  const nextPulled = new Set(current.pulledPins);
  for (const id of linkedIds) nextPulled.add(id);

  const events: FlowEvent[] = [{ type: 'pin_pull', pinIds: linkedIds }];
  const interim: PuzzleState = {
    pulledPins: nextPulled,
    contents: cloneContents(current.contents),
    keyUnlocked: current.keyUnlocked,
    status: current.status,
    gemsCollected: current.gemsCollected,
    totalGems: current.totalGems,
  };

  return settleState(puzzle, interim, events);
}

function stateKey(puzzle: PuzzleDef, s: PuzzleState): string {
  const pins = puzzle.pins
    .map((p) => (s.pulledPins.has(p.id) ? '1' : '0'))
    .join('');
  const rooms = puzzle.chambers
    .map((c) => `${c.id}:${[...(s.contents[c.id] || [])].sort().join(',')}`)
    .join('|');
  return `${s.status}#${s.keyUnlocked ? 'K1' : 'K0'}#${s.gemsCollected}#${pins}#${rooms}`;
}

/**
 * Exact BFS solver using the identical `simulatePinPull` logic.
 * Returns the shortest winning sequence of pin IDs from `startState`, or `null` if unsolvable.
 */
export function solveFromState(
  puzzle: PuzzleDef,
  startState: PuzzleState,
): string[] | null {
  if (startState.status === 'won') return [];
  if (startState.status === 'lost') return null;

  const visited = new Set<string>();
  const queue: Array<{ state: PuzzleState; path: string[] }> = [
    { state: startState, path: [] },
  ];
  visited.add(stateKey(puzzle, startState));

  let head = 0;
  const MAX_NODES = 2400;

  while (head < queue.length && visited.size < MAX_NODES) {
    const { state, path } = queue[head++];

    // Deduplicate linked pin groups so we only branch once per linked action
    const seenGroups = new Set<string>();
    for (const pin of puzzle.pins) {
      if (state.pulledPins.has(pin.id)) continue;
      const groupKey = pin.linkGroup ? `G:${pin.linkGroup}` : `P:${pin.id}`;
      if (seenGroups.has(groupKey)) continue;
      seenGroups.add(groupKey);

      const { nextState } = simulatePinPull(puzzle, state, pin.id);
      if (nextState.status === 'won') {
        return [...path, pin.id];
      }
      if (nextState.status === 'lost') continue;

      const key = stateKey(puzzle, nextState);
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ state: nextState, path: [...path, pin.id] });
      }
    }
  }

  return null;
}

/**
 * Checks if the puzzle has at least one losing or dead-end move from the initial state
 * (ensures the player must actually think about order, rather than pulling randomly).
 */
export function hasOrderConstraint(puzzle: PuzzleDef): boolean {
  const init = createInitialState(puzzle);
  if (init.status !== 'active') return false;
  const seenGroups = new Set<string>();
  for (const pin of puzzle.pins) {
    const gKey = pin.linkGroup ? `G:${pin.linkGroup}` : `P:${pin.id}`;
    if (seenGroups.has(gKey)) continue;
    seenGroups.add(gKey);

    const { nextState } = simulatePinPull(puzzle, init, pin.id);
    if (nextState.status === 'lost') return true;
    // Also count if pulling this pin creates a dead-end!
    if (nextState.status === 'active' && solveFromState(puzzle, nextState) === null) {
      return true;
    }
  }
  return false;
}

/**
 * Returns the optimal next pin ID to pull from the current state, or null if dead-end.
 */
export function getHintPin(puzzle: PuzzleDef, state: PuzzleState): string | null {
  const sol = solveFromState(puzzle, state);
  if (!sol || sol.length === 0) return null;
  return sol[0];
}

/**
 * Computes a canonical structural isomorphism signature using 1-WL graph color refinement.
 * Invariant to:
 * - Horizontal mirroring (left/right flip)
 * - Coordinate shifts / scaling
 * - Chamber/chute/pin ID renaming
 * - Hazard substitution ('lava' and 'bomb' are unified as 'hazard')
 */
export function computeIsomorphismSignature(
  chambers: PuzzleDef['chambers'],
  chutes: PuzzleDef['chutes'],
  pins: PuzzleDef['pins'],
  initialContents: PuzzleDef['initialContents'],
): string {
  const pinMap = new Map(pins.map((p) => [p.id, p]));

  const canonicalSubstance = (s: Substance): string => {
    if (s === 'lava' || s === 'bomb') return 'hazard';
    return s;
  };

  // Initial chamber colors: role + sorted canonical substances
  let colors = new Map<string, string>();
  for (const ch of chambers) {
    const subs = (initialContents[ch.id] || [])
      .map(canonicalSubstance)
      .sort()
      .join(',');
    colors.set(ch.id, `${ch.role}[${subs}]`);
  }

  // Edge feature tag
  const edgeTag = (ct: ChuteDef): string => {
    const p = ct.pinId ? pinMap.get(ct.pinId) : undefined;
    const pinKind = !p ? 'O' : p.linkGroup ? 'L' : 'P';
    const lockKind = ct.lockedByKey ? 'K' : '-';
    return `${pinKind}${lockKind}`;
  };

  // Fast deterministic 32-bit FNV-1a hash helper
  const fnv32 = (s: string): string => {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
      h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  };

  // 4 rounds of Weisfeiler-Lehman refinement preserving semantic color hashes
  for (let iter = 0; iter < 4; iter++) {
    const nextColors = new Map<string, string>();
    for (const ch of chambers) {
      const outs = chutes
        .filter((ct) => ct.from === ch.id)
        .map((ct) => `>${edgeTag(ct)}:${colors.get(ct.to) ?? ''}`)
        .sort()
        .join(';');
      const ins = chutes
        .filter((ct) => ct.to === ch.id)
        .map((ct) => `<${edgeTag(ct)}:${colors.get(ct.from) ?? ''}`)
        .sort()
        .join(';');
      nextColors.set(ch.id, fnv32(`${colors.get(ch.id)}(${ins}|${outs})`));
    }
    colors = nextColors;
  }

  // Include linked-group structural multiset (sizes of each linked group)
  const linkGroupCounts = new Map<string, number>();
  for (const p of pins) {
    if (p.linkGroup) {
      linkGroupCounts.set(p.linkGroup, (linkGroupCounts.get(p.linkGroup) ?? 0) + 1);
    }
  }
  const linkProfile = Array.from(linkGroupCounts.values()).sort().join(',');
  const nodeProfile = Array.from(colors.values()).sort().join('.');

  // Hash down to a compact deterministic hex string
  const raw = `P${pins.length}|L[${linkProfile}]|N[${nodeProfile}]`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < raw.length; i++) {
    const c = raw.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}
