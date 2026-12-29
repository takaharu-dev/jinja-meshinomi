import {
  data,
  redirect,
  isRouteErrorResponse,
  Outlet,
  ScrollRestoration,
  useNavigation,
  useRouteError,
  type LoaderFunctionArgs,
  type RouteObject,
} from "react-router";
import { fetchAreas, fetchDeities, fetchDeity, fetchFeature, fetchFeatures, fetchLog, fetchLogs, fetchSakes, fetchStations, fetchShrine, fetchShrines, fetchShrineTimeline, fetchTop, NotFoundError } from "./api";
import { loadSaved } from "./saved";
import { shrineHref, shrineListHref } from "./paths";
import { listLimit, MORE_PARAM } from "./listLimit";
import { parseAnswers, pickShrines, shindanRegions } from "./shindan";
import type { ShrineItem, ShrineListResponse } from "./types";
import SiteHeader from "./components/SiteHeader";
import SiteFooter from "./components/SiteFooter";
import TopPage from "./pages/TopPage";
import ShrineListPage from "./pages/ShrineListPage";
import ShrineDetailPage from "./pages/ShrineDetailPage";
import NotFoundPage from "./pages/NotFoundPage";
import SavedPage from "./pages/SavedPage";
import AreasPage from "./pages/AreasPage";
import StationsPage from "./pages/StationsPage";
import SakesPage from "./pages/SakesPage";
import DeitiesPage from "./pages/DeitiesPage";
import DeityPage from "./pages/DeityPage";
import DeityTimelinePage from "./pages/DeityTimelinePage";
import ShrineTimelinePage from "./pages/ShrineTimelinePage";
import FeaturesPage from "./pages/FeaturesPage";
import FeaturePage from "./pages/FeaturePage";
import LogsPage from "./pages/LogsPage";
import LogPage from "./pages/LogPage";
import AboutPage from "./pages/AboutPage";
import ContactPage from "./pages/ContactPage";
import ShindanPage, { type ShindanData } from "./pages/ShindanPage";
import PlanPage from "./pages/PlanPage";
import PrivacyPage from "./pages/PrivacyPage";

// ---------- loader ----------
// 画面を切り替える前にデータを取得する。取得中は今のページを表示したままにする。

async function load<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (err) {
    if (err instanceof NotFoundError) throw data("Not Found", { status: 404 });
    throw err;
  }
}

export const topLoader = ({ request }: LoaderFunctionArgs) => load(fetchTop(request.signal));

/** 一覧の神社を、出す件数（URL の n。src/listLimit.ts）だけ取る */
async function fetchList(q: URLSearchParams, signal: AbortSignal): Promise<ShrineListResponse> {
  const limit = listLimit(q);
  const params = new URLSearchParams(q);
  params.delete(MORE_PARAM);
  params.set("limit", String(limit));
  const d = await load(fetchShrines(params.toString(), signal));
  // limit を知らない古い backend は全部返すので、ここでも切る（frontend が先にデプロイ・書き出しされても軽くなるように）
  return { ...d, items: d.items.slice(0, limit) };
}

/** 一覧のデータで分かるエリアの URL（/{都道府県}/{市区町村}） */
const areaPathIn = (d: ShrineListResponse) => (slug: string) => d.filters.area.find((o) => o.slug === slug)?.path;

/**
 * 一覧：/shrines?...。悩みだけ・エリアだけのクエリ（/shrines?worry=career など）は、
 * 悩み別・エリア別の一覧ページ（/worries/career・/tokyo/minato）へ移す。#68
 */
export const shrineListLoader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  const d = await fetchList(url.searchParams, request.signal);
  const params = new URLSearchParams(url.searchParams);
  // 知らない都道府県（backend が無視したもの）は、都道府県のページへ移さない（#82）
  if (params.has("pref") && d.prefecture?.slug !== params.get("pref")) params.delete("pref");
  const to = shrineListHref(params, areaPathIn(d));
  if (!to.startsWith("/shrines")) throw redirect(to, 301);
  return d;
};

/** 悩み別の一覧：/worries/{悩み}。#68 */
export const worryListLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const q = new URLSearchParams(new URL(request.url).searchParams);
  q.delete("worry");
  q.set("worry", params.slug ?? "");
  const d = await fetchList(q, request.signal);
  // 存在しない悩み（backend は知らない値を無視するので、選ばれていない）は 404
  if (!d.filters.worry.some((o) => o.selected && o.slug === params.slug)) throw data("Not Found", { status: 404 });
  return d;
};

