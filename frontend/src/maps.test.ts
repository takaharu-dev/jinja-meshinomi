import { describe, expect, it } from "vitest";
import { googleMapsEmbedUrl, googleMapsUrl } from "./maps";

describe("googleMapsUrl", () => {
  it("緯度・経度があればその地点を開く", () => {
    expect(googleMapsUrl("東京都港区愛宕1-5-3", { lat: 35.664918, lng: 139.748543 })).toBe(
      "https://www.google.com/maps/search/?api=1&query=35.664918%2C139.748543",
    );
  });

  it("なければ住所で検索する", () => {
    expect(googleMapsUrl("東京都港区愛宕1-5-3")).toBe(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("東京都港区愛宕1-5-3")}`,
    );
  });
});

describe("googleMapsEmbedUrl", () => {
  it("緯度・経度にピンを立てた埋め込みの URL", () => {
    expect(googleMapsEmbedUrl({ lat: 35.664918, lng: 139.748543 })).toBe(
      "https://maps.google.com/maps?q=35.664918%2C139.748543&z=16&hl=ja&output=embed",
    );
  });
});
