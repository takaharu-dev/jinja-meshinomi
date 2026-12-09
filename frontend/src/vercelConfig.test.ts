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

  it("パラメータ付きのルートは、ビルド後に増えたページのために spa.html に回す", () => {
    const dynamic = routePaths(routes).filter((p) => p.includes(":"));
    expect(dynamic.length).toBeGreaterThan(0);
    for (const p of dynamic) expect(spaSources).toContain(p);
  });

  it("保存リスト（書き出さないページ）は spa.html に回す", () => {
    expect(spaSources).toContain("/saved");
  });
});
