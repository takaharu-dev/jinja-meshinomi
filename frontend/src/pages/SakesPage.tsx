import { Link, useLoaderData } from "react-router";
import type { SakePrefecture } from "../types";
import { usePageMeta } from "../pageMeta";
import { LEADS, sakesDescription } from "../descriptions";
import { breadcrumbJsonLd } from "../structuredData";
import { SITE_NAME } from "../constants";
import { groupByRegion } from "../regions";
import Accordion from "../components/Accordion";
import LocalSakes from "../components/LocalSakes";
import PhotoCredits from "../components/PhotoCredits";
import SakePhoto from "../components/SakePhoto";
import "./AreasPage.css";
import "./SakesPage.css";

/**
 * 地酒の一覧：お酒から参拝先を見つけるページ（#114）。
 * 先に神社とゆかりのある地酒を紹介文つきで、続けて全部の地酒を、地方ごとのアコーディオンで出す（#116）
 */
export default function SakesPage() {
  const prefs = useLoaderData() as SakePrefecture[];
  usePageMeta({
    title: "地酒から探す",
    description: sakesDescription(prefs),
    jsonLd: [breadcrumbJsonLd([{ name: SITE_NAME, path: "/" }, { name: "地酒から探す", path: "/sakes" }])],
  });
  const linked = prefs.flatMap((p) => p.sakes).filter((s) => s.shrine);
  const regions = groupByRegion(prefs);
  // ゆかりのある地酒の写真の出典は、上の一覧（LocalSakes）が出す
  const photos = prefs.flatMap((p) => p.sakes).flatMap((s) => (s.image && !s.shrine ? [s.image] : []));

  return (
    <div className="container apage">
      <div className="phead">
        <nav className="crumb" aria-label="パンくずリスト">
          <Link to="/">神社めし呑み</Link> ＞ 地酒から探す
        </nav>
        <h1>地酒から探す</h1>
        <p className="apage__lead">{LEADS.sakes}</p>
      </div>

      {prefs.length === 0 && <p className="empty">地酒は準備中です。</p>}

      {linked.length > 0 && (
        <section className="agroup" aria-labelledby="sake-linked">
          <h2 id="sake-linked">神社とゆかりのある地酒</h2>
          <LocalSakes sakes={linked} />
        </section>
      )}

      {regions.length > 0 && (
        <section className="agroup" aria-labelledby="sake-regions">
          <h2 id="sake-regions">地方から選ぶ</h2>
          <div className="aregions">
            {regions.map((r) => (
              <Accordion
                key={r.name}
                id={`sakes-${r.name}`}
                className="aregion"
                title={<h3>{r.name}</h3>}
                note={`${r.groups.reduce((n, p) => n + p.sakes.length, 0)}本`}
              >
                <ul className="sgrid">
                  {r.groups.flatMap((p) =>
                    p.sakes.map((s) => (
                      <li key={`${p.name}-${s.name}`} className="scard">
                        {s.image ? (
                          <SakePhoto photo={s.image} />
                        ) : (
                          <div className="ph scard__noimg" aria-hidden="true">
                            {s.name}
                          </div>
                        )}
                        <div className="scard__body">
                          <small>{s.place}</small>
                          <b>{s.name}</b>
                          <span>{s.brewery}</span>
                          {s.shrine && (
                            <Link to={s.shrine.path} className="scard__shrine">
                              {`ゆかり：${s.shrine.name} ›`}
                            </Link>
                          )}
                          {p.path && <Link to={p.path}>{`${p.name}の神社 ${p.count}件 ›`}</Link>}
                        </div>
                      </li>
                    )),
                  )}
                </ul>
              </Accordion>
            ))}
          </div>
        </section>
      )}

      {prefs.length > 0 && (
        <>
          <p className="snote">お酒は20歳になってから。車を運転する日は、おみやげにしてお楽しみください。</p>
          {photos.length > 0 && (
            <details className="scredits">
              <summary>写真の出典</summary>
              <PhotoCredits photos={photos} />
            </details>
          )}
        </>
      )}
    </div>
  );
}
