import { Link } from "react-router";
import type { AreaGroup } from "../../types";
import SectionHead from "./SectionHead";
import { areaHref } from "../../paths";
import { groupByRegion } from "../../regions";

/** 地方ごとのアコーディオン。details/summary なので JS がなくても開閉でき、リンクは HTML に残る（#100） */
export default function AreaList({ groups }: { groups: AreaGroup[] }) {
  const regions = groupByRegion(groups);
  return (
    <section aria-labelledby="area-h">
      <SectionHead id="area-h" title="エリアから探す" />
      <div className="tb-regions">
        {regions.map((r) => {
          const count = r.groups.reduce((n, g) => n + (g.count ?? 0), 0);
          return (
            <details key={r.name} className="tb-region">
              <summary>
                <span>{r.name}</span>
                {count > 0 && <small>{`${count}社`}</small>}
              </summary>
              <div className="tb-areas">
                {r.groups.map((g) => (
                  <div key={g.name}>
                    <b>{g.path ? <Link to={g.path}>{g.name}</Link> : g.name}</b>
                    {g.areas.map((a) => (
                      <Link key={a.slug} to={areaHref(a)}>{a.label}</Link>
                    ))}
                  </div>
                ))}
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}
