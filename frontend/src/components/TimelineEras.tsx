import { useRef, useState, type ReactNode } from "react";
import Accordion from "./Accordion";

export type EraSection = { id: string; title: string; note?: string; count: string; body: ReactNode };

/** 年表の時代（章）ごとのアコーディオンと、「すべて開く」ボタン（#118） */
export default function TimelineEras({ eras }: { eras: EraSection[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [allOpen, setAllOpen] = useState(false);
  const toggleAll = () => {
    root.current?.querySelectorAll("details").forEach((d) => (d.open = !allOpen));
    setAllOpen(!allOpen);
  };
  return (
    <div className="tleras">
      <button type="button" className="tlall" onClick={toggleAll}>
        {allOpen ? "すべて閉じる" : "すべて開く"}
      </button>
      <div className="aregions" ref={root}>
        {eras.map((e) => (
          <Accordion key={e.id} id={`era-${e.id}`} className="aregion" title={<h2>{e.title}</h2>} note={e.count}>
            {/* id は中に置く。/timeline/shrines#nara のように開くと、ブラウザがその時代を開いて見せる */}
            <div id={e.id} className="tlera">
              {e.note && <p className="tlera__note">{e.note}</p>}
              {e.body}
            </div>
          </Accordion>
        ))}
      </div>
    </div>
  );
}
