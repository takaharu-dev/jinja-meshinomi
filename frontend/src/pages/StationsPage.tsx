import { Link, useLoaderData } from "react-router";
import type { StationGroup } from "../types";
import { usePageMeta } from "../pageMeta";
import { LEADS, stationsDescription } from "../descriptions";
import { groupByRegion } from "../regions";
import Accordion from "../components/Accordion";
import "./AreasPage.css";

type Pref = { name: string; groups: StationGroup[] };

const countOf = (groups: StationGroup[]) => new Set(groups.flatMap((g) => g.stations.map((s) => s.name))).size;

/** 市区町村ごとの駅 */
function Cities({ groups }: { groups: StationGroup[] }) {
  return groups.map((g) => (
    <div key={g.area.slug} className="acity">
      <b className="acity__name">{g.area.label}</b>
      <ul className="agrid">
        {g.stations.map((s) => (
          <li key={s.name}>
            <Link to={`/shrines?${new URLSearchParams({ station: s.name })}`} className="acard">
              <b>{s.name}</b>
              <span>{s.count}件 ›</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  ));
}

/** 駅から探す：地方 > 都道府県 の順に開いて選ぶ。駅のある地方が1つだけのときは、都道府県から始める（#116） */
export default function StationsPage() {
  const groups = useLoaderData() as StationGroup[];
  usePageMeta({ title: "駅から探す", description: stationsDescription(groups) });

  const prefs: Pref[] = [];
  for (const g of groups) {
    const name = g.pref ?? "そのほか";
    const pref = prefs.find((p) => p.name === name);
    if (pref) pref.groups.push(g);
    else prefs.push({ name, groups: [g] });
  }
  const regions = groupByRegion(prefs);

  return (
    <div className="container apage">
      <div className="phead">
        <nav className="crumb" aria-label="パンくずリスト">
          <Link to="/">神社めし呑み</Link> ＞ 駅から探す
        </nav>
        <h1>駅から探す</h1>
        <p className="apage__lead">{LEADS.stations}</p>
      </div>

      <div className="aregions">
        {regions.length === 1
          ? prefs.map((p) => (
              <Accordion key={p.name} id={`stations-${p.name}`} className="aregion" title={<h2>{p.name}</h2>} note={`${countOf(p.groups)}駅`}>
                <div className="aregion__body">
                  <Cities groups={p.groups} />
                </div>
              </Accordion>
            ))
          : regions.map((r) => (
              <Accordion
                key={r.name}
                id={`stations-${r.name}`}
                className="aregion"
                title={<h2>{r.name}</h2>}
                note={`${countOf(r.groups.flatMap((p) => p.groups))}駅`}
              >
                <div className="aprefs">
                  {r.groups.map((p) => (
                    <Accordion key={p.name} id={`stations-${p.name}`} className="apref" title={<h3>{p.name}</h3>} note={`${countOf(p.groups)}駅`}>
                      <div className="apref__body">
                        <Cities groups={p.groups} />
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
