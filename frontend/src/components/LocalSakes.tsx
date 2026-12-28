import { Link } from "react-router";
import type { LocalSake } from "../types";
import Placeholder from "./Placeholder";
import PhotoCredits from "./PhotoCredits";
import "./LocalSakes.css";

/**
 * 産地の地酒。神社のページと都道府県のページで使う（#112）。
 * shrineId：神社のページのとき、その神社の ID。その神社にゆかりのある地酒には、リンクの代わりに「この神社とのつながり」を出す
 */
export default function LocalSakes({ sakes, shrineId }: { sakes: LocalSake[]; shrineId?: string }) {
  if (sakes.length === 0) return null;
  return (
    <>
      <ul className="lsakes">
        {sakes.map((s) => (
          <li key={`${s.place}-${s.name}`} className={s.image ? "lsakes__item" : "lsakes__item lsakes__item--text"}>
            {s.image && <Placeholder photo={s.image} />}
            <div>
              <small>{`${s.place}の地酒`}</small>
              <b>{s.name}</b>
              <p>{`蔵元：${s.brewery}`}</p>
              {s.description.map((p) => (
                <p key={p}>{p}</p>
              ))}
              {s.shrine &&
                (s.shrine.id === shrineId ? (
                  s.shrine.note && <p className="lsakes__note">{`この神社とのつながり：${s.shrine.note}`}</p>
                ) : (
                  <p className="lsakes__note">
                    ゆかりの神社：<Link to={s.shrine.path}>{s.shrine.name}</Link>
                    {s.shrine.note && `（${s.shrine.note.replace(/。$/, "")}）`}
                  </p>
                ))}
            </div>
          </li>
        ))}
      </ul>
      <PhotoCredits photos={sakes.flatMap((s) => (s.image ? [s.image] : []))} />
    </>
  );
}
