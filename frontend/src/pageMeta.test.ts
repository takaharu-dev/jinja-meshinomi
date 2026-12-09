// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { applyHeadTags, canonicalUrl, clampText, headTagsToHtml, pageHeadTags } from "./pageMeta";

describe("canonicalUrl", () => {
  it.each([
    ["/", "https://jinja-meshinomi.com/"],
    ["/shrines", "https://jinja-meshinomi.com/shrines"],
    ["/shrines/", "https://jinja-meshinomi.com/shrines"],
    ["/shrines/atago//", "https://jinja-meshinomi.com/shrines/atago"],
  ])("%s → %s", (pathname, want) => {
    expect(canonicalUrl(pathname)).toBe(want);
  });
});

describe("clampText", () => {
  it("短ければそのまま", () => expect(clampText("愛宕神社。")).toBe("愛宕神社。"));
  it("長ければ … で切る（文字数で数える）", () => {
    const out = clampText("あ".repeat(130), 120);
    expect([...out]).toHaveLength(120);
    expect(out.endsWith("…")).toBe(true);
  });
});

describe("pageHeadTags", () => {
  const find = (tags: ReturnType<typeof pageHeadTags>, key: string) =>
    tags.find((t) => (t.tag === "title" ? key === "title" : t.key === key))?.value;

  it("ページ名・説明文・canonical・OGP を出す", () => {
    const tags = pageHeadTags({ title: "愛宕神社", description: "説明", type: "article" }, "/shrines/atago/");
    expect(find(tags, "title")).toBe("愛宕神社｜神社めし呑み");
    expect(find(tags, "description")).toBe("説明");
    expect(find(tags, "canonical")).toBe("https://jinja-meshinomi.com/shrines/atago");
    expect(find(tags, "og:title")).toBe("愛宕神社｜神社めし呑み");
    expect(find(tags, "og:description")).toBe("説明");
    expect(find(tags, "og:type")).toBe("article");
    expect(find(tags, "og:url")).toBe("https://jinja-meshinomi.com/shrines/atago");
    expect(find(tags, "og:image")).toBe("https://jinja-meshinomi.com/ogp.png");
    expect(find(tags, "og:site_name")).toBe("神社めし呑み");
    expect(find(tags, "twitter:card")).toBe("summary_large_image");
    expect(find(tags, "robots")).toBeUndefined();
  });

  it("省略したらサイト名・サイトの説明文・website", () => {
    const tags = pageHeadTags({}, "/");
    expect(find(tags, "title")).toBe("神社めし呑み");
    expect(find(tags, "description")).toContain("モヤモヤした日は、神社と一杯。");
    expect(find(tags, "og:type")).toBe("website");
    expect(find(tags, "canonical")).toBe("https://jinja-meshinomi.com/");
  });

  it("noindex のページは robots を出し、canonical・og:url は出さない", () => {
    const tags = pageHeadTags({ title: "保存リスト", noindex: true }, "/saved");
    expect(find(tags, "robots")).toBe("noindex");
    expect(find(tags, "canonical")).toBeUndefined();
    expect(find(tags, "og:url")).toBeUndefined();
  });
});

describe("headTagsToHtml", () => {
  it("属性値をエスケープする", () => {
    const html = headTagsToHtml(pageHeadTags({ title: '"><script>', description: "A & B" }, "/"));
    expect(html).toContain("<title>&quot;&gt;&lt;script&gt;｜神社めし呑み</title>");
    expect(html).toContain('<meta name="description" content="A &amp; B" />');
    expect(html).not.toContain("<script>");
  });
});

describe("構造化データ（jsonLd）", () => {
  it("JSON-LD の script を出し、</script> で閉じられないようエスケープする", () => {
    const html = headTagsToHtml(pageHeadTags({ jsonLd: [{ "@type": "Thing", name: "</script><b>A & B" }] }, "/"));
    expect(html).toContain('<script type="application/ld+json">');
    expect(html).not.toContain("</script><b>");
    const json = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1] ?? "";
    expect(JSON.parse(json)).toEqual({ "@type": "Thing", name: "</script><b>A & B" });
  });

  it("noindex のページでは出さない", () => {
    const tags = pageHeadTags({ noindex: true, jsonLd: [{ "@type": "Thing" }] }, "/saved");
    expect(tags.some((t) => t.tag === "script")).toBe(false);
  });

  it("ブラウザでページを移動したら、前のページの JSON-LD を消して入れ替える", () => {
    document.head.innerHTML = '<script type="application/ld+json">{"old":true}</script>';
    applyHeadTags(pageHeadTags({ jsonLd: [{ a: 1 }, { b: 2 }] }, "/"));
    const scripts = () => [...document.head.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent);
    expect(scripts()).toEqual(['{"a":1}', '{"b":2}']);
    applyHeadTags(pageHeadTags({ title: "特集" }, "/features"));
    expect(scripts()).toEqual([]);
  });
});

describe("applyHeadTags", () => {
  it("head のタグを書き換え、無いタグは作り、要らないタグは消す", () => {
    document.head.innerHTML = '<title>old</title><meta name="description" content="old" />';
    applyHeadTags(pageHeadTags({ title: "愛宕神社", description: "説明" }, "/shrines/atago"));
    expect(document.title).toBe("愛宕神社｜神社めし呑み");
    expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1);
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute("content")).toBe("説明");
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe("https://jinja-meshinomi.com/shrines/atago");
    expect(document.head.querySelector('meta[property="og:url"]')?.getAttribute("content")).toBe("https://jinja-meshinomi.com/shrines/atago");

    applyHeadTags(pageHeadTags({ title: "ページが見つかりません", noindex: true }, "/nope"));
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
    expect(document.head.querySelector('meta[property="og:url"]')).toBeNull();
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex");

    applyHeadTags(pageHeadTags({ title: "特集" }, "/features"));
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });
});

describe("メイン画像の先読み（#69）", () => {
  it("書き出す HTML には <link rel=preload as=image fetchpriority=high> を入れる", () => {
    const html = headTagsToHtml(pageHeadTags({ title: "愛宕神社", preloadImage: { url: "https://img.example/a.webp?x=1&y=2" } }, "/tokyo/minato/atago"));
    expect(html).toContain('<link rel="preload" as="image" href="https://img.example/a.webp?x=1&amp;y=2" fetchpriority="high" />');
  });

  it("srcset がある写真は、img と同じ写真を選ぶよう imagesrcset・imagesizes も付ける", () => {
    const html = headTagsToHtml(
      pageHeadTags(
        { title: "愛宕神社", preloadImage: { url: "https://img.example/a.webp", srcset: "https://img.example/a-w480.webp 480w, https://img.example/a.webp 1600w", sizes: "100vw" } },
        "/tokyo/minato/atago",
      ),
    );
    expect(html).toContain(
      '<link rel="preload" as="image" href="https://img.example/a.webp" imagesrcset="https://img.example/a-w480.webp 480w, https://img.example/a.webp 1600w" imagesizes="100vw" fetchpriority="high" />',
    );
  });

  it("画像がないページには入れない", () => {
    expect(headTagsToHtml(pageHeadTags({ title: "特集" }, "/features"))).not.toContain('rel="preload"');
  });

  it("ブラウザでページを移ったときは head に入れない", () => {
    document.head.innerHTML = "";
    applyHeadTags(pageHeadTags({ title: "愛宕神社", preloadImage: { url: "https://img.example/a.webp" } }, "/tokyo/minato/atago"));
    expect(document.head.querySelector('link[rel="preload"]')).toBeNull();
  });
});
