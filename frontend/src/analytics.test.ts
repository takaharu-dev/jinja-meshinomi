import { afterEach, expect, it, vi } from "vitest";
import { trackShindanComplete, trackShindanShrine } from "./analytics";

afterEach(() => vi.unstubAllGlobals());

it("診断の完了は、同じ答えなら1回だけ数える（#120）", () => {
  const gtag = vi.fn();
  vi.stubGlobal("gtag", gtag);
  trackShindanComplete("career", "kanto", "tokyo");
  trackShindanComplete("career", "kanto", "tokyo");
  trackShindanComplete("love", "any", "any");
  expect(gtag.mock.calls).toEqual([
    ["event", "shindan_complete", { content_type: "worry", content_id: "career" }],
    ["event", "shindan_complete", { content_type: "worry", content_id: "love" }],
  ]);
});

it("結果から開いた神社の ID を送る。タグがなくても落ちない", () => {
  expect(() => trackShindanShrine("atago")).not.toThrow();
  const gtag = vi.fn();
  vi.stubGlobal("gtag", gtag);
  trackShindanShrine("atago");
  expect(gtag).toHaveBeenCalledWith("event", "shindan_open_shrine", { content_type: "shrine", content_id: "atago" });
});
