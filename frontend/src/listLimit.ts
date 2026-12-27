// 神社の一覧に一度に出す件数。「もっと見る」で増やした件数は URL のクエリ（n）に持つ。
// 神社の詳細から戻ったときに、同じ件数・同じ位置に戻れるようにするため。#110

/** 最初に出す件数と、「もっと見る」で増やす件数 */
export const PAGE_SIZE = 20;
/** 出す件数を持つクエリの名前 */
export const MORE_PARAM = "n";

/** URL のクエリから出す件数を決める。おかしな値は最初の件数にする */
export function listLimit(params: URLSearchParams): number {
  const n = Number(params.get(MORE_PARAM));
  return Number.isInteger(n) && n > PAGE_SIZE ? n : PAGE_SIZE;
}
