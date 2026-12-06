import type { Photo } from "../types";

/** 生成AIで作った画像か（管理画面で credit に「生成AI」と入れる） */
export const isAiImage = (p: Photo) => !!p.credit?.includes("生成AI");

/**
 * 写真の出典。フリー素材（Wikimedia Commons など）は撮影者とライセンスを表示するのが使う条件なので、
 * credit のある写真だけ並べる。自分で撮った写真（credit が空）は出さない。
 */
export default function PhotoCredits({ photos, label = "写真" }: { photos: Photo[]; label?: string }) {
  const credited = photos.filter((p) => p.credit);
  if (credited.length === 0) return null;
  return (
    <ul className="pcredit">
      {credited.map((p) => (
        <li key={p.url}>
          {isAiImage(p) ? (
            <>{`イメージ画像（${p.credit}）`}</>
          ) : (
            <>
              {`${label}：${p.alt ? `${p.alt}／` : ""}`}
              {p.sourceUrl ? (
                <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer">
                  {p.credit}
                </a>
              ) : (
                p.credit
              )}
              {p.license && `（${p.license}）`}
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
