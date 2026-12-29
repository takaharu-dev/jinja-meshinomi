import { afterEach, expect, it, vi } from "vitest";
import { trackPlanApply, trackShindanComplete, trackShindanPlan, trackShindanShrine } from "./analytics";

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

it("参拝プランの LP を開いた・申し込みボタンを押した（#122）", () => {
  const gtag = vi.fn();
  vi.stubGlobal("gtag", gtag);
  trackShindanPlan("career");
  trackPlanApply("top");
  expect(gtag.mock.calls).toEqual([
    ["event", "shindan_open_plan", { content_type: "worry", content_id: "career" }],
    ["event", "plan_apply_click", { content_type: "button", content_id: "top" }],
  ]);
});