/** エリア別の一覧：/{都道府県}/{市区町村}。#68 */
export const areaListLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const q = new URLSearchParams(new URL(request.url).searchParams);
  ["area", "pref", "city"].forEach((k) => q.delete(k));
  q.set("pref", params.pref ?? "");
  q.set("city", params.city ?? "");
  const d = await fetchList(q, request.signal);
  const path = `/${params.pref}/${params.city}`;
  if (!d.filters.area.some((o) => o.selected && o.path && decodeURI(o.path) === decodeURI(path))) {
    throw data("Not Found", { status: 404 });
  }
  return d;
};

/** 都道府県別の一覧：/{都道府県}（#82） */
export const prefListLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const q = new URLSearchParams(new URL(request.url).searchParams);
  ["area", "pref", "city"].forEach((k) => q.delete(k));
  q.set("pref", params.pref ?? "");
  const d = await fetchList(q, request.signal);
  // 知らない都道府県（backend は無視するので返ってこない）は 404
  if (d.prefecture?.slug !== params.pref || d.filters.area.some((o) => o.selected)) throw data("Not Found", { status: 404 });
  return d;
};

/**
 * 神社の詳細：/{都道府県}/{市区町村}/{神社ID}（#67）。神社は ID だけで引き、
 * 都道府県・市区町村が違う URL（エリアが変わった・打ち間違い）なら正しい URL へ移す
 */
export const shrineDetailLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const d = await load(fetchShrine(params.id ?? "", request.signal));
  const url = new URL(request.url);
  const path = shrineHref(d);
  if (decodeURI(url.pathname.replace(/\/+$/, "")) !== decodeURI(path)) throw redirect(path + url.search, 301);
  return d;
};

/**
 * 旧 URL（/shrines/{id}）。本番では vercel.json の rewrite で backend が 301 を返すので、
 * ここに来るのはアプリ内の古いリンクや開発環境だけ
 */
export const legacyShrineLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const d = await load(fetchShrine(params.id ?? "", request.signal));
  // path を返さない古い backend のときは、旧 URL のまま詳細を出す
  if (!d.path) return d;
  throw redirect(d.path + new URL(request.url).search, 301);
};

export const areasLoader = ({ request }: LoaderFunctionArgs) => load(fetchAreas(request.signal));

export const stationsLoader = ({ request }: LoaderFunctionArgs) => load(fetchStations(request.signal));

export const sakesLoader = ({ request }: LoaderFunctionArgs) => load(fetchSakes(request.signal));

export const deitiesLoader = ({ request }: LoaderFunctionArgs) => load(fetchDeities(request.signal));

export const deityLoader = ({ request, params }: LoaderFunctionArgs) =>
  load(fetchDeity(params.slug ?? "", request.signal));

export const shrineTimelineLoader = ({ request }: LoaderFunctionArgs) => load(fetchShrineTimeline(request.signal));

export const featuresLoader = ({ request }: LoaderFunctionArgs) => load(fetchFeatures(request.signal));

export const featureLoader = ({ request, params }: LoaderFunctionArgs) =>
  load(fetchFeature(params.id ?? "", request.signal));

export const logsLoader = ({ request }: LoaderFunctionArgs) => load(fetchLogs(request.signal));

export const logLoader = ({ request, params }: LoaderFunctionArgs) => load(fetchLog(params.id ?? "", request.signal));

/** 神社診断：答えは URL のクエリに持つ。全部答えたら、選んだ悩みと近い悩みの神社を取って選ぶ。#108 */
export const shindanLoader = async ({ request }: LoaderFunctionArgs): Promise<ShindanData> => {
  const params = new URL(request.url).searchParams;
  const regions = shindanRegions(await load(fetchAreas(request.signal)));
  const answers = parseAnswers(params, regions);
  const { worry, region, pref } = answers;
  if (!worry || region === undefined || pref === undefined) return { regions, answers, picks: null };
  const slugs = [worry.slug, ...worry.related];
  const lists = await Promise.all(
    slugs.map((slug) => load(fetchShrines(new URLSearchParams({ worry: slug, sort: "popular" }).toString(), request.signal))),
  );
  const byWorry = Object.fromEntries(slugs.map((slug, i) => [slug, lists[i].items]));
  return { regions, answers, picks: pickShrines({ worry, region, pref }, byWorry, Number(params.get("page") ?? 1)) };
};

