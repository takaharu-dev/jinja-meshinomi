// 読み（ひらがな）で五十音順に並べ、行（あ行・か行…） > 最初の文字 に分ける（#118）
const ROWS = ["あいうえお", "かきくけこ", "さしすせそ", "たちつてと", "なにぬねの", "はひふへほ", "まみむめも", "やゆよ", "らりるれろ", "わをん"];
const OTHER = "その他";

/** 並べるための読み：カタカナはひらがなに、濁点・半濁点は外す（ご → こ） */
export function sortKana(kana: string): string {
  return kana
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .normalize("NFD")
    .replace(/[\u3099\u309a]/g, "");
}

export type KanaRow<T> = { name: string; count: number; letters: { letter: string; items: T[] }[] };

/** 五十音の行 > 最初の文字 に分ける。空の行・文字は返さない。読みがないものは最後の「その他」に入れる */
export function groupByKana<T extends { name: string; kana?: string }>(list: T[]): KanaRow<T>[] {
  // 書き出した HTML とブラウザで並びが変わらないよう、環境で結果が違う localeCompare は使わない
  const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  const sorted = list
    .map((item) => ({ item, key: sortKana(item.kana ?? "") }))
    .sort((a, b) => cmp(a.key, b.key) || cmp(a.item.kana ?? "", b.item.kana ?? "") || cmp(a.item.name, b.item.name));
  const rows = ROWS.map((letters) => ({
    name: `${letters[0]}行`,
    letters: [...letters].map((letter) => ({ letter, items: sorted.filter((s) => s.key[0] === letter).map((s) => s.item) })),
  }));
  rows.push({ name: OTHER, letters: [{ letter: OTHER, items: sorted.filter((s) => !ROWS.some((r) => s.key && r.includes(s.key[0]))).map((s) => s.item) }] });
  return rows
    .map((r) => ({ name: r.name, letters: r.letters.filter((l) => l.items.length > 0) }))
    .filter((r) => r.letters.length > 0)
    .map((r) => ({ ...r, count: r.letters.reduce((n, l) => n + l.items.length, 0) }));
}
