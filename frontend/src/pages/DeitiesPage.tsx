import { Link, useLoaderData } from "react-router";
import type { DeityCount } from "../types";
import { usePageMeta } from "../pageMeta";
import { deitiesDescription, LEADS } from "../descriptions";
import "./AreasPage.css";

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
      </div>

      <section className="agroup" aria-label="祭神の一覧（祀っている神社の多い順）">
        <ul className="agrid">
          {deities.map((d) => (
            <li key={d.slug}>
              <Link to={`/deities/${d.slug}`} className="acard">
                <b>
                  {d.name}
                  {d.kana && <small className="acard__kana">{d.kana}</small>}
                </b>
                <span>{d.count}件 ›</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
