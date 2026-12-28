import type { AreaId, ObstacleKind, RequiredAction, ScheduledObstacle } from './types';

export const TOTAL_RUN_SECONDS = 60;
export const AREA_1_END = 20; // 石畳
export const AREA_2_END = 40; // 屋根
export const AREA_3_END = 60; // 城門

export function getAreaAtTime(t: number): AreaId {
  if (t < AREA_1_END) return 'cobble';
  if (t < AREA_2_END) return 'roof';
  return 'gate';
}

export function getAreaLabel(area: AreaId): string {
  switch (area) {
    case 'cobble':
      return '壱ノ段・石畳';
    case 'roof':
      return '弐ノ段・屋根伝い';
    case 'gate':
      return '参ノ段・城門疾走';
  }
}

/**
 * Hand-crafted 60-second obstacle timeline designed for thrilling rhythm,
 * clear visual pacing, and signature combos (including wall pole-vault -> landing bamboo slash!).
 */
export function buildCourseTimeline(): ScheduledObstacle[] {
  const list: ScheduledObstacle[] = [];
  let id = 1;

  const add = (
    time: number,
    kind: ObstacleKind,
    action: RequiredAction,
    cueText: string,
    extra: Partial<ScheduledObstacle> = {},
  ) => {
    list.push({
      id: id++,
      time,
      kind,
      area: getAreaAtTime(time),
      action,
      cueText,
      ...extra,
    });
  };

  // =========================================================================
  // AREA 1: 石畳 (0–20s)
  // Tap to slash bamboo fences & cargo, Flick Up to pole-vault walls
  // (featuring wall -> bamboo_fence landing slash combo!), Flick Down to slide under tall bamboo.
  // =========================================================================
  add(2.4, 'bamboo_fence', 'tap', 'タップ！');
  add(4.4, 'cargo', 'tap', 'タップ！');
  // Signature Pole-Vault + Landing Slash combo #1
  add(6.6, 'wall', 'up', '上フリック！');
  add(8.0, 'bamboo_fence', 'tap', '着地タップ！');
  add(10.2, 'tall_bamboo', 'down', '下フリック！');
  add(12.3, 'cargo', 'tap', 'タップ！');
  // Signature Pole-Vault + Landing Slash combo #2
  add(14.3, 'wall', 'up', '上フリック！');
  add(15.7, 'bamboo_fence', 'tap', '着地タップ！');
  add(17.8, 'tall_bamboo', 'down', '下フリック！');

  // =========================================================================
  // AREA 2: 屋根 (20–40s)
  // Jump roof gaps + mid-air tap spinning slash to extend airtime;
  // Hold to spin naginata and deflect flying roof tiles!
  // =========================================================================
  add(21.6, 'roof_gap', 'up', '上フリック！', { gapWidth: 180, needsAirSlash: false });
  add(24.3, 'roof_tile', 'hold', '長押し防御！', { tileCount: 2 });
  add(27.2, 'roof_gap', 'gap_air', '上→空中タップ！', { gapWidth: 270, needsAirSlash: true });
  add(30.3, 'bamboo_fence', 'tap', 'タップ！');
  add(32.5, 'roof_tile', 'hold', '長押し防御！', { tileCount: 3 });
  add(35.6, 'roof_gap', 'gap_air', '上→空中タップ！', { gapWidth: 280, needsAirSlash: true });
  add(38.4, 'cargo', 'tap', 'タップ！');

  // =========================================================================
  // AREA 3: 城門 (40–60s)
  // Giant Maneki-Neko chases from behind! Slash carts, vault walls, slide bamboo,
  // deflect tiles, and dash through the Castle Gate at 60s!
  // =========================================================================
  add(41.8, 'cart', 'tap', 'タップ！');
  add(44.0, 'wall', 'up', '上フリック！');
  add(45.5, 'bamboo_fence', 'tap', '着地タップ！');
  add(47.6, 'tall_bamboo', 'down', '下フリック！');
  add(49.8, 'cart', 'tap', 'タップ！');
  add(52.0, 'roof_tile', 'hold', '長押し防御！', { tileCount: 2 });
  add(54.8, 'cart', 'tap', 'タップ！');
  add(57.0, 'bamboo_fence', 'tap', 'ラスト斬り！');

  const level=Reflect.get(globalThis,'ayameLevel')||0;
  if(!level)return list.filter(x=>x.kind!=='roof_gap');
  if(level===2){
    for(const x of list) if(x.kind==='roof_gap') x.gapWidth=x.needsAirSlash?420:285;
    for(const t of [19.1,53.65]) add(t,'roof_gap','up','落下注意 ↑',{gapWidth:205,needsAirSlash:false});
  }
  return list.sort((a,b)=>a.time-b.time);
}
