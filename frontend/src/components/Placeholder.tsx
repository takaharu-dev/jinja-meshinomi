import type { Photo } from "../types";

/**
 * 写真の枠。photo があれば写真（Cloudflare R2 の img.jinja-meshinomi.com）を、なければ仮置きの枠を出す。
 * priority：ページの一番上のメイン写真など、すぐに見える写真は遅延読み込みしない
 */
export default function Placeholder({
  label = "写真",
  className = "",
  photo,
  priority = false,
}: {
  label?: string;
  className?: string;
  photo?: Photo | null;
  priority?: boolean;
}) {
  if (photo) {
    return (
      <img
        className={`ph ph--img ${className}`}
        src={photo.url}
        alt={photo.alt}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
      />
    );
  }
  return <div className={`ph ${className}`}>{label}</div>;
}
