// 神社診断（/shindan）の質問と、答えから神社を選ぶ処理。#108
// 神社は登録済みのデータ（メインの悩み・エリア）から選ぶ。AI は使わない。
// 答えは URL のクエリ（worry・region・pref・page）に持つ。
import { REGIONS } from "./regions";
import type { AreaGroupCount, ShrineItem } from "./types";

/** 1回に出す神社の数 */
export const PICK_COUNT = 3;
/** 「どこでもいい」を選んだときの region・pref の値 */
export const ANYWHERE = "any";

export type WorryChoice = {
  /** backend/data.go の worries の slug */
  slug: string;
  icon: string;
  /** 質問の選択肢 */
  text: string;
  /** サイトで使っている悩みの名前（神社のタグと同じ） */
  label: string;
  /** 合う神社が足りないときに補う、近い悩み（近い順） */
  related: string[];
};

export const WORRY_CHOICES: WorryChoice[] = [
  { slug: "career", icon: "出", text: "仕事がうまくいかない", label: "仕事・出世", related: ["victory", "money"] },
  { slug: "relations", icon: "和", text: "人間関係に疲れた", label: "人間関係", related: ["love", "enkiri"] },
  { slug: "love", icon: "縁", text: "恋愛やご縁に悩んでいる", label: "恋愛・縁結び", related: ["relations"] },
  { slug: "enkiri", icon: "切", text: "断ち切りたい縁や習慣がある", label: "縁切り", related: ["yakuyoke"] },
  { slug: "money", icon: "金", text: "お金のことが不安", label: "金運", related: ["career"] },
  { slug: "health", icon: "健", text: "体のことが気がかり", label: "健康", related: ["yakuyoke"] },
  { slug: "victory", icon: "勝", text: "試験や勝負をひかえている", label: "勝負運", related: ["career"] },
  { slug: "yakuyoke", icon: "厄", text: "なんとなくツイてない", label: "厄除け", related: ["health"] },
];

/** 地方の URL 用の名前。REGIONS（regions.ts）と同じ並び */
const REGION_SLUGS = ["hokkaido-tohoku", "kanto", "chubu", "kinki", "chugoku-shikoku", "kyushu-okinawa"];

export type Prefecture = { slug: string; name: string };
export type Region = { slug: string; name: string; prefectures: Prefecture[] };

/** /api/areas の都道府県を地方ごとに分ける。神社のない都道府県と、都道府県のない地方は出さない */
export function shindanRegions(groups: AreaGroupCount[]): Region[] {
  return REGIONS.map((r, i) => ({
    slug: REGION_SLUGS[i],
    name: r.name,
    prefectures: groups
      .filter((g) => r.prefectures.includes(g.name) && g.path && (g.count ?? 0) > 0)
      .map((g) => ({ slug: prefSlug(g.path!), name: g.name })),
  })).filter((r) => r.prefectures.length > 0);
}

/** /tokyo・/tokyo/minato/atago → tokyo */
function prefSlug(path: string): string {
  return decodeURIComponent(path.split("/")[1] ?? "");
}

export type Answers = {
  worry?: WorryChoice;
  /** undefined：まだ答えていない / null：どこでもいい */
  region?: Region | null;
  /** undefined：まだ答えていない / null：その地方ならどこでもいい */
  pref?: Prefecture | null;
};

/** URL のクエリから答えを読む。知らない値と、前の質問に答えていない答えは無視する */
export function parseAnswers(params: URLSearchParams, regions: Region[]): Answers {
  const worry = WORRY_CHOICES.find((w) => w.slug === params.get("worry"));
  if (!worry) return {};
  if (params.get("region") === ANYWHERE) return { worry, region: null, pref: null };
  const region = regions.find((r) => r.slug === params.get("region"));
  if (!region) return { worry };
  if (params.get("pref") === ANYWHERE) return { worry, region, pref: null };
  const pref = region.prefectures.find((p) => p.slug === params.get("pref"));
  return pref ? { worry, region, pref } : { worry, region };
}

/** 答えを /shindan の URL にする */
export function shindanHref(answers: { worry?: string; region?: string; pref?: string; page?: number }): string {
  const p = new URLSearchParams();
  if (answers.worry) p.set("worry", answers.worry);
  if (answers.region) p.set("region", answers.region);
  if (answers.pref) p.set("pref", answers.pref);
  if (answers.page && answers.page > 1) p.set("page", String(answers.page));
  const q = p.toString();
  return q ? `/shindan?${q}` : "/shindan";
}

export type Picks = {
  items: ShrineItem[];
  /** 選んだ悩みとエリアの両方に合う神社の数 */
  matched: number;
  page: number;
  pages: number;
};

/**
 * 答えに合う神社を PICK_COUNT 社ずつ選ぶ。
 * 悩みとエリアの両方に合う神社だけで足りないときは、次の順に補う。
 *   近い悩み × 選んだ都道府県 → 選んだ悩み × 同じ地方 → 近い悩み × 同じ地方 → 選んだ悩み × 全国 → 近い悩み × 全国
 * byWorry は悩みの slug → 神社（人気順）
 */
export function pickShrines(
  answers: Required<Answers> & { worry: WorryChoice },
  byWorry: Record<string, ShrineItem[]>,
  page = 1,
): Picks {
  const { worry, region, pref } = answers;
  const inPref = (s: ShrineItem) => !pref || prefSlug(s.path) === pref.slug;
  const inRegion = (s: ShrineItem) => !region || region.prefectures.some((p) => p.slug === prefSlug(s.path));
  const main = byWorry[worry.slug] ?? [];
  const related = worry.related.flatMap((slug) => byWorry[slug] ?? []);

  const exact = main.filter((s) => inRegion(s) && inPref(s));
  if (exact.length >= PICK_COUNT) {
    const pages = Math.ceil(exact.length / PICK_COUNT);
    const at = Number.isInteger(page) && page >= 1 && page <= pages ? page : 1;
    return { items: exact.slice((at - 1) * PICK_COUNT, at * PICK_COUNT), matched: exact.length, page: at, pages };
  }
  const items = new Map<string, ShrineItem>();
  for (const s of [
    ...exact,
    ...related.filter((s) => inRegion(s) && inPref(s)),
    ...main.filter(inRegion),
    ...related.filter(inRegion),
    ...main,
    ...related,
  ]) {
    if (items.size >= PICK_COUNT) break;
    items.set(s.id, s);
  }
  return { items: [...items.values()], matched: exact.length, page: 1, pages: 1 };
}
