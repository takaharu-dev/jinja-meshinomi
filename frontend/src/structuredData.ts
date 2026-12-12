// 構造化データ（JSON-LD）。usePageMeta の jsonLd に渡すと <head> に入る。
// 種類は schema.org の語彙（https://schema.org/）に合わせる。
import { canonicalUrl, clampText } from "./pageMeta";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./constants";
import { shrineDescription } from "./descriptions";
import type { ShrineDetail } from "./types";
import { areaHref, shrineHref, worryHref } from "./paths";

const CONTEXT = "https://schema.org";

/** トップページ：サイトそのもの */
export function websiteJsonLd(): object {
  return {
    "@context": CONTEXT,
    "@type": "WebSite",
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    description: SITE_DESCRIPTION,
    inLanguage: "ja",
  };
}

/** 神社の詳細ページ：神社（PlaceOfWorship）。写真は登録されているものだけ（仮の枠の画像は入れない） */
export function shrineJsonLd(d: ShrineDetail): object {
  const sameAs = [d.officialUrl, d.officialInstagramUrl].filter((u): u is string => !!u);
  const images = (d.images ?? []).map((p) => p.url).filter(Boolean);
  return {
    "@context": CONTEXT,
    "@type": "PlaceOfWorship",
    name: d.name,
    ...(d.kana ? { alternateName: d.kana } : {}),
    description: clampText(shrineDescription(d)),
    url: canonicalUrl(shrineHref(d)),
    ...(d.address
      ? { address: { "@type": "PostalAddress", streetAddress: d.address, addressCountry: "JP" } }
      : {}),
    ...(d.location ? { geo: { "@type": "GeoCoordinates", latitude: d.location.lat, longitude: d.location.lng } } : {}),
    ...(images.length ? { image: images } : {}),
    // 公式サイト（#78）・公式Instagram（#92）。同じ神社を指すページとして Google に伝える
    ...(sameAs.length ? { sameAs } : {}),
  };
}

/** パンくずリスト（一覧ページなど）。url は "/" から始まるパス */
export function breadcrumbJsonLd(items: { name: string; path: string }[]): object {
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: it.path === "/" ? `${SITE_URL}/` : SITE_URL + it.path,
    })),
  };
}

/** 神社の詳細ページ：パンくずリスト。画面のパンくず（神社めし呑み ＞ 悩み ＞ エリア ＞ 神社名）と同じ並び */
export function shrineBreadcrumbJsonLd(d: ShrineDetail): object {
  const items = [
    { name: SITE_NAME, url: `${SITE_URL}/` },
    { name: d.worry.label, url: canonicalUrl(worryHref(d.worry.slug)) },
    { name: d.area.label, url: SITE_URL + areaHref(d.area) },
    { name: d.name, url: canonicalUrl(shrineHref(d)) },
  ];
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.url })),
  };
}
