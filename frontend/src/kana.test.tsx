import { afterEach, describe, expect, it, vi } from "vitest";
import { render, setApiBase } from "./entry-server";
import { groupByKana } from "./kana";

afterEach(() => {
  vi.unstubAllGlobals();
  setApiBase("");
});

const deity = (name: string, kana: string, image = false) => ({ slug: name, name, kana, count: 1, ...(image ? { image: { url: `https://img.example/${name}.webp`, alt: name } } : {}) });

describe("groupByKana（#118）", () => {
  it("行 > 文字に分け、五十音順に並べる。濁点は外した文字に入れる", () => {
    const rows = groupByKana([deity("神武天皇", "じんむてんのう"), deity("稲荷", "いなり"), deity("護国の英霊", "ごこくのえいれい"), deity("天照", "あまてらす"), deity("事代主", "ことしろぬし"), deity("塩土", "しおつち"), deity("天之御中主", "あめのみなかぬし")]);
    expect(rows.map((r) => [r.name, r.count, r.letters.map((l) => [l.letter, l.items.map((i) => i.name)])])).toEqual([
      ["あ行", 3, [["あ", ["天照", "天之御中主"]], ["い", ["稲荷"]]]],
      ["か行", 2, [["こ", ["護国の英霊", "事代主"]]]],
      ["さ行", 2, [["し", ["塩土", "神武天皇"]]]],
    ]);
  });

  it("カタカナはひらがなと同じ、読みがないものは最後の「その他」", () => {
    expect(groupByKana([{ name: "不明" }, deity("ヱ", "ワダツミ")]).map((r) => r.name)).toEqual(["わ行", "その他"]);
  });

  it("神様から探す：全部の神様へのリンクが HTML に1回ずつ入る（写真つきの上の一覧は別）", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify([deity("a", "あまてらす", true), deity("b", "いざなぎ"), deity("c", "わたつみ")]))));
    setApiBase("https://api.example.com");
    const main = (await render("/deities", "https://jinja-meshinomi.com")).html.split("<main>")[1].split("</main>")[0];
    const links = [...main.matchAll(/href="\/deities\/(\w)"/g)].map((m) => m[1]);
    expect(links).toEqual(["a", "a", "b", "c"]);
  });
});
