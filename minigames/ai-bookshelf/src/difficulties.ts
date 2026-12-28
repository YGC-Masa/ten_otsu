import { BookColor, BookDef, DifficultyConfig, DifficultyId } from './types';

interface ColorMeta {
  colorNameJa: string;
  symbol: string;
  symbolNameJa: string;
}

export const COLOR_META: Record<BookColor, ColorMeta> = {
  indigo: { colorNameJa: '藍', symbol: '', symbolNameJa: '' },
  yellow: { colorNameJa: '黄', symbol: '★', symbolNameJa: '星' },
  red: { colorNameJa: '赤', symbol: '●', symbolNameJa: '丸' },
  blue: { colorNameJa: '青', symbol: '▲', symbolNameJa: '三角' },
  green: { colorNameJa: '緑', symbol: '■', symbolNameJa: '四角' },
};

function makeBook(
  id: string,
  label: string,
  color: BookColor,
  targetIndex: number,
): BookDef {
  const meta = COLOR_META[color];
  return {
    id,
    label,
    color,
    colorNameJa: meta.colorNameJa,
    symbol: meta.symbol,
    symbolNameJa: meta.symbolNameJa,
    targetIndex,
  };
}

function buildBeginnerBooks(): BookDef[] {
  const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
  return labels.map((label, i) => makeBook(`beg_${label}`, label, 'indigo', i));
}

function buildIntermediateBooks(): BookDef[] {
  const letters = 'ABCDEFGHIJKLMNOPQRST'.split('');
  return letters.map((label, i) => makeBook(`int_${label}`, label, 'indigo', i));
}

function buildAdvancedBooks(): BookDef[] {
  const colors: BookColor[] = ['yellow', 'red', 'blue', 'green'];
  const books: BookDef[] = [];
  let idx = 0;
  for (const color of colors) {
    for (let n = 1; n <= 5; n++) {
      books.push(makeBook(`adv_${color}_${n}`, String(n), color, idx++));
    }
  }
  return books;
}

function buildSuperBooks(): BookDef[] {
  const books: BookDef[] = [];
  let idx = 0;
  for (let n = 1; n <= 10; n++) {
    books.push(makeBook(`sup_yellow_${n}`, String(n), 'yellow', idx++));
  }
  for (let n = 1; n <= 5; n++) {
    books.push(makeBook(`sup_red_${n}`, String(n), 'red', idx++));
  }
  for (let n = 1; n <= 5; n++) {
    books.push(makeBook(`sup_blue_${n}`, String(n), 'blue', idx++));
  }
  return books;
}

function buildChaosBooks(): BookDef[] {
  const books: BookDef[] = [];
  const letters = ['A', 'B', 'C', 'D', 'E'];
  let idx = 0;
  for (let n = 1; n <= 5; n++) {
    books.push(makeBook(`cha_yellow_${n}`, String(n), 'yellow', idx++));
  }
  for (const ch of letters) {
    books.push(makeBook(`cha_red_${ch}`, ch, 'red', idx++));
  }
  for (let n = 1; n <= 5; n++) {
    books.push(makeBook(`cha_blue_${n}`, String(n), 'blue', idx++));
  }
  for (const ch of letters) {
    books.push(makeBook(`cha_green_${ch}`, ch, 'green', idx++));
  }
  return books;
}

