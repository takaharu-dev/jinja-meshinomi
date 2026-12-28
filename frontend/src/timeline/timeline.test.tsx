import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "../entry-server";
import type { TimelineShrine } from "../types";
import { DEITY_CHAPTERS } from "./deityTimeline";
import { ERAS, groupByEra, HISTORY_EVENTS } from "./shrineHistory";

const ORIGIN = "https://jinja-meshinomi.com";
const shrine = (name: string, label: string, year?: number): TimelineShrine => ({
  id: name, path: `/tokyo/minato/${name}`, name, area: "港区", label, year,
});

afterEach(() => vi.unstubAllGlobals());

describe("groupByEra", () => {
  it("時代ごとに、出来事と神社を古い順に並べる。西暦のない神社は先頭の時代", () => {
    const groups = groupByEra([shrine("izumo", "神代"), shrine("isonokami", "崇神天皇7年（社伝）", -91), shrine("kasuga", "768年", 768)]);
    const names = (id: string) =>
      groups.find((g) => g.era.id === id)!.items.map((i) => (i.kind === "shrine" ? i.shrine.name : i.event.when));
    expect(names("origin")).toEqual(["社殿ができる前", "izumo"]);
    expect(names("legend")[0]).toBe("isonokami");
    expect(names("nara")).toEqual(["712年・720年", "749年", "kasuga"]);
  });

  it("どの出来事も1回ずつ、どこかの時代に入る", () => {
    const all = groupByEra([]).flatMap((g) => g.items);
    expect(all).toHaveLength(HISTORY_EVENTS.length);
    const years = all.map((i) => i.year ?? -Infinity);
    expect(years).toEqual([...years].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  });

  it("時代は古い順で、id が重ならない", () => {
    const from = ERAS.map((e) => e.from);
    expect(from.every((y, i) => i === 0 || y > from[i - 1])).toBe(true);
    expect(new Set(ERAS.map((e) => e.id)).size).toBe(ERAS.length);
  });
});

describe("DEITY_CHAPTERS", () => {
  it("章の id と、章の中の見出しが重ならない", () => {
    expect(new Set(DEITY_CHAPTERS.map((c) => c.id)).size).toBe(DEITY_CHAPTERS.length);
    for (const c of DEITY_CHAPTERS) expect(new Set(c.events.map((e) => e.title)).size).toBe(c.events.length);
  });
});

describe("年表のページ", () => {
  const stub = (body: unknown, status = 200) => {
    const fetch = vi.fn(async (_url: string) => new Response(JSON.stringify(body), { status }));
    vi.stubGlobal("fetch", fetch);
    return fetch;
  };

  it("神様年表：祭神ページがある神様だけリンクにする", async () => {
    stub([{ slug: "amaterasuoomikami", name: "天照大御神", count: 3 }]);
    const page = await render("/timeline/deities", ORIGIN);
    expect(page.status).toBe(200);
    expect(page.html).toContain("<h1>神様年表</h1>");
    expect(page.html).toContain('href="/deities/amaterasuoomikami"');
    expect(page.html).toContain("<span>月読命</span>");
    expect(page.head).toContain('<link rel="canonical" href="https://jinja-meshinomi.com/timeline/deities" />');
  });

  it("神社年表：創建を出し、神社のページへリンクする", async () => {
    const fetch = stub([shrine("atago", "慶長8年（1603年）", 1603)]);
    const page = await render("/timeline/shrines", ORIGIN);
    expect(fetch.mock.calls[0][0]).toContain("/api/timeline/shrines");
    expect(page.html).toContain("慶長8年（1603年）");
    expect(page.html).toContain('href="/tokyo/minato/atago"');
    expect(page.html).toContain("神仏分離令");
    // 時代ごとに閉じた状態で出し、神社の数を見せる（#118）
    expect(page.html).toContain("<h2>江戸時代</h2><small>1社</small>");
    expect(page.html).toMatch(/<h2>奈良時代<\/h2><small>出来事2件<\/small>/);
    expect(page.html).toContain('id="edo"');
    expect(page.html).not.toMatch(/<details[^>]* open/);
  });

  it("神社年表：API がまだない古い backend でも、出来事だけで出す", async () => {
    stub({}, 404);
    const page = await render("/timeline/shrines", ORIGIN);
    expect(page.status).toBe(200);
    expect(page.html).toContain("神仏分離令");
  });
});