/** 保存リスト：ブラウザに保存した ID で取得し、最近保存した順に並べる */
export const savedLoader = async ({ request }: LoaderFunctionArgs): Promise<ShrineItem[]> => {
  const ids = loadSaved();
  if (ids.length === 0) return [];
  const params = new URLSearchParams(ids.map((id) => ["id", id]));
  const res = await load(fetchShrines(params.toString(), request.signal));
  const order = new Map(ids.map((id, i) => [id, i]));
  return res.items.sort((a, b) => (order.get(b.id) ?? 0) - (order.get(a.id) ?? 0));
};

// ---------- レイアウト ----------

/** データ取得に時間がかかったときだけ、画面上部に細いバーを出す */
function NavigationProgress() {
  const busy = useNavigation().state !== "idle";
  return <div className="nav-progress" data-active={busy} aria-hidden="true" />;
}

function Layout() {
  return (
    <>
      <NavigationProgress />
      <SiteHeader />
      <main>
        <Outlet />
      </main>
      <SiteFooter />
      <ScrollRestoration />
    </>
  );
}

/** LP：申し込みに集中してもらうため、ヘッダー・フッターを出さない（#122） */
function LpLayout() {
  return (
    <main>
      <Outlet />
      <ScrollRestoration />
    </main>
  );
}

function RouteError() {
  const err = useRouteError();
  if (isRouteErrorResponse(err) && err.status === 404) return <NotFoundPage />;
  console.error(err);
  return <p className="container page-status">データを読み込めませんでした。時間をおいて再度お試しください。</p>;
}

const loading = <p className="container page-status">読み込み中…</p>;

// ブラウザ（main.tsx）とビルド時の描画（entry-server.tsx）で共通のルート定義
export const routes: RouteObject[] = [
  {
    element: <LpLayout />,
    errorElement: <RouteError />,
    children: [{ path: "lp/plan", element: <PlanPage /> }],
  },
  {
    element: <Layout />,
    children: [
      {
        // エラー時もヘッダー・フッターは残す
        errorElement: <RouteError />,
        children: [
          { index: true, element: <TopPage />, loader: topLoader, hydrateFallbackElement: loading },
          { path: "shrines", element: <ShrineListPage />, loader: shrineListLoader, hydrateFallbackElement: loading },
          { path: "shrines/:id", element: <ShrineDetailPage />, loader: legacyShrineLoader, hydrateFallbackElement: loading },
          { path: "worries/:slug", element: <ShrineListPage />, loader: worryListLoader, hydrateFallbackElement: loading },
          { path: ":pref", element: <ShrineListPage />, loader: prefListLoader, hydrateFallbackElement: loading },
          { path: ":pref/:city", element: <ShrineListPage />, loader: areaListLoader, hydrateFallbackElement: loading },
          { path: ":pref/:city/:id", element: <ShrineDetailPage />, loader: shrineDetailLoader, hydrateFallbackElement: loading },
          { path: "areas", element: <AreasPage />, loader: areasLoader, hydrateFallbackElement: loading },
          { path: "stations", element: <StationsPage />, loader: stationsLoader, hydrateFallbackElement: loading },
          { path: "sakes", element: <SakesPage />, loader: sakesLoader, hydrateFallbackElement: loading },
          { path: "deities", element: <DeitiesPage />, loader: deitiesLoader, hydrateFallbackElement: loading },
          { path: "deities/:slug", element: <DeityPage />, loader: deityLoader, hydrateFallbackElement: loading },
          // 神様の画像と、祭神ページがあるかどうかを知るために祭神の一覧を使う
          { path: "timeline/deities", element: <DeityTimelinePage />, loader: deitiesLoader, hydrateFallbackElement: loading },
          { path: "timeline/shrines", element: <ShrineTimelinePage />, loader: shrineTimelineLoader, hydrateFallbackElement: loading },
          { path: "features", element: <FeaturesPage />, loader: featuresLoader, hydrateFallbackElement: loading },
          { path: "features/:id", element: <FeaturePage />, loader: featureLoader, hydrateFallbackElement: loading },
          { path: "logs", element: <LogsPage />, loader: logsLoader, hydrateFallbackElement: loading },
          { path: "logs/:id", element: <LogPage />, loader: logLoader, hydrateFallbackElement: loading },
          { path: "shindan", element: <ShindanPage />, loader: shindanLoader, hydrateFallbackElement: loading },
          { path: "about", element: <AboutPage /> },
          { path: "contact", element: <ContactPage /> },
          { path: "privacy", element: <PrivacyPage /> },
          { path: "saved", element: <SavedPage />, loader: savedLoader, hydrateFallbackElement: loading },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
