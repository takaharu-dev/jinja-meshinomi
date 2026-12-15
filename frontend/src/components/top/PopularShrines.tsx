import { Link } from "react-router";
import type { ShrineCard } from "../../types";
import Placeholder from "../Placeholder";
import SaveButton from "../SaveButton";
import SectionHead from "./SectionHead";
import { shrineHref } from "../../paths";

export default function PopularShrines({ shrines }: { shrines: ShrineCard[] }) {
  return (
    <section aria-labelledby="popular-h">
      <SectionHead id="popular-h" title="今週よく見られている神社と一杯" more="もっと見る" to="/shrines?sort=popular" />
      <div className="tb-cards">
        {shrines.map((s) => (
          <article key={s.id} className="tb-card">
            <Link to={shrineHref(s)} tabIndex={-1} aria-hidden="true">
              <Placeholder label="神社の写真" photo={s.image} />
            </Link>
            <div className="tb-in">
              <span className="tag">{s.worry}</span>
              <b>
                <Link to={shrineHref(s)}>{s.name}</Link>
              </b>
              <small>
                {s.area}｜{s.access}
              </small>
              {s.afterVisit && (
                <p>
                  参拝のあとは <em>{s.afterVisit}</em>
                </p>
              )}
              <SaveButton id={s.id} name={s.name} className="tb-save" />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
