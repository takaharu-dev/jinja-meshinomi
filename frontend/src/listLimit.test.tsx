import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "./entry-server";
import { listLimit, PAGE_SIZE } from "./listLimit";

const ORIGIN = "https://jinja-meshinomi.com";
const limitOf = (q: string) => listLimit(new URLSearchParams(q));
afterEach(() => vi.unstubAllGlobals());

describe("listLimit", () => {
  it("n がない・おかしいときは最初の件数にする", () => {
    for (const q of ["", "n=", "n=abc", "n=-40", "n=0", "n=5", "n=40.5"]) expect(limitOf(q)).toBe(PAGE_SIZE);
    expect(limitOf("n=40")).toBe(40);
  });
});

describe("一覧の「もっと見る」", () => {
  const items = Array.from({ length: 45 }, (_, i) => ({
    id: `s${i}`, path: `/tokyo/minato/s${i}`, name: `神社${i}`, worry: { slug: "career", label: "仕事・出世" },
    area: { slug: "minato", label: "港区" }, stations: "", access: "", benefit: "", catch: "", afterVisit: "", goshuin: false,
  }));
  /** old：limit を知らない古い backend（全部返す） */
  const stub = (old: boolean) => {
    const fetch = vi.fn(async (url: string) => {
      const p = new URL(url, ORIGIN).searchParams;
      const body = {
        total: items.length, q: "", station: "", sort: "new",
        items: old ? items : items.slice(0, Number(p.get("limit"))),
        filters: { worry: [{ slug: "career", label: "仕事・出世", count: 45, selected: p.get("worry") === "career" }], area: [], kodawari: [] },
      };
      return new Response(JSON.stringify(body), { status: 200 });
    });
    vi.stubGlobal("fetch", fetch);
    return fetch;
  };
  const rows = (html: string) => html.split('<article class="lrow">').length - 1;

  for (const old of [false, true]) {
    it(`最初は20件だけ出す（${old ? "古い" : "新しい"} backend）`, async () => {
      const fetch = stub(old);
      const { html } = await render("/shrines", ORIGIN);
      expect(fetch.mock.calls[0][0]).toContain("limit=20");
      expect(rows(html)).toBe(20);
      expect(html).toContain("45件");
      expect(html).toContain("もっと見る（残り25件）");
      expect(html).toContain('href="/shrines?n=40"');
    });
  }

  it("n の件数だけ出し、残りがなければボタンを出さない", async () => {
    const fetch = stub(false);
    expect(rows((await render("/worries/career?n=40", ORIGIN)).html)).toBe(40);
    expect(fetch.mock.calls[0][0]).not.toContain("n=40&");
    const { html } = await render("/worries/career?n=60", ORIGIN);
    expect(rows(html)).toBe(45);
    expect(html).not.toContain("もっと見る");
  });
});
