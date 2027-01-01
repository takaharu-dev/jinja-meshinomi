import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { Link, useLoaderData } from "react-router";
import type { Deity, InfoRow, ShrineDetail } from "../types";
import Placeholder, { HERO_SIZES } from "../components/Placeholder";
import LocalSakes from "../components/LocalSakes";
import PhotoCredits from "../components/PhotoCredits";
import SaveButton from "../components/SaveButton";
import { usePageMeta } from "../pageMeta";
import { shrineDescription } from "../descriptions";
import { googleMapsEmbedUrl, googleMapsUrl } from "../maps";
import { shrineBreadcrumbJsonLd, shrineJsonLd } from "../structuredData";
import "./ShrineDetailPage.css";
import { areaHref, shrineHref, worryHref } from "../paths";

const TABS = [
  { id: "d-info", label: "神社の情報" },
  { id: "d-shops", label: "参拝後のお店" },
  { id: "d-sake", label: "地酒・御神酒" },
  { id: "d-access", label: "アクセス" },
  { id: "d-reel", label: "リール" },
];

export default function ShrineDetailPage() {
  const d = useLoaderData() as ShrineDetail;
  usePageMeta({
    title: d.name,
    description: shrineDescription(d),
    type: "article",
    jsonLd: [shrineJsonLd(d), shrineBreadcrumbJsonLd(d)],
    preloadImage: d.images?.[0] && { ...d.images[0], sizes: HERO_SIZES },
  });
  // 関連する神社へ移動したときにタブの状態などをリセットする
  return <Detail key={d.id} d={d} />;
}

/** 値が入っていない行は出さない */
function visibleRows(rows: InfoRow[]): InfoRow[] {
  return rows.filter((r) => r.value?.trim());
}

function Table({
  rows,
  deities,
  officialUrl,
  officialInstagramUrl,
}: {
  rows: InfoRow[];
  deities?: Deity[];
  officialUrl?: string;
  officialInstagramUrl?: string;
}) {
  const shown = visibleRows(rows);
  if (shown.length === 0 && !officialUrl && !officialInstagramUrl) return null;
  return (
    <table className="tbl">
      <tbody>
        {shown.map((r) => (
          <tr key={r.label}>
            <th scope="row">{r.label}</th>
            <td>{r.label === "ご祭神" && deities?.length ? <DeityLinks deities={deities} /> : r.value}</td>
          </tr>
        ))}
        {officialUrl && (
          <tr>
            <th scope="row">公式サイト</th>
            <td>
              <a href={officialUrl} target="_blank" rel="noopener">
                {siteLabel(officialUrl)}
              </a>
            </td>
          </tr>
        )}
        {officialInstagramUrl && (
          <tr>
            <th scope="row">公式Instagram</th>
            <td>
              <a href={officialInstagramUrl} target="_blank" rel="noopener">
                {instagramLabel(officialInstagramUrl)}
              </a>
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

/** 公式Instagram のリンクの文字（@アカウント名）。読めなければ URL のまま（#92） */
function instagramLabel(url: string): string {
  try {
    const name = new URL(url).pathname.replace(/^\/+|\/+$/g, "");
    return name ? `@${name}` : url;
  } catch {
    return url;
  }
}

/** 公式サイトのリンクの文字。URL のホスト名（www. は外す）。読めなければ URL のまま */
function siteLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** ご祭神。祭神ページがある神様はリンクにする */
function DeityLinks({ deities }: { deities: Deity[] }) {
  return (
    <>
      {deities.map((g, i) => {
        const label = g.kana ? `${g.name}（${g.kana}）` : g.name;
        return (
          <span key={g.name}>
            {i > 0 && "・"}
            {g.slug ? <Link to={`/deities/${g.slug}`}>{label}</Link> : label}
          </span>
        );
      })}
    </>
  );
}

/** 見えているセクションに合わせてタブを切り替える */
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting);
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ids]);
  return [active, setActive] as const;
}

