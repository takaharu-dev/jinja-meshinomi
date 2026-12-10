/**
 * 神社のページの URL。backend が返す path（/{都道府県}/{市区町村}/{神社ID}。#67）を使う。
 * path を返さない古い backend のときだけ、旧 URL（/shrines/{id}）にする
 * （frontend が backend より先にデプロイされても、リンクとビルドが壊れないように）
 */
export function shrineHref(s: { id: string; path?: string }): string {
  return s.path || `/shrines/${encodeURIComponent(s.id)}`;
}

/** 悩み別の一覧ページの URL（例：/worries/career）。#68 */
export function worryHref(slug: string): string {
  return `/worries/${encodeURIComponent(slug)}`;
}

/**
 * エリア別の一覧ページの URL（例：/tokyo/minato）。backend が返す path を使う。#68
 * path を返さない古い backend のときだけ、クエリ付きの一覧（/shrines?area=minato）にする
 */
export function areaHref(a: { slug: string; path?: string }): string {
  return a.path || `/shrines?area=${encodeURIComponent(a.slug)}`;
}

/**
 * 一覧の検索条件（URL のクエリの形）から、一覧ページの URL を作る。#68
 * - 悩みだけ → /worries/{悩み}
 * - エリアだけ（URL が分かるとき） → /{都道府県}/{市区町村}
 * - 都道府県だけ（エリア・悩みなし） → /{都道府県}（#82）。エリアを選んだら都道府県は外す（エリアで決まるため）
 * - それ以外（両方・どちらもなし） → /shrines
 * 残りの条件（こだわり・並び替え・キーワード・駅）はクエリで付ける
 */
export function shrineListHref(params: URLSearchParams, areaPathOf: (slug: string) => string | undefined): string {
  const p = new URLSearchParams(params);
  const worry = p.get("worry");
  const area = p.get("area");
  const areaPath = area ? areaPathOf(area) : undefined;
  const pref = p.get("pref");
  if (area) p.delete("pref");
  let path = "/shrines";
  if (pref && !area && !worry) {
    path = `/${encodeURIComponent(pref)}`;
    p.delete("pref");
  } else if (worry && !area && !pref) {
    path = worryHref(worry);
    p.delete("worry");
  } else if (area && !worry && areaPath) {
    path = areaPath;
    p.delete("area");
  }
  const q = p.toString();
  return q ? `${path}?${q}` : path;
}
