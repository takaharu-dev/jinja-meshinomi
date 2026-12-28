import { afterEach, describe, expect, it, vi } from "vitest";
import { render, setApiBase } from "./entry-server";
import { sakesDescription } from "./descriptions";
import type { SakePrefecture } from "./types";

const photo = (name: string, width: number, height: number) => ({ url: `https://img.example/${name}.webp`, alt: name, credit: `${name}の撮影者`, license: "CC BY 4.0", width, height });

const prefs: SakePrefecture[] = [
  { name: "秋田県", path: "/akita", count: 3, sakes: [{ name: "新政", brewery: "新政酒造", place: "秋田県秋田市", description: [] }] },
  { name: "山口県", count: 0, sakes: [{ name: "獺祭", brewery: "獺祭", place: "山口県岩国市", description: [], image: photo("獺祭", 1280, 848) }] },
  {
    name: "奈良県", path: "/nara", count: 9,
    sakes: [{ name: "みむろ杉", brewery: "今西酒造", place: "奈良県桜井市", description: ["紹介文です。"], image: photo("みむろ杉", 1200, 1600), shrine: { id: "omiwa-jinja", path: "/nara/sakurai/omiwa-jinja", name: "大神神社" } }],
  },
];

const page = async (body: unknown, status = 200) => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));
  setApiBase("https://api.example.com");
  return render("/sakes", "https://jinja-meshinomi.com");
};

afterEach(() => {
  vi.unstubAllGlobals();
  setApiBase("");
});

describe("地酒の一覧（/sakes。#114）", () => {
  it("お酒から、都道府県の神社とゆかりの神社へ行ける", async () => {
    const { status, html, head } = await page(prefs);
    expect(status).toBe(200);
    expect(head).toContain("<title>地酒から探す｜神社めし呑み</title>");
    expect(html).toContain('<a href="/akita" data-discover="true">秋田県の神社 3件 ›</a>');
    expect(html).toContain("ゆかり：大神神社 ›");
    expect(html).toContain("紹介文です。");
    // 公開中の神社がない都道府県は、リンクを出さない
    expect(html).not.toContain("山口県の神社");
  });

  it("地方は北から並ぶ", async () => {
    const { html } = await page(prefs);
    expect([...html.matchAll(/<h[23][^>]*>(.*?)<\/h[23]>/g)].map((m) => m[1])).toEqual(["神社とゆかりのある地酒", "地方から選ぶ", "北海道・東北", "近畿", "中国・四国"]);
  });

  it("すべての写真の出典が1回ずつ出る", async () => {
    const { html } = await page(prefs);
    for (const name of ["獺祭", "みむろ杉"]) expect(html.split(`${name}の撮影者`).length - 1).toBe(1);
  });

  it("縦長の写真だけ、切り取らずに全体を出す", async () => {
    const { html } = await page(prefs);
    const tags = [...html.matchAll(/<img[^>]*>/g)].map((m) => m[0]);
    expect(tags.filter((t) => t.includes("ph--whole")).every((t) => t.includes("みむろ杉"))).toBe(true);
    expect(tags.filter((t) => t.includes("ph--whole"))).toHaveLength(2);
  });

  it("古い backend（404）や登録なしでも、エラーにせず準備中と出す", async () => {
    for (const p of [await page([]), await page({}, 404)]) {
      expect(p.status).toBe(200);
      expect(p.html).toContain("地酒は準備中です。");
    }
  });

  it("description に、ゆかりの神社があるお酒を入れる", () => {
    expect(sakesDescription(prefs)).toContain("3都道府県の地酒を紹介。みむろ杉（大神神社）");
  });
});
