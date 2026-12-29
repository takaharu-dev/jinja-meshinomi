import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "./entry-server";
import { REGIONS } from "./regions";
import { ANYWHERE, parseAnswers, pickShrines, shindanHref, shindanRegions, WORRY_CHOICES } from "./shindan";
import type { AreaGroupCount, ShrineItem } from "./types";

const ORIGIN = "https://jinja-meshinomi.com";
const groups: AreaGroupCount[] = [
  { name: "東京都", path: "/tokyo", count: 5, areas: [] },
  { name: "神奈川県", path: "/kanagawa", count: 2, areas: [] },
  { name: "千葉県", path: "/chiba", count: 0, areas: [] },
  { name: "京都府", path: "/kyoto", count: 3, areas: [] },
];
const regions = shindanRegions(groups);
const shrine = (id: string, pref: string, worry = "career"): ShrineItem => ({
  id, path: `/${pref}/city/${id}`, name: id, worry: { slug: worry, label: worry }, area: { slug: "city", label: "市" },
  stations: "", access: "", benefit: "", catch: "", afterVisit: "", goshuin: false,
});
const answer = (q: string) => {
  const a = parseAnswers(new URLSearchParams(q), regions);
  if (!a.worry || a.region === undefined || a.pref === undefined) throw new Error("答えが足りない");
  return { worry: a.worry, region: a.region, pref: a.pref };
};
const ids = (items: ShrineItem[]) => items.map((s) => s.id);

afterEach(() => vi.unstubAllGlobals());

describe("質問の選択肢", () => {
  it("地方の slug は重複せず、すべての地方にある", () => {
    const all = shindanRegions(REGIONS.flatMap((r) => r.prefectures).map((name, i) => ({ name, path: `/p${i}`, count: 1, areas: [] })));
    expect(all).toHaveLength(REGIONS.length);
    expect(new Set(all.map((r) => r.slug)).size).toBe(REGIONS.length);
    expect(all.every((r) => r.slug)).toBe(true);
  });

  it("神社のない都道府県・地方は出さない", () => {
    expect(regions.map((r) => r.name)).toEqual(["関東", "近畿"]);
    expect(regions[0].prefectures.map((p) => p.slug)).toEqual(["tokyo", "kanagawa"]);
  });

  it("近い悩みは、実在するほかの悩みを指す", () => {
    const slugs = WORRY_CHOICES.map((w) => w.slug);
    for (const w of WORRY_CHOICES) {
      expect(w.related).not.toContain(w.slug);
      for (const r of w.related) expect(slugs).toContain(r);
    }
  });
});

describe("parseAnswers", () => {
  it("知らない値と、前の質問に答えていない答えは無視する", () => {
    expect(parseAnswers(new URLSearchParams("worry=nope&region=kanto"), regions)).toEqual({});
    expect(parseAnswers(new URLSearchParams("worry=career&region=nope&pref=tokyo"), regions).region).toBeUndefined();
    // 関東に京都はない
    expect(parseAnswers(new URLSearchParams("worry=career&region=kanto&pref=kyoto"), regions).pref).toBeUndefined();
  });

  it("地方がどこでもよければ、都道府県は聞かない", () => {
    expect(answer(`worry=career&region=${ANYWHERE}`)).toMatchObject({ region: null, pref: null });
  });

  it("shindanHref の URL を読み戻せる", () => {
    const url = shindanHref({ worry: "career", region: "kanto", pref: "tokyo", page: 2 });
    expect(url).toBe("/shindan?worry=career&region=kanto&pref=tokyo&page=2");
    expect(answer(url.split("?")[1]).pref?.name).toBe("東京都");
  });
});

describe("pickShrines", () => {
  it("合う神社が3社以上あれば、それだけを3社ずつ出す", () => {
    const career = ["a", "b", "c", "d"].map((id) => shrine(id, "tokyo")).concat(shrine("x", "kyoto"));
    const byWorry = { career, victory: [shrine("v", "tokyo", "victory")] };
    const q = answer("worry=career&region=kanto&pref=tokyo");
    expect(pickShrines(q, byWorry)).toMatchObject({ matched: 4, page: 1, pages: 2 });
    expect(ids(pickShrines(q, byWorry).items)).toEqual(["a", "b", "c"]);
    expect(ids(pickShrines(q, byWorry, 2).items)).toEqual(["d"]);
    // 範囲外・数字でないページは1ページ目
    expect(pickShrines(q, byWorry, 9).page).toBe(1);
    expect(pickShrines(q, byWorry, NaN).page).toBe(1);
    expect(pickShrines(q, byWorry, 1.5).page).toBe(1);
  });

  it("足りないときは、近い悩み × 都道府県 → 同じ悩み × 地方 → 全国 の順で、重ねずに補う", () => {
    const byWorry = {
      career: [shrine("kyoto", "kyoto"), shrine("tokyo", "tokyo"), shrine("kanagawa", "kanagawa")],
      victory: [shrine("near", "tokyo", "victory")],
    };
    const r = pickShrines(answer("worry=career&region=kanto&pref=tokyo"), byWorry);
    expect(ids(r.items)).toEqual(["tokyo", "near", "kanagawa"]);
    expect(r).toMatchObject({ matched: 1, pages: 1 });
  });

  it("地方がどこでもよければ全国から選ぶ", () => {
    const byWorry = { enkiri: [shrine("e", "kyoto", "enkiri")], yakuyoke: [shrine("y1", "tokyo"), shrine("y2", "kyoto"), shrine("y3", "tokyo")] };
    const r = pickShrines(answer("worry=enkiri&region=any"), byWorry);
    expect(ids(r.items)).toEqual(["e", "y1", "y2"]);
  });
});

describe("/shindan", () => {
  const stub = () => {
    const fetch = vi.fn(async (url: string) => {
      const worry = new URL(url, ORIGIN).searchParams.get("worry");
      const body = url.includes("/api/areas") ? groups : { items: worry === "career" ? [shrine("atago", "tokyo")] : [] };
      return new Response(JSON.stringify(body), { status: 200 });
    });
    vi.stubGlobal("fetch", fetch);
    return fetch;
  };

  it("はじめは悩みの質問を出し、神社のデータは取らない", async () => {
    const fetch = stub();
    const page = await render("/shindan", ORIGIN);
    expect(page.status).toBe(200);
    expect(page.html).toContain("いちばんモヤモヤしていることは？");
    expect(page.html).toContain('href="/shindan?worry=career"');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("地方、都道府県の順に聞く", async () => {
    stub();
    expect((await render("/shindan?worry=career", ORIGIN)).html).toContain("どのあたりに行きたい？");
    expect((await render("/shindan?worry=career&region=kanto", ORIGIN)).html).toContain("関東のどこにする？");
  });

  it("全部答えると神社を出し、足りなければそのことを書く", async () => {
    stub();
    const { html } = await render("/shindan?worry=career&region=kanto&pref=tokyo", ORIGIN);
    expect(html).toContain('href="/tokyo/city/atago"');
    expect(html).toContain("こんな日に行きたい神社");
    expect(html).toContain('href="/lp/plan"');
  });

  it("検索結果には出さない（最初の画面も結果も noindex, nofollow）", async () => {
    stub();
    for (const url of ["/shindan", "/shindan?worry=career&region=kanto&pref=tokyo"]) {
      const { head } = await render(url, ORIGIN);
      expect(head).toContain('<meta name="robots" content="noindex, nofollow" />');
      expect(head).not.toContain('rel="canonical"');
    }
  });
});
