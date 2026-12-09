import type { Photo } from "../types";

/** ページの一番上に大きく出る写真（priority）の sizes。スマホは画面の幅いっぱい、PC は本文の幅（最大 800px 前後） */
export const HERO_SIZES = "(max-width: 767px) 100vw, 800px";

/** 一覧のサムネイルなどの sizes（既定）。スマホは画面の半分、PC は 320px 前後 */
export const THUMB_SIZES = "(max-width: 767px) 50vw, 320px";

/**
 * 写真の枠。photo があれば写真（Cloudflare R2 の img.jinja-meshinomi.com）を、なければ仮置きの枠を出す。
 * priority：ページの一番上のメイン写真など、すぐに見える写真は遅延読み込みせず、優先して読み込む（fetchpriority="high"。#69）
 * 写真に srcset（幅を縮めた写真）があれば、sizes に合わせてブラウザが小さい写真を選ぶ。
 * 幅・高さが分かる写真は width・height を付け、読み込む前から枠の大きさを決めておく（表示のずれを防ぐ）
 */
export default function Placeholder({
  label = "写真",
  className = "",
  photo,
  priority = false,
  sizes,
}: {
  label?: string;
  className?: string;
  photo?: Photo | null;
  priority?: boolean;
  /** 写真が表示される幅（img の sizes）。省略すると priority なら HERO_SIZES、それ以外は THUMB_SIZES */
  sizes?: string;
}) {
  if (photo) {
    return (
      <img
        className={`ph ph--img ${className}`}
        src={photo.url}
        srcSet={photo.srcset || undefined}
        sizes={photo.srcset ? (sizes ?? (priority ? HERO_SIZES : THUMB_SIZES)) : undefined}
        width={photo.width || undefined}
        height={photo.height || undefined}
        alt={photo.alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
      />
    );
  }
  return <div className={`ph ${className}`}>{label}</div>;
}
