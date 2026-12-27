// ページごとの <title>・description・canonical・OGP・構造化データ（JSON-LD）。
// ブラウザでは document.head を書き換え、ビルド時の描画では HeadCollector に集めて HTML の <head> に入れる。
import { createContext, useContext, useEffect } from "react";
import { useLocation } from "react-router";
import { OGP_IMAGE, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./constants";

export type PageMeta = {
  /** ページ名（サイト名は自動で付ける）。省略するとサイト名だけ */
  title?: string;
  /** 省略するとサイトの説明文 */
  description?: string;
  /** 詳細ページ（神社・特集・参拝記録）は article、それ以外は website */
  type?: "website" | "article";
  /** 検索結果に出さない（保存リスト・神社診断・404） */
  noindex?: boolean;
  /** noindex のとき、ページ内のリンクもたどらせない（神社診断） */
  nofollow?: boolean;
  /** 構造化データ（JSON-LD）。作り方は src/structuredData.ts。noindex のページでは出さない */
  jsonLd?: object[];
  /**
   * ページの一番上に大きく出る写真（LCP になる写真）。書き出した HTML の <head> で先に読み込ませる。#69
   * srcset があれば img と同じ写真を選ぶように imagesrcset・imagesizes も付ける（違う写真を2回読み込まないため）。
   * ブラウザでページを移ったときは、もう HTML を読み込み終わっているので何もしない
   */
  preloadImage?: { url: string; srcset?: string; sizes?: string } | null;
};

/** <head> に入れるタグ。name / property の meta、rel の link、title、構造化データの script */
export type HeadTag =
  | { tag: "title"; value: string }
  | { tag: "meta"; attr: "name" | "property"; key: string; value: string }
  | { tag: "link"; key: "canonical"; value: string }
  | { tag: "link"; key: "preload"; value: string; srcset?: string; sizes?: string }
  | { tag: "script"; key: "ld+json"; value: string };

/** JSON-LD の文字列。<script> の中に置くので、</script> などで閉じられないよう < > & をエスケープする */
export function jsonLdString(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

const DESCRIPTION_MAX = 120;

/** description は長すぎると検索結果で切られるので、DESCRIPTION_MAX 文字で切る */
export function clampText(text: string, max = DESCRIPTION_MAX): string {
  const chars = [...text.replace(/\s+/g, " ").trim()];
  return chars.length <= max ? chars.join("") : `${chars.slice(0, max - 1).join("")}…`;
}

/**
 * canonical の URL。クエリは付けない（/shrines?worry=career → /shrines）、末尾のスラッシュは外す。
 * 悩み別・エリア別の一覧は /worries/career・/tokyo/minato のパスがあり、そちらが canonical になる（#68）。
 */
export function canonicalUrl(pathname: string): string {
  const path = pathname.replace(/\/+$/, "") || "/";
  return SITE_URL + (path === "/" ? "/" : path);
}

/** ページの情報から <head> のタグを組み立てる。notFound のページは canonical・og:url を出さない */
export function pageHeadTags(meta: PageMeta, pathname: string): HeadTag[] {
  const title = meta.title ? `${meta.title}｜${SITE_NAME}` : SITE_NAME;
  const description = clampText(meta.description || SITE_DESCRIPTION);
  const url = meta.noindex ? undefined : canonicalUrl(pathname);
  const tags: HeadTag[] = [
    { tag: "title", value: title },
    { tag: "meta", attr: "name", key: "description", value: description },
  ];
  if (meta.noindex) tags.push({ tag: "meta", attr: "name", key: "robots", value: meta.nofollow ? "noindex, nofollow" : "noindex" });
  if (url) tags.push({ tag: "link", key: "canonical", value: url });
  tags.push(
    { tag: "meta", attr: "property", key: "og:title", value: title },
    { tag: "meta", attr: "property", key: "og:description", value: description },
    { tag: "meta", attr: "property", key: "og:type", value: meta.type ?? "website" },
    ...(url ? [{ tag: "meta", attr: "property", key: "og:url", value: url } as HeadTag] : []),
    { tag: "meta", attr: "property", key: "og:image", value: OGP_IMAGE },
    { tag: "meta", attr: "property", key: "og:site_name", value: SITE_NAME },
    { tag: "meta", attr: "name", key: "twitter:card", value: "summary_large_image" },
  );
  if (!meta.noindex) {
    for (const data of meta.jsonLd ?? []) tags.push({ tag: "script", key: "ld+json", value: jsonLdString(data) });
  }
  const img = meta.preloadImage;
  if (img?.url) {
    tags.push({
      tag: "link",
      key: "preload",
      value: img.url,
      ...(img.srcset ? { srcset: img.srcset, sizes: img.sizes } : {}),
    });
  }
  return tags;
}

const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** ビルド時の描画用：タグを HTML の文字列にする */
export function headTagsToHtml(tags: HeadTag[]): string {
  return tags
    .map((t) =>
      t.tag === "title"
        ? `<title>${escapeAttr(t.value)}</title>`
        : t.tag === "script"
          ? `<script type="application/ld+json">${t.value}</script>`
          : t.tag === "link" && t.key === "preload"
          ? `<link rel="preload" as="image" href="${escapeAttr(t.value)}"` +
            (t.srcset ? ` imagesrcset="${escapeAttr(t.srcset)}"` : "") +
            (t.srcset && t.sizes ? ` imagesizes="${escapeAttr(t.sizes)}"` : "") +
            ` fetchpriority="high" />`
          : t.tag === "link"
          ? `<link rel="${t.key}" href="${escapeAttr(t.value)}" />`
          : `<meta ${t.attr}="${t.key}" content="${escapeAttr(t.value)}" />`,
    )
    .join("\n    ");
}

// ページによって出したり出さなかったりするタグ（無いときは消す）
const OPTIONAL: { selector: string; key: string }[] = [
  { selector: 'meta[name="robots"]', key: "robots" },
  { selector: 'link[rel="canonical"]', key: "canonical" },
  { selector: 'meta[property="og:url"]', key: "og:url" },
];

/** ブラウザ用：document.head をタグのとおりに書き換える */
export function applyHeadTags(tags: HeadTag[], doc: Document = document) {
  // 構造化データはページごとに数が変わるので、いったん全部消して入れ直す
  const ldScripts = tags.filter((t) => t.tag === "script");
  const current = [...doc.head.querySelectorAll('script[type="application/ld+json"]')];
  if (current.map((el) => el.textContent).join("\n") !== ldScripts.map((t) => t.value).join("\n")) {
    current.forEach((el) => el.remove());
    for (const t of ldScripts) {
      const el = doc.createElement("script");
      el.setAttribute("type", "application/ld+json");
      el.textContent = t.value;
      doc.head.appendChild(el);
    }
  }
  for (const t of tags) {
    if (t.tag === "script") continue;
    // 画像の先読みは書き出した HTML だけで使う（ブラウザでページを移ったときは入れない）
    if (t.tag === "link" && t.key === "preload") continue;
    if (t.tag === "title") {
      doc.title = t.value;
      continue;
    }
    const selector = t.tag === "link" ? `link[rel="${t.key}"]` : `meta[${t.attr}="${t.key}"]`;
    let el = doc.head.querySelector(selector);
    if (!el) {
      el = doc.createElement(t.tag);
      el.setAttribute(t.tag === "link" ? "rel" : t.attr, t.key);
      doc.head.appendChild(el);
    }
    el.setAttribute(t.tag === "link" ? "href" : "content", t.value);
  }
  for (const o of OPTIONAL) {
    if (!tags.some((t) => t.tag !== "title" && t.key === o.key)) doc.head.querySelector(o.selector)?.remove();
  }
}

/** ビルド時の描画で、ページが出したタグを受け取る入れ物 */
export type HeadCollector = { tags?: HeadTag[] };
export const HeadCollectorContext = createContext<HeadCollector | null>(null);

/** 各ページで呼ぶ。ページ名・説明文などを <head> に反映する */
export function usePageMeta(meta: PageMeta) {
  const collector = useContext(HeadCollectorContext);
  const { pathname } = useLocation();
  const tags = pageHeadTags(meta, pathname);
  // ビルド時（renderToString）は effect が動かないので、描画中に渡す
  if (collector) collector.tags = tags;
  const key = JSON.stringify(tags);
  useEffect(() => {
    applyHeadTags(JSON.parse(key) as HeadTag[]);
  }, [key]);
}
