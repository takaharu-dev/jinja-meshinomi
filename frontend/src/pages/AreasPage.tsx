import { Link, useLoaderData } from "react-router";
import type { AreaGroupCount } from "../types";
import { usePageMeta } from "../pageMeta";
import { LEADS, areasDescription } from "../descriptions";
import { groupByRegion } from "../regions";
import Accordion from "../components/Accordion";
import "./AreasPage.css";
import { areaHref } from "../paths";

/** エリアから探す：地方 > 都道府県 > 市区町村 の順に開いて選ぶ（#116） */
export default function AreasPage() {
  const groups = useLoaderData() as AreaGroupCount[];
  usePageMeta({ title: "エリアから探す", description: areasDescription(groups) });

  return (
    <div className="container apage">
      <div className="phead">
        <nav className="crumb" aria-label="パンくずリスト">
          <Link to="/">神社めし呑み</Link> ＞ エリアから探す
        </nav>
        <h1>エリアから探す</h1>
        <p className="apage__lead">{LEADS.areas}</p>
      </div>

      <div className="aregions">
        {groupByRegion(groups).map((r) => (
          <Accordion
            key={r.name}
            id={`areas-${r.name}`}
            className="aregion"
            title={<h2>{r.name}</h2>}
            note={`${r.groups.reduce((n, g) => n + (g.count ?? 0), 0)}件`}
          >
            <div className="aprefs">
              {r.groups.map((g) => (
                <Accordion key={g.name} id={`areas-${g.name}`} className="apref" title={<h3>{g.name}</h3>} note={`${g.count ?? 0}件`}>
                  <div className="apref__body">
                    {g.path && (g.count ?? 0) > 0 && (
                      <Link to={g.path} className="apref__all">
                        {`${g.name}の神社をすべて見る（${g.count}件）›`}
                      </Link>
                    )}
                    <ul className="agrid">
                      {g.areas.map((a) => (
                        <li key={a.slug}>
                          {a.count > 0 ? (
                            <Link to={areaHref(a)} className="acard">
                              <b>{a.label}</b>
                              <span>{a.count}件 ›</span>
                            </Link>
                          ) : (
                            <span className="acard acard--empty">
                              <b>{a.label}</b>
                              <span>準備中</span>
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                </Accordion>
              ))}
            </div>
          </Accordion>
        ))}
      </div>
    </div>
  );
}