function Detail({ d }: { d: ShrineDetail }) {
  // データが入っていないブロックは出さない（タブからも外す）
  const images = d.images ?? [];
  const info = visibleRows(d.info);
  const shops = d.shops ?? [];
  const sake = visibleRows(d.sake ?? []);
  const localSakes = d.localSakes ?? [];
  const shown: Record<string, boolean> = {
    "d-info": info.length > 0 || !!d.officialUrl || !!d.officialInstagramUrl,
    "d-shops": shops.length > 0,
    "d-sake": sake.length > 0 || localSakes.length > 0,
    "d-access": true,
    "d-reel": !!d.reelUrl,
  };
  const tabs = TABS.filter((t) => shown[t.id]);
  const tabKey = tabs.map((t) => t.id).join(",");
  const tabIds = useMemo(() => tabKey.split(","), [tabKey]);
  const [active, setActive] = useActiveSection(tabIds);
  const mapUrl = googleMapsUrl(d.address, d.location);

  const jump = (id: string) => (e: MouseEvent) => {
    e.preventDefault();
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <article className="dpage">
      <div className="container phead">
        <nav className="crumb" aria-label="パンくずリスト">
          <Link to="/">神社めし呑み</Link> ＞ <Link to={worryHref(d.worry.slug)}>{d.worry.label}</Link> ＞{" "}
          <Link to={areaHref(d.area)}>{d.area.label}</Link> ＞ {d.name}
        </nav>
        <div className="dtitle">
          <div>
            <div className="dtags">
              {d.groups?.map((g) => (
                <span key={`group-${g.slug}`} className="tag tag--group">
                  {g.label}
                </span>
              ))}
              {d.tags.map((t) => (
                <span key={t} className="tag">
                  {t}
                </span>
              ))}
            </div>
            <h1>
              {d.name}
              <small>
                {d.kana}｜{d.address.match(/^東京都\S+?[区市]/)?.[0] ?? d.area.label}
              </small>
            </h1>
            <p className="dcatch">{d.catch}</p>
          </div>
          <SaveButton id={d.id} name={d.name} variant="full" className="btn btn--ghost dtitle__save" />
        </div>
      </div>

      <nav className="dtabs" aria-label="このページの内容">
        <div className="container">
          {tabs.map((t) => (
            <a key={t.id} href={`#${t.id}`} aria-current={active === t.id ? "true" : undefined} onClick={jump(t.id)}>
              {t.label}
            </a>
          ))}
        </div>
      </nav>

      <div className="container dbody">
        <div className="dmain">
          {images.length > 0 && (
            <div className="gal">
              <Placeholder photo={images[0]} className="gal__big" priority />
              {images.length > 1 && (
                <div className="gal__th">
                  {images.slice(1, 6).map((p) => (
                    <Placeholder key={p.url} photo={p} />
                  ))}
                </div>
              )}
            </div>
          )}
          <PhotoCredits photos={images.slice(0, 6)} />

          {d.days.length > 0 && (
            <section>
              <h2 className="st">こんな日に行きたい</h2>
              <ul className="days">
                {d.days.map((day) => (
                  <li key={day}>{day}</li>
                ))}
              </ul>
            </section>
          )}

          {shown["d-info"] && (
            <section id="d-info">
              <h2 className="st">神社の情報</h2>
              <Table rows={info} deities={d.deities} officialUrl={d.officialUrl} officialInstagramUrl={d.officialInstagramUrl} />
            </section>
          )}

          {shown["d-shops"] && (
            <section id="d-shops">
              <h2 className="st">参拝のあとは、この一杯</h2>
              <div className="shops">
                {shops.map((s, i) => (
                  <div key={i} className="shop">
                    <Placeholder label="お店の写真" photo={s.image} />
                    <div>
                      <b>{s.name}</b>
                      <Table
                        rows={[
                          { label: "ジャンル", value: s.genre },
                          { label: "神社から", value: s.distance },
                          { label: "予算", value: s.budget },
                          { label: "おすすめ", value: s.recommend },
                        ]}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <PhotoCredits photos={shops.flatMap((s) => (s.image ? [s.image] : []))} />
            </section>
          )}

          {shown["d-sake"] && (
            <section id="d-sake">
              <h2 className="st">地酒・御神酒</h2>
              <Table rows={sake} />
              <LocalSakes sakes={localSakes} shrineId={d.id} />
            </section>
          )}

          <section id="d-access">
            <h2 className="st">アクセス</h2>
            <Table
              rows={[
                { label: "住所", value: d.address },
                { label: "最寄り駅", value: d.stations },
              ]}
            />
            {d.location ? (
              <div className="map map--embed">
                <iframe
                  title={`${d.name}の地図`}
                  src={googleMapsEmbedUrl(d.location)}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
                <a href={mapUrl} target="_blank" rel="noopener noreferrer">
                  Googleマップで開く
                </a>
              </div>
            ) : (
              <a className="map" href={mapUrl} target="_blank" rel="noopener noreferrer">
                <Placeholder label="地図（Googleマップで開く）" />
              </a>
            )}
          </section>

          {d.reelUrl && (
            <section id="d-reel" className="dreel">
              <h2 className="st">リール</h2>
              <p>参拝の雰囲気と帰りの一杯は、Instagramのリールで見られます。</p>
              <a className="btn" href={d.reelUrl} target="_blank" rel="noopener noreferrer">
                リールで雰囲気を見る
              </a>
            </section>
          )}
        </div>

        <aside className="dside">
          <div className="abox">
            <b>{d.name}</b>
            <small>{[d.stations, d.area.label].filter(Boolean).join("｜")}</small>
            {d.reelUrl && (
              <a className="btn" href={d.reelUrl} target="_blank" rel="noopener noreferrer">
                リールで雰囲気を見る
              </a>
            )}
            <SaveButton id={d.id} name={d.name} variant="full" className="btn btn--ghost" />
          </div>
          {d.related.length > 0 && (
            <div className="rel">
              <h2>この神社を見た人はこんな神社も見ています</h2>
              {d.related.map((r) => (
                <Link key={r.id} to={shrineHref(r)}>
                  <Placeholder label="" photo={r.image} />
                  <span>
                    <b>{r.name}</b>
                    <small>{r.area}</small>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* スマホ：下に固定 */}
      <div className="dbar">
        <SaveButton id={d.id} name={d.name} className="btn btn--ghost" />
        {d.reelUrl && (
          <a className="btn" href={d.reelUrl} target="_blank" rel="noopener noreferrer">
            リールで雰囲気を見る
          </a>
        )}
      </div>
    </article>
  );
}