export const DIFFICULTIES: DifficultyConfig[] = [
  {
    id: 'beginner',
    name: '初級',
    shortRule: '上段のみ10冊：1,2,3,4,5,6,7,8,9,10',
    subLabel: 'まずは基本の1〜10から',
    totalBooks: 10,
    deskRows: 2,
    useLowerTier: false,
    stackedDesk: false,
    targetSegments: [{ text: '1→2→3→4→5→6→7→8→9→10', color: 'indigo' }],
    books: buildBeginnerBooks(),
    fastThresholdMs: 7500,
    goodThresholdMs: 13000,
  },
  {
    id: 'intermediate',
    name: '中級',
    shortRule: '20冊：A 〜 T',
    subLabel: '二段本棚・アルファベット順',
    totalBooks: 20,
    deskRows: 4,
    useLowerTier: true,
    stackedDesk: false,
    targetSegments: [{ text: 'A → B → … → T', color: 'indigo' }],
    books: buildIntermediateBooks(),
    fastThresholdMs: 16000,
    goodThresholdMs: 26000,
  },
  {
    id: 'advanced',
    name: '上級',
    shortRule: '★黄・●赤・▲青・■緑（各1〜5）',
    subLabel: '4色の巻数を正確に仕分け',
    totalBooks: 20,
    deskRows: 4,
    useLowerTier: true,
    stackedDesk: false,
    targetSegments: [
      { text: '★黄1-5', color: 'yellow' },
      { text: '●赤1-5', color: 'red' },
      { text: '▲青1-5', color: 'blue' },
      { text: '■緑1-5', color: 'green' },
    ],
    books: buildAdvancedBooks(),
    fastThresholdMs: 17000,
    goodThresholdMs: 27000,
  },
  {
    id: 'super',
    name: '超級',
    shortRule: '★黄1-10・●赤1-5・▲青1-5',
    subLabel: '上段まるごと黄10冊の変則構成',
    totalBooks: 20,
    deskRows: 4,
    useLowerTier: true,
    stackedDesk: false,
    targetSegments: [
      { text: '★黄1-10', color: 'yellow' },
      { text: '●赤1-5', color: 'red' },
      { text: '▲青1-5', color: 'blue' },
    ],
    books: buildSuperBooks(),
    fastThresholdMs: 17500,
    goodThresholdMs: 28000,
  },
  {
    id: 'chaos',
    name: '混沌',
    shortRule: '★黄1-5・●赤A-E・▲青1-5・■緑A-E',
    subLabel: '重ねた山から探す最終試練',
    totalBooks: 20,
    deskRows: 4,
    useLowerTier: true,
    stackedDesk: true,
    targetSegments: [
      { text: '★黄1-5', color: 'yellow' },
      { text: '●赤A-E', color: 'red' },
      { text: '▲青1-5', color: 'blue' },
      { text: '■緑A-E', color: 'green' },
    ],
    books: buildChaosBooks(),
    fastThresholdMs: 19000,
    goodThresholdMs: 30000,
  },
];

export const DIFFICULTY_MAP: Record<DifficultyId, DifficultyConfig> = Object.fromEntries(
  DIFFICULTIES.map((d) => [d.id, d]),
) as Record<DifficultyId, DifficultyConfig>;

export function getAiResultComment(
  diff: DifficultyConfig,
  elapsedMs: number,
  removeCount: number,
  isNewRecord: boolean,
): string {
  if (isNewRecord && removeCount === 0 && elapsedMs <= diff.fastThresholdMs) {
    return '「一冊の迷いもなく、しかも新記録……！ もうこの書斎の司書をお任せしたいです」';
  }
  if (isNewRecord) {
    return '「自己ベスト更新ですね！ 指先が風みたいに軽やかで見惚れてしまいました」';
  }
  if (removeCount === 0 && elapsedMs <= diff.fastThresholdMs) {
    return '「ノーミスでこの速さ……！ 金箔の背表紙も誇らしげに光っていますよ」';
  }
  if (removeCount === 0) {
    return '「一度も取り出さずに完璧に揃えてくださいましたね。丁寧な手さばきです」';
  }
  if (elapsedMs <= diff.fastThresholdMs) {
    return '「途中の立て直しまで電光石火でしたね！ すごく頼もしいです」';
  }
  if (elapsedMs <= diff.goodThresholdMs) {
    return '「きれいに戻りました！ 午後の日差しの中で読む本は格別になりそうです」';
  }
  if (removeCount >= 6) {
    return '「何度入れ直しても最後まで揃えてくださって嬉しいです。次はもっと縮められますよ」';
  }
  return '「ふう、やっと落ち着きましたね。お疲れさまでした、お茶でも淹れましょうか」';
}
