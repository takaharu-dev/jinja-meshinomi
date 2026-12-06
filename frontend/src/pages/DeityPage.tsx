import { Link, useLoaderData } from "react-router";
import type { DeityDetail } from "../types";
import ShrineRow from "../components/list/ShrineRow";
import { usePageMeta } from "../pageMeta";
import { deityDescription } from "../descriptions";
import "./AreasPage.css";
import "./FeaturesPage.css";
import "./ShrineListPage.css";

export default function DeityPage() {
  const d = useLoaderData() as DeityDetail;
  const title = `${d.name}を祀る神社`;
  usePageMeta({ title, description: deityDescription(d) });

  return (
    <div className="container fpage">
      <div className="phead">
        <nav className="crumb" aria-label="パンくずリスト">
          <Link to="/">神社めし呑み</Link> ＞ <Link to="/deities">神様から探す</Link> ＞ {d.name}
        </nav>
        <h1>{title}</h1>
        {d.kana && <p className="apage__lead">{d.kana}</p>}
      </div>

      <section aria-labelledby="d-items">
        <h2 id="d-items" className="fsec">
          {d.name}を祀る神社<em>{d.items.length}件</em>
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
    </div>
  );
}
