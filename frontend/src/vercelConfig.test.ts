import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { RouteObject } from "react-router";
import { routes } from "./router";

type Rewrite = { source: string; destination: string };
const config = JSON.parse(readFileSync(join(__dirname, "..", "vercel.json"), "utf8")) as { rewrites: Rewrite[] };
const spaSources = config.rewrites.filter((r) => r.destination === "/spa.html").map((r) => r.source);

/** ルーターに書いたパス（"/" から始まる形）をすべて集める */
function routePaths(list: RouteObject[], parent = ""): string[] {
  return list.flatMap((r) => {
    const here = r.path === undefined ? parent : `${parent.replace(/\/$/, "")}/${r.path}`;
    return [...(r.path !== undefined ? [here] : []), ...(r.children ? routePaths(r.children, here || parent) : [])];
  });
}

describe("vercel.json の SPA rewrite（#66）", () => {
  it("すべての URL を spa.html に回す rewrite がない（ソフト404にしない）", () => {
    expect(spaSources.some((s) => s.includes("(.*)") || s.includes(":path*"))).toBe(false);
  });

  it("パラメータ付きのルートは、ビルド後に増えたページのために spa.html に回す（旧 URL は backend の 301）", () => {
    // /:pref（都道府県の一覧。#82）は回さない。1段の URL をすべて spa.html に回すと、打ち間違いの URL まで
    // ソフト404になるため。都道府県のページは sitemap に載るので書き出され、増えたページも毎日の作り直しで書き出される
    const dynamic = routePaths(routes).filter((p) => p.includes(":") && p !== "/shrines/:id" && p !== "/:pref");
    expect(dynamic.length).toBeGreaterThan(0);
    for (const p of dynamic) expect(spaSources).toContain(p);
  });

  it("都道府県の一覧（/:pref）は spa.html に回さない（#82）", () => {
    expect(spaSources).not.toContain("/:pref");
  });

  it("神社の旧 URL（/shrines/:id）は backend の 301 に回す（#67）", () => {
    const legacy = config.rewrites.find((r) => r.source === "/shrines/:id");
    expect(legacy?.destination).toMatch(/\/api\/legacy\/shrines\/:id$/);
  });

  it("保存リスト（書き出さないページ）は spa.html に回す", () => {
    expect(spaSources).toContain("/saved");
  });
});
