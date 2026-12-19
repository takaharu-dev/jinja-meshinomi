import { Link, useLoaderData } from "react-router";
import type { DeityCount } from "../types";
import Placeholder from "../components/Placeholder";
import PhotoCredits from "../components/PhotoCredits";
import TimelineNav from "../components/TimelineNav";
import { SITE_NAME } from "../constants";
import { LEADS } from "../descriptions";
import { usePageMeta } from "../pageMeta";
import { breadcrumbJsonLd } from "../structuredData";
import { DEITY_CHAPTERS } from "../timeline/deityTimeline";
import "./AreasPage.css";
import "./TimelinePage.css";

const PATH = "/timeline/deities";

/** 神様年表。神話の流れと、神様として祀られた人。内容は src/timeline/deityTimeline.ts（#102） */
export default function DeityTimelinePage() {
  const deities = useLoaderData() as DeityCount[];
  const bySlug = new Map(deities.map((d) => [d.slug, d]));
  const used = new Set(DEITY_CHAPTERS.flatMap((c) => c.events.flatMap((e) => e.deities.map(([slug]) => slug))));
  const photos = deities.flatMap((d) => (used.has(d.slug) && d.image ? [d.image] : []));
  usePageMeta({
    title: "神様年表｜日本神話の流れと神様になった人たち",
    description: LEADS.deityTimeline,
    type: "article",
    jsonLd: [breadcrumbJsonLd([{ name: SITE_NAME, path: "/" }, { name: "神様年表", path: PATH }])],
  });

  return (
    <article className="container tlpage">
      <div className="phead">
        <nav className="crumb" aria-label="パンくずリスト">
          <Link to="/">神社めし呑み</Link> ＞ 神様年表
        </nav>
        <h1>神様年表</h1>
        <p className="apage__lead">{LEADS.deityTimeline}</p>
      </div>
      <TimelineNav current={PATH} sections={[...DEITY_CHAPTERS]} />

      {DEITY_CHAPTERS.map((c) => (
        <section key={c.id} id={c.id} className="tlera" aria-labelledby={`${c.id}-h`}>
          <h2 id={`${c.id}-h`}>{c.title}</h2>
          {c.note && <p className="tlera__note">{c.note}</p>}
          <ol className="tl">
            {c.events.map((e) => (
              <li key={e.title} className="tl__item">
                {e.when && <p className="tl__when">{e.when}</p>}
                <h3>{e.title}</h3>
                <p className="tl__text">{e.text}</p>
                {e.deities.length > 0 && (
                  <ul className="tldeities" aria-label="登場する神様">
                    {e.deities.map(([slug, name]) => {
                      const d = bySlug.get(slug);
                      return (
                        <li key={slug}>
                          {d ? (
                            <Link to={`/deities/${d.slug}`}>
                              {d.image && <Placeholder photo={{ ...d.image, alt: "" }} sizes="36px" />}
                              {d.name}
                            </Link>
                          ) : (
                            <span>{name}</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </section>
      ))}

      <p className="tlsource">
        神話の順番は『古事記』を軸に、『日本書紀』などの話を補ってまとめています。書物や地域によって、話の内容や神様の名前は異なります。人物の年は没年や主な出来事の年です。
      </p>
      <PhotoCredits photos={photos} />
    </article>
  );
}
