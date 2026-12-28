export interface CharacterSpec {
  id: string;
  name: string;
  col: number; // 0..6
  row: number; // 0..1
  waitMinMs: number;
  waitMaxMs: number;
  feintCounts: readonly number[];
  styleTag: string;
  quote: string;
  /** True for characters whose feints are concentrated in the first half of the wait (彩愛) */
  lureEarly?: boolean;
  /** Occasional fast rush duration in ms (美空: 530ms) */
  occasionalFastMs?: number;
  /** Probability of triggering occasional fast rush */
  occasionalFastChance?: number;
}

export const ATLAS_COLS = 7;
export const ATLAS_ROWS = 2;

export const CHARACTERS: readonly CharacterSpec[] = [
  // Row 0 (top row, left to right)
  {
    id: 'aa_hina',
    name: '緋奈',
    col: 0,
    row: 0,
    waitMinMs: 1250,
    waitMaxMs: 2300,
    feintCounts: [0, 0, 0, 1],
    styleTag: '素直な一太刀',
    quote: '「まっすぐ参ります！目を離さないでくださいね」',
  },
  {
    id: 'ab_ai',
    name: '藍',
    col: 1,
    row: 0,
    waitMinMs: 1900,
    waitMaxMs: 2900,
    feintCounts: [1, 1, 0],
    styleTag: '静かな揺さぶり',
    quote: '「波紋に惑わず、本命の一歩だけを見極めて」',
  },
  {
    id: 'ac_midori',
    name: '翠',
    col: 2,
    row: 0,
    waitMinMs: 3200,
    waitMaxMs: 4600,
    feintCounts: [0, 1],
    styleTag: 'じっくり長待ち',
    quote: '「焦りは禁物です。呼吸を深く整えて……」',
  },
  {
    id: 'ad_kogane',
    name: 'こがね',
    col: 3,
    row: 0,
    waitMinMs: 1350,
    waitMaxMs: 2050,
    feintCounts: [1, 2, 1],
    styleTag: '軽快フェイント',
    quote: '「ふふっ、その足運び、見切れるかな？」',
  },
  {
    id: 'ae_kohaku',
    name: '琥珀',
    col: 4,
    row: 0,
    waitMinMs: 480,
    waitMaxMs: 920,
    feintCounts: [0],
    styleTag: '電光・速攻',
    quote: '「一瞬で決めるよ！構えた瞬間から気をつけて！」',
  },
  {
    id: 'af_manaka',
    name: '真花',
    col: 5,
    row: 0,
    waitMinMs: 880,
    waitMaxMs: 1850,
    feintCounts: [0, 1],
    styleTag: '鋭い先手',
    quote: '「迷う間は与えません。一気に踏み込みますよ」',
  },
  {
    id: 'ag_yukino',
    name: '雪乃',
    col: 6,
    row: 0,
    waitMinMs: 2800,
    waitMaxMs: 4500,
    feintCounts: [2, 2, 1],
    styleTag: '冷静な牽制',
    quote: '「雪のように静かに……けれど誘いには気をつけて」',
  },

  // Row 1 (bottom row, left to right)
  {
    id: 'ah_misora',
    name: '美空',
    col: 0,
    row: 1,
    waitMinMs: 650,
    waitMaxMs: 4200,
    feintCounts: [0, 1, 2, 3],
    styleTag: '自在・時々速攻',
    quote: '「焦らず、踏み込みの頂点の『！』をよく見てくださいね」',
    occasionalFastMs: 530,
    occasionalFastChance: 0.22,
  },
  {
    id: 'ai_yozora',
    name: '夜空',
    col: 1,
    row: 1,
    waitMinMs: 3700,
    waitMaxMs: 5400,
    feintCounts: [0, 0, 1],
    styleTag: '静寂の極み',
    quote: '「長い静寂に耐えられますか……？今ではありませんよ」',
  },
  {
    id: 'aj_momo',
    name: '桃',
    col: 2,
    row: 1,
    waitMinMs: 1900,
    waitMaxMs: 3050,
    feintCounts: [2, 3, 2],
    styleTag: '連続フェイント',
    quote: '「えいっ、なんちゃって！本物はちゃんと見てね」',
  },
  {
    id: 'ak_ayame',
    name: '彩愛',
    col: 3,
    row: 1,
    waitMinMs: 2900,
    waitMaxMs: 4400,
    feintCounts: [1, 2],
    styleTag: '前半に誘う',
    quote: '「先に仕掛けてみますね。その後が本命ですわ」',
    lureEarly: true,
  },
  {
    id: 'al_satomi',
    name: '里美',
    col: 4,
    row: 1,
    waitMinMs: 2100,
    waitMaxMs: 3500,
    feintCounts: [0],
    styleTag: '真っ向勝負',
    quote: '「小細工なし。正々堂々、一太刀で参りましょう」',
  },
  {
    id: 'am_moe',
    name: '萌',
    col: 5,
    row: 1,
    waitMinMs: 1550,
    waitMaxMs: 3200,
    feintCounts: [1, 1, 2],
    styleTag: '変幻の足運び',
    quote: '「行きますよ……あ、まだでした！よく見てくださいね」',
  },
  {
    id: 'an_chako',
    name: 'チャコ',
    col: 6,
    row: 1,
    waitMinMs: 2800,
    waitMaxMs: 4300,
    feintCounts: [3, 4, 5],
    styleTag: '怒涛のフェイント',
    quote: '「フェイント祭りだよ！赤い『！』が出るまで我慢してね！」',
  },
];

export const DEFAULT_CHARACTER: CharacterSpec =
  CHARACTERS.find((c) => c.id === 'ah_misora') ?? CHARACTERS[7];

export function getCharacterById(id: string): CharacterSpec {
  return CHARACTERS.find((c) => c.id === id) ?? DEFAULT_CHARACTER;
}

export function pickRandomOpponents(count: number): CharacterSpec[] {
  const pool = [...CHARACTERS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, Math.min(count, pool.length));
}
