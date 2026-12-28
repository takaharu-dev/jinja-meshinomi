import { Link, useLoaderData, useLocation, useNavigate, useNavigation } from "react-router";
import type { ShrineListResponse, SortKey } from "../types";
import LocalSakes from "../components/LocalSakes";
import FilterRow from "../components/list/FilterRow";
import ShrineRow from "../components/list/ShrineRow";
import { usePageMeta } from "../pageMeta";
import { shrineListDescription } from "../descriptions";
import { shrineListHref, worryHref } from "../paths";
import { MORE_PARAM, PAGE_SIZE } from "../listLimit";
import { breadcrumbJsonLd } from "../structuredData";
import "./ShrineListPage.css";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "new", label: "新着順" },
  { key: "popular", label: "人気順" },
  { key: "near", label: "駅から近い順" },
];

/** 絞り込みで移動したときに navigate の state に付ける印（読み込み中に結果を薄くするため） */
const FILTER_NAV = { listFilter: true };

/**
 * 神社の一覧。/shrines（クエリで絞り込み）・/worries/{悩み}・/{都道府県}・/{都道府県}/{市区町村} で使う（#68・#82）。
 * 悩みだけ・都道府県だけ・エリアだけで絞ったときは、悩み別・都道府県別・エリア別の一覧ページの URL にする
 */
