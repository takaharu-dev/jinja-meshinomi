import { describe, expect, it } from "vitest";
import { REGIONS, groupByRegion } from "./regions";

describe("groupByRegion（#100）", () => {
  it("47都道府県がちょうど1回ずつ、どこかの地方に入っている", () => {
    const all = REGIONS.flatMap((r) => r.prefectures);
    expect(all).toHaveLength(47);
    expect(new Set(all).size).toBe(47);
  });

  it("地方の順に分け、空の地方は返さない", () => {
    const got = groupByRegion([{ name: "東京都" }, { name: "北海道" }, { name: "埼玉県" }]);
    expect(got.map((r) => r.name)).toEqual(["北海道・東北", "関東"]);
    expect(got[1].groups.map((g) => g.name)).toEqual(["東京都", "埼玉県"]);
  });

  it("知らない名前は「その他」にまとめ、消さない", () => {
    const got = groupByRegion([{ name: "東京都" }, { name: "海外" }]);
    expect(got.at(-1)).toEqual({ name: "その他", groups: [{ name: "海外" }] });
  });
});
