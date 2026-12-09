/**
 * 神社のページの URL。backend が返す path（/{都道府県}/{市区町村}/{神社ID}。#67）を使う。
 * path を返さない古い backend のときだけ、旧 URL（/shrines/{id}）にする
 * （frontend が backend より先にデプロイされても、リンクとビルドが壊れないように）
 */
export function shrineHref(s: { id: string; path?: string }): string {
  return s.path || `/shrines/${encodeURIComponent(s.id)}`;
}
