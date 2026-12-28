import { afterEach, expect, it, vi } from "vitest";
import { render, setApiBase } from "./entry-server";

afterEach(() => {
  vi.unstubAllGlobals();
  setApiBase("");
});

it("エリアから探す：地方 > 都道府県 > 市区町村を閉じた状態で出し、リンクは HTML に残す（#116）", async () => {
  const groups = [
    { name: "青森県", path: "/aomori", count: 1, areas: [{ slug: "hirosaki", label: "弘前市", path: "/aomori/hirosaki", count: 1 }, { slug: "x", label: "平川市", path: "/aomori/x", count: 0 }] },
    { name: "北海道", path: "/hokkaido", count: 2, areas: [{ slug: "otaru", label: "小樽市", path: "/hokkaido/otaru", count: 2 }] },
    { name: "東京都", path: "/tokyo", count: 0, areas: [] },
  ];
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(groups))));
  setApiBase("https://api.example.com");
  const { html } = await render("/areas", "https://jinja-meshinomi.com");
  const main = html.split("<main>")[1].split("</main>")[0];
  expect([...main.matchAll(/<h2>(.*?)<\/h2><small>(.*?)<\/small>/g)].map((m) => [m[1], m[2]])).toEqual([["北海道・東北", "3件"], ["関東", "0件"]]);
  expect([...main.matchAll(/<h3>(.*?)<\/h3>/g)].map((m) => m[1])).toEqual(["青森県", "北海道", "東京都"]);
  expect(main).not.toMatch(/<details[^>]* open/);
  for (const href of ["/aomori", "/hokkaido", "/aomori/hirosaki", "/hokkaido/otaru"]) expect(main).toContain(`href="${href}"`);
  // 神社がないところはリンクにしない
  expect(main).not.toContain('href="/tokyo"');
  expect(main).not.toContain('href="/aomori/x"');
  expect(main).toContain("準備中");
});

const station = (pref: string | undefined, slug: string, label: string, name: string) => ({ pref, area: { slug, label }, stations: [{ name, count: 1 }] });
const stationsPage = async (groups: object[]) => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(groups))));
  setApiBase("https://api.example.com");
  const main = (await render("/stations", "https://jinja-meshinomi.com")).html.split("<main>")[1].split("</main>")[0];
  return { main, h2: [...main.matchAll(/<h2>(.*?)<\/h2>/g)].map((m) => m[1]), h3: [...main.matchAll(/<h3>(.*?)<\/h3>/g)].map((m) => m[1]) };
};

it("駅から探す：地方が1つだけなら都道府県から、2つ以上なら地方から始める（#116）", async () => {
  const kanto = [station("東京都", "minato", "港区", "神谷町駅"), station("神奈川県", "kamakura", "鎌倉市", "鎌倉駅")];
  const one = await stationsPage(kanto);
  expect(one.h2).toEqual(["東京都", "神奈川県"]);
  expect(one.main).toContain("鎌倉市");
  expect(one.main).toContain(`/shrines?station=${encodeURIComponent("鎌倉駅")}`);

  const two = await stationsPage([...kanto, station("京都府", "kyoto-ukyo", "京都市右京区", "嵐山駅")]);
  expect(two.h2).toEqual(["関東", "近畿"]);
  expect(two.h3).toEqual(["東京都", "神奈川県", "京都府"]);
});

it("駅から探す：都道府県を返さない古い backend でも駅を出す", async () => {
  const { main, h2 } = await stationsPage([station(undefined, "minato", "港区", "神谷町駅")]);
  expect(h2).toEqual(["そのほか"]);
  expect(main).toContain("神谷町駅");
});
