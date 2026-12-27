import { Link, useNavigate } from "react-router";
import type { Option } from "../../types";
import { searchPath } from "../../search";
import { worryHref } from "../../paths";

export default function Hero({ worries }: { worries: Option[] }) {
  const navigate = useNavigate();
  return (
    <section className="tb-hero">
      <div className="container">
        <h1 className="tb-catch">モヤモヤした日は、神社と一杯。</h1>
        <form
          className="tb-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            navigate(searchPath(f.get("area"), f.get("q")));
          }}
        >
          <label>
            <span>エリア・駅</span>
            <input type="text" name="area" placeholder="例：港区、神楽坂駅" />
          </label>
          <label>
            <span>悩み・キーワード</span>
            <input type="text" name="q" placeholder="例：出世、縁結び、日本酒" />
          </label>
          <button type="submit" className="btn">検索</button>
        </form>
        <nav className="tb-worries" aria-label="悩みから探す">
          {worries.map((w) => (
            <Link key={w.slug} to={worryHref(w.slug)}>
              <i aria-hidden="true">{w.icon}</i>
              {w.label}
            </Link>
          ))}
        </nav>
        <Link to="/shindan" className="tb-shindan">
          <span>
            <b>どこに行くか迷ったら</b>
            3つの質問で、いまのモヤモヤに合う神社を選びます
          </span>
          <em>神社診断をはじめる ›</em>
        </Link>
      </div>
    </section>
  );
}
