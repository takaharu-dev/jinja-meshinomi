import { Link, useLoaderData } from "react-router";
import type { DeityDetail } from "../types";
import Placeholder, { HERO_SIZES } from "../components/Placeholder";
import PhotoCredits from "../components/PhotoCredits";
import ShrineRow from "../components/list/ShrineRow";
import { usePageMeta } from "../pageMeta";
import { deityDescription } from "../descriptions";
import { breadcrumbJsonLd } from "../structuredData";
import { SITE_NAME } from "../constants";
import "./AreasPage.css";
import "./DeitiesPage.css";
import "./FeaturesPage.css";
import "./ShrineListPage.css";
import { shrineHref, worryHref } from "../paths";

export default function DeityPage() {
  const data = useLoaderData() as DeityDetail;
  // 本番の backend がまだ古いと、後から足した項目がない（書き出しは本番の API を読む）
  const d = {
    ...data,
    aliases: data.aliases ?? [],
    description: data.description ?? [],
    myth: data.myth ?? [],
    worries: data.worries ?? [],
    images: data.images ?? [],
    gallery: data.gallery ?? [],
  };
  // 神様の画像がなければ、祀っている神社の写真をメインにする
  const main = d.images[0] ?? d.gallery[0] ?? null;
  usePageMeta({
    title: `${d.name}｜どんな神様？祀る神社`,
    description: deityDescription(d),
    type: "article",
    // 画面のパンくず（神社めし呑み ＞ 神様から探す ＞ 神様の名前）と同じ並び
    jsonLd: [
      breadcrumbJsonLd([
        { name: SITE_NAME, path: "/" },
        { name: "神様から探す", path: "/deities" },
        { name: d.name, path: `/deities/${encodeURIComponent(d.slug)}` },
      ]),
    ],
    preloadImage: main && { ...main, sizes: HERO_SIZES },
  });

  return (
    <article className="container fpage">
      <div className="phead">
        <nav className="crumb" aria-label="パンくずリスト">
          <Link to="/">神社めし呑み</Link> ＞ <Link to="/deities">神様から探す</Link> ＞ {d.name}
        </nav>
      </div>

      <header className="dhero">
        <div>
          <Placeholder photo={main} label={d.name} className="dhero__img" priority />
          {main && <PhotoCredits photos={[main]} />}
        </div>
        <div>
          <h1>{d.name}</h1>
          {d.kana && <p className="dhero__kana">{d.kana}</p>}
          {d.aliases.length > 0 && <p className="dhero__aliases">{`別名：${d.aliases.join("・")}`}</p>}
          {d.summary && <p className="dhero__summary">{d.summary}</p>}
          {d.worries.length > 0 && (
            <div className="dhero__worries" aria-label="ご利益">
              {d.worries.map((w) => (
                <Link key={w.slug} to={worryHref(w.slug)} className="tag">
                  {w.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      </header>

      {d.gallery.length > 0 && (
        <section aria-labelledby="d-gallery" className="dsec">
          <h2 id="d-gallery" className="fsec">
            {`${d.name}を祀る神社の写真`}
          </h2>
          <ul className="dgallery">
            {d.gallery.map((p) => (
              <li key={p.url}>
                <Link to={shrineHref(p.shrine)}>
                  <Placeholder photo={p} />
                  <span className="dgallery__name">{p.shrine.name}</span>
                </Link>
              </li>
            ))}
          </ul>
          <PhotoCredits photos={d.gallery} />
        </section>
      )}

      {d.description.length > 0 && (
        <section aria-labelledby="d-about" className="dtext">
          <h2 id="d-about" className="fsec">
            どんな神様？
          </h2>
          {d.description.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </section>
      )}

      {d.myth.length > 0 && (
        <section aria-labelledby="d-myth" className="dtext">
          <h2 id="d-myth" className="fsec">
            神話・伝承
          </h2>
          {d.myth.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </section>
      )}

      <section aria-labelledby="d-items">
        <h2 id="d-items" className="fsec">
          {`${d.name}を祀る神社`}
          <em>{`${d.items.length}件`}</em>
        </h2>
        <ol className="fitems">
          {d.items.map((s) => (
            <li key={s.id}>
              <ShrineRow shrine={s} />
            </li>
          ))}
        </ol>
      </section>

      {d.others.length > 0 && (
        <section aria-labelledby="d-others" className="fothers">
          <h2 id="d-others" className="fsec">
            一緒に祀られていることが多い神様
          </h2>
          <ul className="agrid">
            {d.others.map((o) => (
              <li key={o.slug}>
                <Link to={`/deities/${o.slug}`} className="acard">
                  <b>{o.name}</b>
                  <span>›</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
