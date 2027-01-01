import { Link, useLoaderData } from "react-router";
import type { FeatureDetail, FeatureSection, Photo } from "../types";
import Placeholder, { HERO_SIZES } from "../components/Placeholder";
import PhotoCredits from "../components/PhotoCredits";
import FeatureCard from "../components/FeatureCard";
import ShrineRow from "../components/list/ShrineRow";
import { usePageMeta } from "../pageMeta";
import { featureDescription } from "../descriptions";
import { SITE_NAME } from "../constants";
import { breadcrumbJsonLd } from "../structuredData";
import { shrineHref } from "../paths";
import "./FeaturesPage.css";
import "./ShrineListPage.css";

const DIFFICULTY_MAX = 3;

/** きつさ（例：★★☆）。読み上げでは「きつさ 3段階中2」 */
function Difficulty({ level }: { level: number }) {
  return (
    <span className="fstars" role="img" aria-label={`きつさ ${DIFFICULTY_MAX}段階中${level}`}>
      {"★".repeat(level)}
      {"☆".repeat(Math.max(0, DIFFICULTY_MAX - level))}
    </span>
  );
}

/** 手で選ぶ特集：神社ごとの見出し・写真・文章を、管理画面で並べた順に出す */
function Sections({ sections }: { sections: FeatureSection[] }) {
  return (
    <>
      {sections.some((s) => s.difficulty) && (
        <section aria-labelledby="f-levels" className="flevels">
          <h2 id="f-levels" className="fsec">
            きつさで選ぶ
          </h2>
          <ul>
            {sections.map((s) => (
              <li key={s.shrine.id}>
                <a href={`#${s.shrine.id}`}>{s.shrine.name}</a>
                <small>{s.shrine.area.label}</small>
                {s.difficulty ? <Difficulty level={s.difficulty} /> : <span className="fstars">―</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {sections.map((s, i) => (
        <section key={s.shrine.id} id={s.shrine.id} className="fshrine" aria-labelledby={`${s.shrine.id}-h`}>
          <h2 id={`${s.shrine.id}-h`} className="fshrine__h">
            <small>
              {i + 1}. {s.shrine.name}
            </small>
            {s.heading && <span>{s.heading}</span>}
          </h2>
          {s.shrine.image && <Placeholder photo={s.shrine.image} className="fshrine__photo" sizes="(max-width: 767px) 100vw, 760px" />}
          {s.body.map((p, n) => (
            <p key={n}>{p}</p>
          ))}
          <dl className="fshrine__info">
            {s.difficulty ? (
              <div>
                <dt>きつさ</dt>
                <dd>
                  <Difficulty level={s.difficulty} />
                </dd>
              </div>
            ) : null}
            <div>
              <dt>場所</dt>
              <dd>{s.shrine.area.label}</dd>
            </div>
            {s.shrine.access && (
              <div>
                <dt>アクセス</dt>
                <dd>{s.shrine.access}</dd>
              </div>
            )}
          </dl>
          <Link to={shrineHref(s.shrine)} className="btn btn--ghost">
            {s.shrine.name}の詳細を見る ›
          </Link>
        </section>
      ))}
    </>
  );
}

/** 記事に出した写真（同じ写真は1回だけ） */
function usedPhotos(f: FeatureDetail): Photo[] {
  const photos = [f.image, ...(f.sections ?? []).map((s) => s.shrine.image)].filter((p): p is Photo => !!p);
  return photos.filter((p, i) => photos.findIndex((q) => q.url === p.url) === i);
}

export default function FeaturePage() {
  const f = useLoaderData() as FeatureDetail;
  usePageMeta({
    title: f.title,
    description: featureDescription(f),
    type: "article",
    preloadImage: f.image && { ...f.image, sizes: HERO_SIZES },
    jsonLd: [
      breadcrumbJsonLd([
        { name: SITE_NAME, path: "/" },
        { name: "特集", path: "/features" },
        { name: f.title, path: `/features/${f.id}` },
      ]),
    ],
  });

  return (
    <article className="container fpage">
      <div className="phead">
        <nav className="crumb" aria-label="パンくずリスト">
          <Link to="/">神社めし呑み</Link> ＞ <Link to="/features">特集</Link> ＞ {f.title}
        </nav>
      </div>

      <header className="fhero">
        <Placeholder label="特集のメイン写真" photo={f.image} priority />
        <div className="fhero__cap">
          <small>FEATURE</small>
          <h1>{f.title}</h1>
          <p>{f.summary}</p>
        </div>
      </header>

      <div className="flead">
        {f.lead.split(/\n\s*\n/).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>

      {f.sections && <Sections sections={f.sections} />}
      {f.closing && f.closing.length > 0 && (
        <div className="flead">
          {f.closing.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      )}
      <PhotoCredits photos={usedPhotos(f)} />

      {!f.sections && (
        <section aria-labelledby="f-items">
          <h2 id="f-items" className="fsec">
            紹介している神社<em>{f.items.length}件</em>
          </h2>
          <ol className="fitems">
            {f.items.map((s) => (
              <li key={s.id}>
                <ShrineRow shrine={s} />
              </li>
            ))}
          </ol>
          <div className="fcta">
            <Link to={`/shrines?${f.listQuery}`} className="btn btn--ghost">
              この条件で神社一覧を見る ›
            </Link>
          </div>
        </section>
      )}

      {f.others.length > 0 && (
        <section aria-labelledby="f-others" className="fothers">
          <h2 id="f-others" className="fsec">
            ほかの特集
          </h2>
          <div className="fgrid">
            {f.others.map((o) => (
              <FeatureCard key={o.id} feature={o} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
