import { Link, useLoaderData } from "react-router";
import type { DeityCount } from "../types";
import Placeholder from "../components/Placeholder";
import { usePageMeta } from "../pageMeta";
import { deitiesDescription, LEADS } from "../descriptions";
import "./AreasPage.css";
import "./DeitiesPage.css";

export default function DeitiesPage() {
  const deities = useLoaderData() as DeityCount[];
  usePageMeta({ title: "神様から探す", description: deitiesDescription(deities) });

  return (
    <div className="container apage">
      <div className="phead">
        <nav className="crumb" aria-label="パンくずリスト">
          <Link to="/">神社めし呑み</Link> ＞ 神様から探す
        </nav>
        <h1>神様から探す</h1>
        <p className="apage__lead">{LEADS.deities}</p>
        <p className="dlink">
          <Link to="/timeline/deities">神話の流れを神様年表で見る ›</Link>
        </p>
      </div>

      <ul className="dgrid" aria-label="祭神の一覧（祀っている神社の多い順）">
        {deities.map((d) => (
          <li key={d.slug}>
            <Link to={`/deities/${d.slug}`} className="dcard">
              <Placeholder photo={d.image} label="" className="dcard__img" />
              <span className="dcard__body">
                <b>{d.name}</b>
                {d.kana && <small>{d.kana}</small>}
                {d.summary && <span className="dcard__summary">{d.summary}</span>}
                <span className="dcard__count">祀る神社 {d.count}件 ›</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
