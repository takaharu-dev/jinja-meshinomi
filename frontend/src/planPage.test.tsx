import { describe, expect, it, vi } from "vitest";
import { render } from "./entry-server";
import { PLAN_CHECKOUT_URL } from "./plan";

const ORIGIN = "https://jinja-meshinomi.com";

describe("/lp/plan（#122）", () => {
  it("API を呼ばずに出し、申し込みボタンは2つとも決済リンクへ行く", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const { status, html } = await render("/lp/plan", ORIGIN);
    vi.unstubAllGlobals();
    expect(status).toBe(200);
    expect(fetch).not.toHaveBeenCalled();
    expect(html.split(`href="${PLAN_CHECKOUT_URL}"`)).toHaveLength(3);
  });

  it("価格・販売数・返金の条件と、事業者の情報を請求できることを載せる", async () => {
    const { html } = await render("/lp/plan", ORIGIN);
    for (const text of ["特定商取引法に基づく表示", "3,000円", "先着3名", "全額を返金します", "ご請求があれば遅滞なくお知らせします"]) {
      expect(html).toContain(text);
    }
  });

  it("検索結果には出さない", async () => {
    expect((await render("/lp/plan", ORIGIN)).head).toContain('<meta name="robots" content="noindex" />');
  });
});
