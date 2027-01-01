import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { render, setApiBase } from "./entry-server";
import SaveButton from "./components/SaveButton";
import { SavedProvider } from "./saved";

const ORIGIN = "https://jinja-meshinomi.com";

afterEach(() => {
  vi.unstubAllGlobals();
  setApiBase("");
});

describe("render", () => {
  it("本文とヘッダー・フッターのリンクが HTML に入る", async () => {
    const page = await render("/about", ORIGIN);
    expect(page.status).toBe(200);
    expect(page.html).toContain("<h1");
    expect(page.html).toContain('href="/shrines"');
  });

  it("title・description・canonical・OGP を head に入れる（#root には入れない）", async () => {
    const page = await render("/about", ORIGIN);
    expect(page.head).toContain("<title>このサイトについて｜神社めし呑み</title>");
    expect(page.head).toContain('<meta name="description" content="神社めし呑みは、');
    expect(page.head).toContain('<link rel="canonical" href="https://jinja-meshinomi.com/about" />');
    expect(page.head).toContain('<meta property="og:image" content="https://jinja-meshinomi.com/ogp.png" />');
    expect(page.head).toContain('<script>window.__prerenderedUrl="/about";');
    expect(page.html).not.toContain("<title");
    expect(page.html).not.toContain("<meta");
  });

  it("loader のデータを API から取り、hydrationData に入れる", async () => {
    const fetch = vi.fn(async (_url: string) => new Response(JSON.stringify([]), { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    setApiBase("https://api.example.com/");

    const page = await render("/logs", ORIGIN);
    expect(page.status).toBe(200);
    expect(fetch.mock.calls[0][0]).toBe("https://api.example.com/api/logs");
    expect(Object.values(page.hydrationData.loaderData ?? {})).toContainEqual([]);
  });

  it("API が 404 なら 404", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 404 })));
    const page = await render("/shrines/nope", ORIGIN);
    expect(page.status).toBe(404);
  });

  it("神社の旧 URL（/shrines/{id}）と、都道府県・市区町村が違う URL は正しい URL へ移す（#67）", async () => {
    const detail = { id: "hie", path: "/tokyo/chiyoda/hie" };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(detail), { status: 200 })));
    await expect(render("/shrines/hie", ORIGIN)).rejects.toThrow("リダイレクトされた（301）");
    await expect(render("/tokyo/minato/hie", ORIGIN)).rejects.toThrow("リダイレクトされた（301）");
  });

  describe("特集の記事（#128）", () => {
    const shrine = { id: "oiwa", path: "/ibaraki/hitachi/oiwa", name: "御岩神社", worry: { slug: "health", label: "健康" }, area: { slug: "hitachi", label: "日立市" }, stations: "", access: "バス停から徒歩1分", benefit: "", catch: "", afterVisit: "", goshuin: false, image: { url: "https://img.example.com/oiwa.webp", alt: "御岩神社", credit: "撮影者A", license: "CC BY 4.0" } };
    const base = { id: "tozan", title: "登山みたいに行く神社", summary: "概要", lead: "一段落目\n\n二段落目", listQuery: "", items: [shrine], others: [] };
    const stub = (body: object) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })));

    it("手で選ぶ特集は、神社ごとの見出し・文章・きつさ・締めを HTML に入れる", async () => {
      stub({ ...base, metaDescription: "説明文", sections: [{ shrine, heading: "自然界の中へ", body: ["絶妙に暗い。"], difficulty: 2 }], closing: ["帰りの一杯まで。"] });
      const page = await render("/features/tozan", ORIGIN);
      expect(page.status).toBe(200);
      for (const text of ["<p>一段落目</p><p>二段落目</p>", "自然界の中へ", "絶妙に暗い。", "きつさで選ぶ", "きつさ 3段階中2", "帰りの一杯まで。", "撮影者A", 'href="/ibaraki/hitachi/oiwa"']) expect(page.html).toContain(text);
      expect(page.html).not.toContain("この条件で神社一覧を見る");
      expect(page.head).toContain('<meta name="description" content="説明文" />');
    });

    it("きつさを入れていなければ、比べる表は出さない", async () => {
      stub({ ...base, sections: [{ shrine, body: [] }] });
      expect((await render("/features/tozan", ORIGIN)).html).not.toContain("きつさ");
    });

    it("自由に書いた特集は、書いた順に本文を出し、見出しから目次を作る（#130）", async () => {
      const text = (t: string) => [{ text: t }];
      stub({
        ...base, lead: "", article: [
          { type: "paragraph", text: [{ text: "はじめに" }, { text: "太字", bold: true }, { text: "公式", href: "https://example.com/" }] },
          { type: "heading", level: 2, text: text("見出しA") },
          { type: "photo", photo: { url: "https://img.example.com/a.webp", alt: "参道", credit: "撮影者B" } },
          { type: "shrine", shrine },
          { type: "heading", level: 2, text: text("見出しB") },
          { type: "levels", levels: [{ shrine, difficulty: 2 }] },
          { type: "list", items: [text("項目")] },
          { type: "sake", sake: { name: "霧筑波", brewery: "浦里酒造店", place: "茨城県つくば市", description: [] } },
          { type: "future-block" },
        ],
      });
      const page = await render("/features/tozan", ORIGIN);
      expect(page.status).toBe(200);
      for (const t of ["<strong>太字</strong>", 'href="https://example.com/"', '<a href="#s-1">見出しA</a>', '<h2 id="s-1">', "<figcaption>参道</figcaption>", 'href="/ibaraki/hitachi/oiwa"', "きつさ 3段階中2", "<li><span>項目</span></li>", "霧筑波", "撮影者A", "撮影者B"]) expect(page.html).toContain(t);
      expect(page.html.indexOf("はじめに")).toBeLessThan(page.html.indexOf('aria-label="目次"'));
      expect(page.html).not.toContain("紹介している神社");
      expect(page.head).toContain("登山みたいに行く神社。概要");
    });

    it("条件の特集は、これまでどおり神社の一覧を出す", async () => {
      stub({ ...base, listQuery: "worry=health" });
      const page = await render("/features/tozan", ORIGIN);
      expect(page.html).toContain("紹介している神社");
      expect(page.html).toContain("この条件で神社一覧を見る");
    });
  });

  describe("悩み別・エリア別の一覧ページ（#68）", () => {
    const list = (worry?: string, area?: string) => ({
      total: 1, q: "", station: "", sort: "new",
      items: [{ id: "atago", path: "/tokyo/minato/atago", name: "愛宕神社", worry: { slug: "career", label: "仕事・出世" }, area: { slug: "minato", label: "港区", path: "/tokyo/minato" }, stations: "", access: "", benefit: "", catch: "", afterVisit: "", goshuin: false }],
      filters: {
        worry: [{ slug: "career", label: "仕事・出世", count: 1, selected: worry === "career" }],
        area: [{ slug: "minato", label: "港区", path: "/tokyo/minato", count: 1, selected: area === "minato" }],
        kodawari: [],
      },
    });
    const stub = (body: object) => {
      const fetch = vi.fn(async (_url: string) => new Response(JSON.stringify(body), { status: 200 }));
      vi.stubGlobal("fetch", fetch);
      return fetch;
    };
    const breadcrumb = (head: string) =>
      [...head.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((b) => b["@type"] === "BreadcrumbList");

    it("/worries/{悩み}：自分を canonical にし、パンくずを出す", async () => {
      const fetch = stub(list("career"));
      const page = await render("/worries/career", ORIGIN);
      expect(page.status).toBe(200);
      expect(fetch.mock.calls[0][0]).toContain("worry=career");
      expect(page.head).toContain('<link rel="canonical" href="https://jinja-meshinomi.com/worries/career" />');
      expect(page.html).toContain("仕事・出世で行きたい神社と参拝後のお店");
      expect(breadcrumb(page.head).itemListElement.map((i: { item: string }) => i.item)).toEqual([
        "https://jinja-meshinomi.com/",
        "https://jinja-meshinomi.com/shrines",
        "https://jinja-meshinomi.com/worries/career",
      ]);
    });

    it("/{都道府県}/{市区町村}：pref・city で取得し、自分を canonical にする", async () => {
      const fetch = stub(list(undefined, "minato"));
      const page = await render("/tokyo/minato", ORIGIN);
      expect(page.status).toBe(200);
      expect(fetch.mock.calls[0][0]).toContain("pref=tokyo&city=minato");
      expect(page.head).toContain('<link rel="canonical" href="https://jinja-meshinomi.com/tokyo/minato" />');
      expect(page.html).toContain("港区の神社と参拝後のお店");
      expect(page.html).toContain('href="/areas"');
      expect(breadcrumb(page.head).itemListElement.map((i: { name: string }) => i.name)).toEqual(["神社めし呑み", "エリアから探す", "港区"]);
    });

    it("/{都道府県}/{市区町村}：パンくずのエリアの上に都道府県を挟む（#82）", async () => {
      stub({ ...list(undefined, "minato"), prefecture: { slug: "tokyo", label: "東京都", path: "/tokyo" } });
      const page = await render("/tokyo/minato", ORIGIN);
      expect(page.html).toContain('href="/tokyo"');
      expect(breadcrumb(page.head).itemListElement.map((i: { name: string }) => i.name)).toEqual(["神社めし呑み", "エリアから探す", "東京都", "港区"]);
    });

    it("/{都道府県}：pref だけで取得し、見出し・canonical・パンくずを出す（#82）", async () => {
      const fetch = stub({ ...list(), prefecture: { slug: "tokyo", label: "東京都", path: "/tokyo" } });
      const page = await render("/tokyo", ORIGIN);
      expect(page.status).toBe(200);
      expect(fetch.mock.calls[0][0]).toContain("pref=tokyo");
      expect(fetch.mock.calls[0][0]).not.toContain("city=");
      expect(page.head).toContain('<link rel="canonical" href="https://jinja-meshinomi.com/tokyo" />');
      expect(page.html).toContain("東京都の神社と参拝後のお店");
      expect(breadcrumb(page.head).itemListElement.map((i: { item: string }) => i.item)).toEqual([
        "https://jinja-meshinomi.com/",
        "https://jinja-meshinomi.com/areas",
        "https://jinja-meshinomi.com/tokyo",
      ]);
    });

    it("存在しない都道府県（backend が都道府県を返さない）は 404（#82）", async () => {
      stub(list());
      expect((await render("/nowhere", ORIGIN)).status).toBe(404);
    });

    it("存在しない悩み・エリアは 404", async () => {
      stub(list());
      expect((await render("/worries/nope", ORIGIN)).status).toBe(404);
      expect((await render("/tokyo/nope", ORIGIN)).status).toBe(404);
    });

    it("/shrines?worry=… と /shrines?area=… は一覧ページへ移す。/shrines はそのまま", async () => {
      stub(list("career"));
      await expect(render("/shrines?worry=career&sort=popular", ORIGIN)).rejects.toThrow("リダイレクトされた（301）");
      stub(list(undefined, "minato"));
      await expect(render("/shrines?area=minato", ORIGIN)).rejects.toThrow("リダイレクトされた（301）");
      stub({ ...list(), prefecture: { slug: "tokyo", label: "東京都", path: "/tokyo" } });
      await expect(render("/shrines?pref=tokyo", ORIGIN)).rejects.toThrow("リダイレクトされた（301）");
      stub(list());
      expect((await render("/shrines?pref=nowhere", ORIGIN)).status).toBe(200);
      const page = await render("/shrines", ORIGIN);
      expect(page.status).toBe(200);
      expect(page.head).not.toContain("BreadcrumbList");
    });
  });

  it("公式サイトがあれば、神社の情報にリンクを出し、構造化データの sameAs に入れる（#78）", async () => {
    const detail = {
      id: "atago", path: "/tokyo/minato/atago", prefecture: { slug: "tokyo", label: "東京都" }, name: "愛宕神社", kana: "",
      worry: { slug: "career", label: "仕事・出世" }, area: { slug: "minato", label: "港区" },
      groups: [], deities: [], tags: [], catch: "", stations: "", address: "", officialUrl: "https://www.atago-jinja.com/",
      mainPhoto: "", thumbs: [], images: [], days: [], info: [], shops: [], sake: [], related: [], instagramUrl: "",
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(detail), { status: 200 })));

    const page = await render("/tokyo/minato/atago", ORIGIN);
    // ご利益などが空でも、公式サイトがあれば「神社の情報」を出す
    expect(page.html).toContain("神社の情報");
    expect(page.html).toContain('<a href="https://www.atago-jinja.com/" target="_blank" rel="noopener">atago-jinja.com</a>');
    const ld = [...page.head.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    expect(ld[0].sameAs).toEqual(["https://www.atago-jinja.com/"]);
  });

  it("お店の写真があれば出し、なければ仮の枠を出す（#132）", async () => {
    const shop = { name: "水軍", genre: "海鮮", distance: "徒歩5分", budget: "1,000円〜", recommend: "海鮮丼" };
    const detail = {
      id: "onokoro", path: "/hyogo/minamiawaji/onokoro", prefecture: { slug: "hyogo", label: "兵庫県" }, name: "おのころ神社", kana: "",
      worry: { slug: "love", label: "恋愛・縁結び" }, area: { slug: "minamiawaji", label: "南あわじ市" },
      groups: [], deities: [], tags: [], catch: "", stations: "", address: "",
      mainPhoto: "", thumbs: [], images: [], days: [], info: [], sake: [], related: [], instagramUrl: "",
      shops: [
        { ...shop, image: { url: "https://img.example.test/photos/suigun.webp", alt: "水軍の海鮮丼", credit: "Example Author", license: "CC0" } },
        { ...shop, name: "写真のない店" },
      ],
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(detail), { status: 200 })));

    const page = await render("/hyogo/minamiawaji/onokoro", ORIGIN);
    expect(page.html).toContain('src="https://img.example.test/photos/suigun.webp"');
    expect(page.html).toContain('alt="水軍の海鮮丼"');
    expect(page.html).toContain("Example Author");
    expect(page.html.match(/お店の写真/g)?.length).toBe(1);
  });

  it("公式Instagram があれば、神社の情報にリンクを出し、sameAs に入れる（#92）", async () => {
    const detail = {
      id: "atago", path: "/tokyo/minato/atago", prefecture: { slug: "tokyo", label: "東京都" }, name: "愛宕神社", kana: "",
      worry: { slug: "career", label: "仕事・出世" }, area: { slug: "minato", label: "港区" },
      groups: [], deities: [], tags: [], catch: "", stations: "", address: "",
      officialUrl: "https://www.atago-jinja.com/", officialInstagramUrl: "https://www.instagram.com/atagojinja/",
      mainPhoto: "", thumbs: [], images: [], days: [], info: [], shops: [], sake: [], related: [],
      instagramUrl: "https://www.instagram.com/jinja_meshinomi/",
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(detail), { status: 200 })));

    const page = await render("/tokyo/minato/atago", ORIGIN);
    expect(page.html).toContain('<th scope="row">公式Instagram</th>');
    expect(page.html).toContain('<a href="https://www.instagram.com/atagojinja/" target="_blank" rel="noopener">@atagojinja</a>');
    expect(page.html).not.toContain("<iframe");
    const ld = [...page.head.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    expect(ld[0].sameAs).toEqual(["https://www.atago-jinja.com/", "https://www.instagram.com/atagojinja/"]);
  });

  it("リールが登録されている神社だけ、リールの欄・タブ・ボタンを出し、そのリールへリンクする", async () => {
    const base = {
      id: "atago", path: "/tokyo/minato/atago", prefecture: { slug: "tokyo", label: "東京都" }, name: "愛宕神社", kana: "",
      worry: { slug: "career", label: "仕事・出世" }, area: { slug: "minato", label: "港区" },
      groups: [], deities: [], tags: [], catch: "", stations: "", address: "",
      mainPhoto: "", thumbs: [], images: [], days: [], info: [], shops: [], sake: [], related: [],
      instagramUrl: "https://www.instagram.com/jinja_meshinomi/",
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(base), { status: 200 })));
    let page = await render("/tokyo/minato/atago", ORIGIN);
    expect(page.html).not.toContain("リール");

    const reel = "https://www.instagram.com/reel/DAbCdEfGh12/";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ...base, reelUrl: reel }), { status: 200 })));
    page = await render("/tokyo/minato/atago", ORIGIN);
    expect(page.html).toContain('href="#d-reel"');
    expect(page.html.match(new RegExp(`href="${reel}"`, "g"))?.length).toBe(3);
  });

  it("公式サイトがない神社には、リンクも sameAs も出さない", async () => {
    const detail = {
      id: "hie", path: "/tokyo/chiyoda/hie", prefecture: { slug: "tokyo", label: "東京都" }, name: "日枝神社", kana: "",
      worry: { slug: "career", label: "仕事・出世" }, area: { slug: "chiyoda", label: "千代田区" },
      groups: [], deities: [], tags: [], catch: "", stations: "", address: "",
      mainPhoto: "", thumbs: [], images: [], days: [], info: [{ label: "ご利益", value: "仕事運" }], shops: [], sake: [], related: [], instagramUrl: "",
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(detail), { status: 200 })));

    const page = await render("/tokyo/chiyoda/hie", ORIGIN);
    expect(page.html).not.toContain("公式サイト</th>");
    expect(page.head).not.toContain("sameAs");
  });

  it("神社の詳細に、くくりのタグとご祭神が入る", async () => {
    const detail = {
      id: "hie", path: "/tokyo/chiyoda/hie", prefecture: { slug: "tokyo", label: "東京都" }, name: "日枝神社", kana: "ひえじんじゃ",
      worry: { slug: "career", label: "仕事・出世" }, area: { slug: "chiyoda", label: "千代田区" },
      groups: [{ slug: "tokyo-jissha", label: "東京十社" }],
      deities: [{ name: "大山咋神", kana: "おおやまくいのかみ" }],
      tags: ["仕事・出世"], catch: "山王さん", stations: "溜池山王駅", address: "東京都千代田区永田町2-10-5",
      mainPhoto: "メイン写真", thumbs: [], images: [], days: [],
      info: [{ label: "ご利益", value: "仕事運" }, { label: "ご祭神", value: "大山咋神（おおやまくいのかみ）" }],
      shops: [], sake: [], related: [], instagramUrl: "https://www.instagram.com/jinja_meshinomi/",
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(detail), { status: 200 })));

    const page = await render("/tokyo/chiyoda/hie", ORIGIN);
    expect(page.status).toBe(200);
    expect(page.html).toContain('<span class="tag tag--group">東京十社</span>');
    expect(page.html).toContain("大山咋神（おおやまくいのかみ）");
  });

  it("神社の詳細の head に、神社とパンくずの構造化データ（JSON-LD）が入る（#root には入れない）", async () => {
    const detail = {
      id: "hie", path: "/tokyo/chiyoda/hie", prefecture: { slug: "tokyo", label: "東京都" }, name: "日枝神社", kana: "ひえじんじゃ",
      worry: { slug: "career", label: "仕事・出世" }, area: { slug: "chiyoda", label: "千代田区" },
      groups: [], deities: [], tags: [], catch: "山王さん", stations: "溜池山王駅", address: "東京都千代田区永田町2-10-5",
      mainPhoto: "", thumbs: [], images: [{ url: "https://img.example/hie.webp", alt: "山王鳥居" }], days: [],
      info: [{ label: "ご利益", value: "仕事運" }], shops: [], sake: [], related: [], instagramUrl: "",
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(detail), { status: 200 })));

    const page = await render("/tokyo/chiyoda/hie", ORIGIN);
    const blocks = [...page.head.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    expect(blocks.map((b) => b["@type"])).toEqual(["PlaceOfWorship", "BreadcrumbList"]);
    expect(blocks[0]).toMatchObject({
      name: "日枝神社",
      alternateName: "ひえじんじゃ",
      url: "https://jinja-meshinomi.com/tokyo/chiyoda/hie",
      address: { "@type": "PostalAddress", streetAddress: "東京都千代田区永田町2-10-5", addressCountry: "JP" },
      image: ["https://img.example/hie.webp"],
    });
    expect(blocks[1].itemListElement.map((i: { name: string }) => i.name)).toEqual(["神社めし呑み", "仕事・出世", "千代田区", "日枝神社"]);
    // メイン写真は head で先読みし、img も優先して読み込む（#69）
    expect(page.head).toContain('<link rel="preload" as="image" href="https://img.example/hie.webp" fetchpriority="high" />');
    expect(page.html).toMatch(/<img[^>]*fetchPriority="high"|<img[^>]*fetchpriority="high"/);
    expect(page.html).not.toContain("application/ld+json");
  });

  it("緯度・経度があれば地図を埋め込み、構造化データに位置を入れる。なければ「Googleマップで開く」の枠（#80）", async () => {
    const base = {
      id: "atago", path: "/tokyo/minato/atago", prefecture: { slug: "tokyo", label: "東京都" }, name: "愛宕神社", kana: "",
      worry: { slug: "career", label: "仕事・出世" }, area: { slug: "minato", label: "港区" },
      groups: [], deities: [], tags: [], catch: "", stations: "", address: "東京都港区愛宕1-5-3", mainPhoto: "", thumbs: [], days: [],
      images: [], info: [], shops: [], sake: [], related: [], instagramUrl: "",
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ...base, location: { lat: 35.664918, lng: 139.748543 } }), { status: 200 })));
    let page = await render("/tokyo/minato/atago", ORIGIN);
    expect(page.html).toContain('<iframe title="愛宕神社の地図" src="https://maps.google.com/maps?q=35.664918%2C139.748543&amp;z=16&amp;hl=ja&amp;output=embed"');
    expect(page.html).toContain('href="https://www.google.com/maps/search/?api=1&amp;query=35.664918%2C139.748543"');
    const blocks = [...page.head.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    expect(blocks[0].geo).toEqual({ "@type": "GeoCoordinates", latitude: 35.664918, longitude: 139.748543 });

    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(base), { status: 200 })));
    page = await render("/tokyo/minato/atago", ORIGIN);
    expect(page.html).not.toContain("<iframe");
    expect(page.html).toContain("地図（Googleマップで開く）");
  });

  it("写真に srcset があれば、img と先読みのタグに縮めた写真と枠の大きさを入れる（#69）", async () => {
    const srcset = "https://img.example/hie-w480.webp 480w, https://img.example/hie-w960.webp 960w, https://img.example/hie.webp 1600w";
    const detail = {
      id: "hie", path: "/tokyo/chiyoda/hie", prefecture: { slug: "tokyo", label: "東京都" }, name: "日枝神社", kana: "",
      worry: { slug: "career", label: "仕事・出世" }, area: { slug: "chiyoda", label: "千代田区" },
      groups: [], deities: [], tags: [], catch: "", stations: "", address: "", mainPhoto: "", thumbs: [], days: [],
      images: [{ url: "https://img.example/hie.webp", alt: "山王鳥居", width: 1600, height: 1200, srcset }],
      info: [], shops: [], sake: [], related: [], instagramUrl: "",
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(detail), { status: 200 })));

    const page = await render("/tokyo/chiyoda/hie", ORIGIN);
    expect(page.html).toContain(`srcSet="${srcset}"`);
    expect(page.html).toContain('sizes="(max-width: 767px) 100vw, 800px"');
    expect(page.html).toContain('width="1600" height="1200"');
    expect(page.head).toContain(`imagesrcset="${srcset}" imagesizes="(max-width: 767px) 100vw, 800px"`);
  });

  it("神様のページにパンくずの構造化データを出す", async () => {
    const detail = { slug: "hondawakenomikoto", name: "誉田別命", kana: "ほんだわけのみこと", items: [], others: [] };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(detail), { status: 200 })));
    const page = await render("/deities/hondawakenomikoto", ORIGIN);
    const blocks = [...page.head.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    expect(blocks.map((b) => b["@type"])).toEqual(["BreadcrumbList"]);
    expect(blocks[0].itemListElement.map((i: { item: string }) => i.item)).toEqual([
      "https://jinja-meshinomi.com/",
      "https://jinja-meshinomi.com/deities",
      "https://jinja-meshinomi.com/deities/hondawakenomikoto",
    ]);
  });

  it("一覧で「参拝のあとは」が空なら、その行を出さない", async () => {
    const item = { id: "atago", path: "/tokyo/minato/atago", name: "愛宕神社", worry: { slug: "career", label: "仕事・出世" }, area: { slug: "minato", label: "港区", path: "/tokyo/minato" }, stations: "", access: "", benefit: "", catch: "", goshuin: false };
    const list = { items: [{ ...item, afterVisit: "" }, { ...item, id: "hie", path: "/tokyo/chiyoda/hie", name: "日枝神社", afterVisit: "赤坂で軽く一杯" }], total: 2, q: "", station: "", sort: "new", filters: { worry: [], area: [], kodawari: [] } };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(list), { status: 200 })));
    const page = await render("/shrines", ORIGIN);
    expect(page.html.match(/参拝のあとは/g)?.length).toBe(1);
    expect(page.html).toContain("赤坂で軽く一杯");
  });

  it("TOP：特集と参拝記録がまだないときは、その枠を出さない（#98）", async () => {
    const top = { worries: [], popular: [], mainFeature: { id: "", title: "", summary: "" }, subFeatures: [], areaGroups: [], recentLogs: [], instagramUser: "jinja_meshinomi" };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(top), { status: 200 })));
    const page = await render("/", ORIGIN);
    expect(page.status).toBe(200);
    expect(page.html).not.toContain("特集のメイン写真");
    expect(page.html).not.toContain("最近の参拝記録");
    expect(page.html).not.toContain("tb-two");
  });

  it("TOP：特集と参拝記録があれば、どちらも出す（#98）", async () => {
    const shrine = { id: "atago", path: "/tokyo/minato/atago", name: "愛宕神社" };
    const top = { worries: [], popular: [], mainFeature: { id: "work", title: "仕事でモヤモヤした日に行きたい神社", summary: "" }, subFeatures: [], areaGroups: [], recentLogs: [{ id: "l1", date: "2026-12-01", title: "愛宕神社へ", worry: "仕事", shrine }], instagramUser: "jinja_meshinomi" };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(top), { status: 200 })));
    const page = await render("/", ORIGIN);
    expect(page.html).toContain("仕事でモヤモヤした日に行きたい神社");
    expect(page.html).toContain("最近の参拝記録");
    expect(page.html).toContain("tb-two");
  });

  it("TOP：エリアから探すは地方ごとのアコーディオンで、閉じていてもリンクは HTML に入る（#100）", async () => {
    const areaGroups = [
      { name: "東京都", path: "/tokyo", count: 3, areas: [{ slug: "minato", label: "港区", path: "/tokyo/minato" }] },
      { name: "埼玉県", path: "/saitama", count: 2, areas: [] },
      { name: "京都府", path: "/kyoto", count: 1, areas: [] },
    ];
    const top = { worries: [], popular: [], mainFeature: { id: "", title: "", summary: "" }, subFeatures: [], areaGroups, recentLogs: [], instagramUser: "jinja_meshinomi" };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(top), { status: 200 })));
    const page = await render("/", ORIGIN);
    expect(page.html.match(/<details class="tb-region">/g)?.length).toBe(2);
    expect(page.html).toMatch(/<summary><span>関東<\/span><small>5社<\/small><\/summary>/);
    expect(page.html).toMatch(/<summary><span>近畿<\/span><small>1社<\/small><\/summary>/);
    expect(page.html).not.toContain("北海道・東北");
    expect(page.html).toContain('href="/tokyo/minato"');
  });

  it("ページが見つからないときは構造化データを出さない", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 404 })));
    const page = await render("/shrines/nope", ORIGIN);
    expect(page.head).not.toContain("application/ld+json");
  });

  it("神社の詳細で、データが入っていないブロックと行は出さない（タブからも外す）", async () => {
    const detail = {
      id: "koami", path: "/tokyo/chuo/koami", prefecture: { slug: "tokyo", label: "東京都" }, name: "小網神社", kana: "こあみじんじゃ",
      worry: { slug: "money", label: "金運" }, area: { slug: "chuo", label: "中央区" },
      groups: [], deities: [], tags: [], catch: "", stations: "", address: "東京都中央区日本橋小網町16-23",
      mainPhoto: "メイン写真", thumbs: ["境内"], images: [], days: [],
      info: [{ label: "ご利益", value: "金運" }, { label: "参拝時間", value: "" }],
      shops: [], sake: [],
      related: [{ id: "hie", path: "/tokyo/chiyoda/hie", name: "日枝神社", area: "千代田区", image: { url: "https://img.example/hie.webp", alt: "日枝神社" } }],
      instagramUrl: "",
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(detail), { status: 200 })));

    const page = await render("/tokyo/chuo/koami", ORIGIN);
    expect(page.status).toBe(200);
    expect(page.html).toContain('id="d-info"');
    expect(page.html).not.toContain('id="d-shops"');
    expect(page.html).not.toContain('id="d-sake"');
    expect(page.html).not.toContain('href="#d-shops"');
    expect(page.html).not.toContain("参拝時間");
    expect(page.html).not.toContain("最寄り駅");
    expect(page.html).not.toContain("メイン写真");
    expect(page.html).toContain('src="https://img.example/hie.webp"');
    expect(page.html).toContain('href="/tokyo/chiyoda/hie"');
  });

  it("path を返さない古い backend のときは、旧 URL のまま詳細を出す（#67）", async () => {
    const detail = {
      id: "hie", name: "日枝神社", kana: "", worry: { slug: "career", label: "仕事・出世" }, area: { slug: "chiyoda", label: "千代田区" },
      groups: [], deities: [], tags: [], catch: "", stations: "", address: "", mainPhoto: "", thumbs: [], images: [], days: [],
      info: [], shops: [], sake: [], related: [], instagramUrl: "",
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(detail), { status: 200 })));
    const page = await render("/shrines/hie", ORIGIN);
    expect(page.status).toBe(200);
    expect(page.head).toContain('<link rel="canonical" href="https://jinja-meshinomi.com/shrines/hie" />');
  });

  it("ご祭神は祭神ページへのリンクになり、祭神ページは神社の一覧を出す", async () => {
    const shrine = {
      id: "hie", path: "/tokyo/chiyoda/hie", prefecture: { slug: "tokyo", label: "東京都" }, name: "日枝神社", kana: "ひえじんじゃ",
      worry: { slug: "career", label: "仕事・出世" }, area: { slug: "chiyoda", label: "千代田区" },
      groups: [], deities: [{ name: "大山咋神", kana: "おおやまくいのかみ", slug: "ooyamakuinokami" }],
      tags: [], catch: "", stations: "", address: "東京都千代田区永田町2-10-5",
      mainPhoto: "", thumbs: [], images: [], days: [],
      info: [{ label: "ご祭神", value: "大山咋神（おおやまくいのかみ）" }],
      shops: [], sake: [], related: [], instagramUrl: "",
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(shrine), { status: 200 })));
    let page = await render("/tokyo/chiyoda/hie", ORIGIN);
    expect(page.html).toContain('href="/deities/ooyamakuinokami"');

    const deity = {
      slug: "ooyamakuinokami", name: "大山咋神", kana: "おおやまくいのかみ",
      summary: "山の神", aliases: ["山末之大主神"], description: ["比叡山の神"], myth: [],
      worries: [{ slug: "career", label: "仕事・出世" }],
      images: [{ url: "https://img.example/a.webp", alt: "大山咋神", credit: "生成AIで作成" }],
      gallery: [{ url: "https://img.example/hie.webp", alt: "山王鳥居", credit: "Example Author", license: "CC BY-SA 4.0", sourceUrl: "https://commons.wikimedia.org/wiki/File:Hie.jpg", shrine: { id: "hie", path: "/tokyo/chiyoda/hie", name: "日枝神社", area: "千代田区" } }],
      items: [{ id: "hie", path: "/tokyo/chiyoda/hie", name: "日枝神社", worry: shrine.worry, area: shrine.area, stations: "", access: "", benefit: "", catch: "", afterVisit: "", goshuin: false }],
      others: [],
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(deity), { status: 200 })));
    page = await render("/deities/ooyamakuinokami", ORIGIN);
    expect(page.status).toBe(200);
    expect(page.html).toContain("大山咋神を祀る神社");
    expect(page.html).toContain("日枝神社");
    expect(page.head).toContain("<title>大山咋神｜どんな神様？祀る神社｜神社めし呑み</title>");
    expect(page.html).toContain("イメージ画像（生成AIで作成）");
    expect(page.html).toContain('href="/worries/career"');
    expect(page.html).toContain("別名：山末之大主神");
    expect(page.html).toContain("（CC BY-SA 4.0）");
  });

  const urakasumi = {
    name: "浦霞", brewery: "佐浦", place: "宮城県塩竈市", description: [],
    image: { url: "https://img.example/u.webp", alt: "浦霞の蔵元、佐浦", credit: "Suikotei", license: "CC BY 4.0", sourceUrl: "https://commons.wikimedia.org/wiki/File:Saura.jpg" },
    shrine: { id: "shiogama-jinja", path: "/miyagi/shiogama/shiogama-jinja", name: "鹽竈神社", note: "御神酒の蔵元。" },
  };

  it("神社のページに産地の地酒を出す。ゆかりの神社なら「この神社とのつながり」、ほかの神社ならリンク", async () => {
    const detail = (id: string) => ({
      id, path: `/miyagi/shiogama/${id}`, prefecture: { slug: "miyagi", label: "宮城県" }, name: "神社", kana: "",
      worry: { slug: "career", label: "仕事・出世" }, area: { slug: "shiogama", label: "塩竈市" },
      tags: [], catch: "", stations: "", address: "", mainPhoto: "", thumbs: [], images: [], days: [],
      info: [], shops: [], sake: [], localSakes: [urakasumi], related: [], instagramUrl: "",
    });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(detail("shiogama-jinja")), { status: 200 })));
    let page = await render("/miyagi/shiogama/shiogama-jinja", ORIGIN);
    expect(page.html).toContain('id="d-sake"');
    expect(page.html).toContain("宮城県塩竈市の地酒");
    expect(page.html).toContain("この神社とのつながり：御神酒の蔵元。");
    expect(page.html).toContain("（CC BY 4.0）");

    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(detail("other")), { status: 200 })));
    page = await render("/miyagi/shiogama/other", ORIGIN);
    expect(page.html).toContain('href="/miyagi/shiogama/shiogama-jinja"');
    expect(page.html).toContain("（御神酒の蔵元）");
  });

  it("都道府県のページに地酒を出す。登録がなければ欄ごと出さない", async () => {
    const list = (sakes?: unknown[]) => ({
      prefecture: { slug: "miyagi", label: "宮城県", path: "/miyagi" }, total: 0, items: [],
      filters: { worry: [], prefecture: [{ slug: "miyagi", label: "宮城県", count: 0, selected: true }], area: [], kodawari: [] },
      q: "", station: "", sort: "new", sakes,
    });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(list([urakasumi])), { status: 200 })));
    let page = await render("/miyagi", ORIGIN);
    expect(page.status).toBe(200);
    expect(page.html).toContain("宮城県の地酒");
    expect(page.html).toContain("蔵元：");

    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(list()), { status: 200 })));
    page = await render("/miyagi", ORIGIN);
    expect(page.html).not.toContain("の地酒</h2>");
  });

  it("祭神ページは、後から足した項目のない古い API の返事でも描画できる", async () => {
    const old = { slug: "ooyamakuinokami", name: "大山咋神", items: [], others: [] };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(old), { status: 200 })));
    const page = await render("/deities/ooyamakuinokami", ORIGIN);
    expect(page.status).toBe(200);
    expect(page.html).toContain("<h1>大山咋神</h1>");
  });

  it("API が落ちていたら 500（ビルドを止める）", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 502 })));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const page = await render("/logs", ORIGIN);
    expect(page.status).toBe(500);
  });
});

describe("SavedProvider", () => {
  it("サーバー側では保存していない状態で描画する（localStorage を読まない）", () => {
    const getItem = vi.fn(() => '["atago"]');
    vi.stubGlobal("localStorage", { getItem, setItem: vi.fn() });
    const html = renderToString(
      <SavedProvider>
        <SaveButton id="atago" name="愛宕神社" />
      </SavedProvider>,
    );
    expect(html).toContain("♡ 保存");
    expect(getItem).not.toHaveBeenCalled();
  });
});
