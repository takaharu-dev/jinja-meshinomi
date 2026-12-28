import { Link, useLoaderData } from "react-router";
import type { TimelineShrine } from "../types";
import Placeholder from "../components/Placeholder";
import PhotoCredits from "../components/PhotoCredits";
import TimelineEras from "../components/TimelineEras";
import TimelineNav from "../components/TimelineNav";
import { SITE_NAME } from "../constants";
import { LEADS, shrineTimelineDescription } from "../descriptions";
import { usePageMeta } from "../pageMeta";
import { shrineHref } from "../paths";
import { breadcrumbJsonLd } from "../structuredData";
import { groupByEra, type TimelineItem } from "../timeline/shrineHistory";
import "./AreasPage.css";
import "./TimelinePage.css";

const PATH = "/timeline/shrines";

/** 神社の数。神社がまだない時代は、出来事の数 */
function eraCount(items: TimelineItem[]): string {
  const shrines = items.filter((i) => i.kind === "shrine").length;
  return shrines > 0 ? `${shrines}社` : `出来事${items.length}件`;
}

/** 神社年表。神社の創建（管理画面で入れたもの）と、神社の歴史の出来事（src/timeline/shrineHistory.ts）。#102 */
export default function ShrineTimelinePage() {
  const shrines = useLoaderData() as TimelineShrine[];
  const eras = groupByEra(shrines);
  const credited = shrines.flatMap((s) => (s.image?.credit ? [s.image] : []));
  usePageMeta({
    title: "神社年表｜創建が古い順に見る神社の歴史",
    description: shrineTimelineDescription(shrines),
    type: "article",
    jsonLd: [breadcrumbJsonLd([{ name: SITE_NAME, path: "/" }, { name: "神社年表", path: PATH }])],
  });

  return (
    <article className="container tlpage">
      <div className="phead">
        <nav className="crumb" aria-label="パンくずリスト">
          <Link to="/">神社めし呑み</Link> ＞ 神社年表
        </nav>
        <h1>神社年表</h1>
        <p className="apage__lead">{LEADS.shrineTimeline}</p>
      </div>
      <TimelineNav current={PATH} />
      {shrines.length > 0 && (
        <p className="tlkey">
          <span className="tlkey__shrine">神社の創建</span>
          <span className="tlkey__event">神社をめぐる出来事</span>
        </p>
      )}

      <TimelineEras
        eras={eras.map(({ era, items }) => ({
          ...era,
          count: eraCount(items),
          body: (
            <ol className="tl">
              {items.map((i) =>
                i.kind === "event" ? (
                  <li key={i.event.title} className="tl__item tl__item--event">
                    <p className="tl__when">{i.event.when}</p>
                    <h3>{i.event.title}</h3>
                    <p className="tl__text">{i.event.text}</p>
                  </li>
                ) : (
                  <li key={i.shrine.path} className="tl__item">
                    <p className="tl__when">{i.shrine.label}</p>
                    <div className="tlshrine">
                      <div>
                        <h3>
                          <Link to={shrineHref(i.shrine)}>{i.shrine.name}</Link>
                          <small>{i.shrine.area}</small>
                        </h3>
                        {i.shrine.note && <p className="tl__text">{i.shrine.note}</p>}
                      </div>
                      {i.shrine.image && <Placeholder photo={i.shrine.image} sizes="120px" className="tlshrine__img" />}
                    </div>
                  </li>
                ),
              )}
            </ol>
          ),
        }))}
      />

      <p className="tlsource">
        創建の年は、神社に伝わる話（社伝）や公開されている資料をもとにしています。「社伝」とあるものは言い伝えの年です。諸説ある神社は、そのうちの1つを載せています。
      </p>
      {credited.length > 0 && (
        <details className="tlcredits">
          <summary>写真の出典（{credited.length}枚）</summary>
          <PhotoCredits photos={credited} />
        </details>
      )}
    </article>
  );
}
