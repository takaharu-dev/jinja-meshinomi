import { Link, useLoaderData } from "react-router";
import type { DeityCount } from "../types";
import Placeholder from "../components/Placeholder";
import Accordion from "../components/Accordion";
import { groupByKana } from "../kana";
import { usePageMeta } from "../pageMeta";
import { deitiesDescription, LEADS } from "../descriptions";
import "./AreasPage.css";
import "./DeitiesPage.css";

const POPULAR = 8;

function Names({ deities }: { deities: DeityCount[] }) {
  return (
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
  );
}

/** 神様から探す：よく祀られている神様と、五十音（行 > 文字）で開いて選ぶ全部の神様（#118） */
export default function DeitiesPage() {
  const deities = useLoaderData() as DeityCount[];
  // API は祀っている神社の多い順
  const popular = deities.filter((d) => d.image).slice(0, POPULAR);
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

      {popular.length > 0 && (
        <section className="agroup" aria-labelledby="deity-popular">
          <h2 id="deity-popular">よく祀られている神様</h2>
          <ul className="dgrid">
            {popular.map((d) => (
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
        </section>
      )}

      <section className="agroup" aria-labelledby="deity-kana">
        <h2 id="deity-kana">五十音から選ぶ</h2>
        <div className="aregions">
          {groupByKana(deities).map((r) => (
            <Accordion key={r.name} id={`deities-${r.name}`} className="aregion" title={<h3>{r.name}</h3>} note={`${r.count}柱`}>
              {r.letters.length === 1 ? (
                <div className="aregion__body">
                  <Names deities={r.letters[0].items} />
                </div>
              ) : (
                <div className="aprefs">
                  {r.letters.map((l) => (
                    <Accordion key={l.letter} id={`deities-${l.letter}`} className="apref" title={<h4>{l.letter}</h4>} note={`${l.items.length}柱`}>
                      <div className="apref__body">
                        <Names deities={l.items} />
                      </div>
                    </Accordion>
                  ))}
                </div>
              )}
            </Accordion>
          ))}
        </div>
      </section>
    </div>
  );
}