export default function ShrineListPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const data = useLoaderData() as ShrineListResponse;
  const navigation = useNavigation();
  // 絞り込み中（一覧ページ内での再取得）は結果を少し薄くする
  const loading = navigation.state === "loading" && (navigation.location.state as typeof FILTER_NAV | null)?.listFilter === true;

  const worry = data.filters.worry.find((o) => o.selected);
  const area = data.filters.area.find((o) => o.selected);
  // 都道府県で絞っているか（エリアを選んだときの都道府県は、パンくずに使うだけ）
  const pref = !area && data.prefecture ? data.prefecture : undefined;
  const place = area?.label ?? pref?.label;
  const heading = worry
    ? `${pref ? `${pref.label}で` : ""}${worry.label}で行きたい神社と参拝後のお店`
    : place && !data.station && !data.q
      ? `${place}の神社と参拝後のお店`
      : data.station
        ? `${data.station}から行ける神社と参拝後のお店`
        : data.q
          ? `「${data.q}」の神社と参拝後のお店`
          : "神社と参拝後のお店";

  // 悩み別・都道府県別・エリア別の一覧ページか（パンくずと構造化データを出し分ける）
  const worryPage = worry && location.pathname.startsWith("/worries/") ? worry : undefined;
  const listPage = !location.pathname.startsWith("/shrines") && !worryPage;
  const areaPage = area && listPage ? area : undefined;
  const prefPage = pref && listPage ? pref : undefined;
  // エリアのページでは、エリアの上に都道府県を挟む（エリアから探す ＞ 京都府 ＞ 上京区）
  const prefCrumb = areaPage && data.prefecture?.path ? data.prefecture : prefPage;
  const crumbs = [
    { name: "神社めし呑み", path: "/" },
    ...(worryPage ? [{ name: "悩みから探す", path: "/shrines" }, { name: worryPage.label, path: worryHref(worryPage.slug) }] : []),
    ...(areaPage || prefPage ? [{ name: "エリアから探す", path: "/areas" }] : []),
    ...(prefCrumb ? [{ name: prefCrumb.label, path: prefCrumb.path ?? location.pathname }] : []),
    ...(areaPage ? [{ name: areaPage.label, path: areaPage.path ?? location.pathname }] : []),
  ];
  usePageMeta({
    title: heading,
    description: shrineListDescription(heading, data),
    jsonLd: crumbs.length > 1 ? [breadcrumbJsonLd(crumbs)] : undefined,
  });

  // 今の条件（URL のパスで決まる悩み・エリアも含めて、クエリの形にする）
  const current = () => {
    const p = new URLSearchParams(location.search);
    // 条件を変えたら、出す件数は最初に戻す
    ["worry", "area", "pref", "city", MORE_PARAM].forEach((k) => p.delete(k));
    if (worry) p.set("worry", worry.slug);
    if (area) p.set("area", area.slug);
    // エリアのページでも都道府県を持たせる（エリアを外したら /{都道府県} に戻るように。エリアがあれば URL には出ない）
    if (data.prefecture) p.set("pref", data.prefecture.slug);
    return p;
  };
  const areaPathOf = (slug: string) => data.filters.area.find((o) => o.slug === slug)?.path;

  // 条件は URL に持たせる（戻る・共有ができるように）
  const update = (fn: (p: URLSearchParams) => void) => {
    const next = current();
    fn(next);
    navigate(shrineListHref(next, areaPathOf), { replace: true, preventScrollReset: true, state: FILTER_NAV });
  };
  const toggleSingle = (key: "worry" | "area") => (slug: string) =>
    update((p) => (p.get(key) === slug ? p.delete(key) : p.set(key, slug)));
  // 都道府県：選ぶと /{都道府県} へ。選んでいる都道府県（エリアのページならその都道府県）を押すと、都道府県もエリアも外す
  const togglePref = (slug: string) =>
    update((p) => {
      const on = data.filters.prefecture?.some((o) => o.slug === slug && o.selected);
      p.delete("area");
      if (on) p.delete("pref");
      else p.set("pref", slug);
    });
  const toggleKodawari = (slug: string) =>
    update((p) => {
      const ks = p.getAll("k");
      p.delete("k");
      (ks.includes(slug) ? ks.filter((k) => k !== slug) : [...ks, slug]).forEach((k) => p.append("k", k));
    });
  const setSort = (key: SortKey) => update((p) => (key === "new" ? p.delete("sort") : p.set("sort", key)));
  const clearAll = () =>
    update((p) => {
      ["worry", "area", "pref", "station", "k", "q"].forEach((k) => p.delete(k));
    });

  // もっと見る：今の URL のまま、出す件数だけ増やす
  const rest = data.total - data.items.length;
  const more = new URLSearchParams(location.search);
  more.set(MORE_PARAM, String(data.items.length + PAGE_SIZE));
  const loadingMore = navigation.state === "loading" && navigation.location.search === `?${more}`;

  const f = data.filters;
  const selected = [
    ...(data.q ? [`「${data.q}」`] : []),
    ...(data.station ? [data.station] : []),
    ...[...f.worry, ...(f.prefecture ?? []), ...f.area, ...f.kodawari].filter((o) => o.selected).map((o) => o.label),
  ];

  return (
    <div className="container lpage">
      <div className="phead">
        <nav className="crumb" aria-label="パンくずリスト">
          <Link to="/">神社めし呑み</Link> ＞{" "}
          {worryPage ? (
            <>
              <Link to="/shrines">悩みから探す</Link> ＞ {worryPage.label}
            </>
          ) : areaPage ? (
            <>
              <Link to="/areas">エリアから探す</Link> ＞{" "}
              {prefCrumb && (
                <>
                  <Link to={prefCrumb.path ?? "/areas"}>{prefCrumb.label}</Link> ＞{" "}
                </>
              )}
              {areaPage.label}
            </>
          ) : prefPage ? (
            <>
              <Link to="/areas">エリアから探す</Link> ＞ {prefPage.label}
            </>
          ) : data.station ? (
            <>
              <Link to="/stations">駅から探す</Link> ＞ {data.station}
            </>
          ) : (
            "悩みから探す"
          )}
        </nav>
        <h1>
          {heading}
          <em>{data.total}件</em>
        </h1>
      </div>

      <div className="qf">
        <FilterRow label="悩み" options={f.worry} onToggle={toggleSingle("worry")} />
        <FilterRow label="都道府県" options={f.prefecture ?? []} onToggle={togglePref} />
        <FilterRow label="エリア" options={f.area} onToggle={toggleSingle("area")} />
        <FilterRow label="こだわり" options={f.kodawari} onToggle={toggleKodawari} />
        <div className="qnow">
          <span>{selected.length ? `選択中：${selected.join("・")}` : "すべての神社を表示中"}</span>
          {selected.length > 0 && (
            <button type="button" onClick={clearAll}>
              条件をすべて解除
            </button>
          )}
        </div>
      </div>

      <div className="lbody" aria-busy={loading}>
        <div className="sort" role="group" aria-label="並び替え">
          並び替え
          {SORTS.map((s) => (
            <button key={s.key} type="button" aria-pressed={data.sort === s.key} onClick={() => setSort(s.key)}>
              {s.label}
            </button>
          ))}
        </div>

        {data.items.map((s) => (
          <ShrineRow key={s.id} shrine={s} />
        ))}
        {rest > 0 && (
          <div className="lmore">
            <Link
              to={`${location.pathname}?${more}`}
              replace
              preventScrollReset
              rel="nofollow"
              className="btn btn--ghost"
              aria-disabled={loadingMore || undefined}
            >
              {loadingMore ? "読み込み中…" : `もっと見る（残り${rest}件）`}
            </Link>
          </div>
        )}
        {data.total === 0 && (
          <p className="empty">この条件に合う神社はまだありません。条件を1つ外してみてください。</p>
        )}
      </div>

      {prefPage && data.sakes && data.sakes.length > 0 && (
        <section className="lsake">
          <h2 className="st">{`${prefPage.label}の地酒`}</h2>
          <LocalSakes sakes={data.sakes} />
        </section>
      )}
    </div>
  );
}
