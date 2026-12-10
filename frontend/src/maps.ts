import type { Location } from "./types";

/**
 * 「Googleマップで開く」のリンク。緯度・経度があればその地点を、なければ住所で検索する
 * （Google マップの URL：https://developers.google.com/maps/documentation/urls/get-started）
 */
export function googleMapsUrl(address: string, location?: Location): string {
  const query = location ? `${location.lat},${location.lng}` : address;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** 詳細ページに埋め込む地図（iframe）の URL。API キーの要らない埋め込み用の URL を使う */
export function googleMapsEmbedUrl(location: Location, zoom = 16): string {
  const q = encodeURIComponent(`${location.lat},${location.lng}`);
  return `https://maps.google.com/maps?q=${q}&z=${zoom}&hl=ja&output=embed`;
}
