import { describe, expect, it } from "vitest";
import { areaHref, shrineHref, shrineListHref, worryHref } from "./paths";

describe("paths", () => {
  it("神社・悩み・エリアの URL", () => {
    expect(shrineHref({ id: "atago", path: "/tokyo/minato/atago" })).toBe("/tokyo/minato/atago");
    expect(shrineHref({ id: "atago" })).toBe("/shrines/atago");
    expect(worryHref("career")).toBe("/worries/career");
    expect(areaHref({ slug: "minato", path: "/tokyo/minato" })).toBe("/tokyo/minato");
    expect(areaHref({ slug: "minato" })).toBe("/shrines?area=minato");
  });

  const areaPathOf = (slug: string) => (slug === "minato" ? "/tokyo/minato" : undefined);
  it.each([
    ["worry=career", "/worries/career"],
    ["worry=career&k=sake&sort=popular", "/worries/career?k=sake&sort=popular"],
    ["area=minato", "/tokyo/minato"],
    ["area=minato&q=石段", `/tokyo/minato?q=${encodeURIComponent("石段")}`],
    ["area=unknown", "/shrines?area=unknown"],
    ["worry=career&area=minato", "/shrines?worry=career&area=minato"],
    ["", "/shrines"],
    ["pref=kyoto", "/kyoto"],
    ["pref=kyoto&k=goshuin", "/kyoto?k=goshuin"],
    ["pref=tokyo&area=minato", "/tokyo/minato"],
    ["pref=kyoto&worry=career", "/shrines?pref=kyoto&worry=career"],
    ["station=神谷町駅", `/shrines?station=${encodeURIComponent("神谷町駅")}`],
  ])("一覧の URL：%s → %s", (query, want) => {
    expect(shrineListHref(new URLSearchParams(query), areaPathOf)).toBe(want);
  });
});
