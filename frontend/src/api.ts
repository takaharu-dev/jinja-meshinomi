import type { AreaGroupCount, DeityCount, DeityDetail, Feature, FeatureDetail, SakePrefecture, StationGroup, VisitLog, VisitLogDetail, ShrineDetail, ShrineListResponse, TimelineShrine, TopResponse } from "./types";

export class NotFoundError extends Error {}

// ブラウザでは同じドメインの /api を使う。ビルド時の描画では API の URL を setApiBase で指定する
let apiBase = "";

export function setApiBase(base: string) {
  apiBase = base.replace(/\/$/, "");
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(apiBase + path, { signal });
  if (res.status === 404) throw new NotFoundError(path);
  if (!res.ok) throw new Error(`GET ${path} failed: ${res.status}`);
  return res.json();
}

export const fetchTop = (signal?: AbortSignal) => get<TopResponse>("/api/top", signal);

/** query は一覧ページの URL のクエリ文字列をそのまま渡す */
export const fetchShrines = (query: string, signal?: AbortSignal) =>
  get<ShrineListResponse>(`/api/shrines${query ? `?${query}` : ""}`, signal);

export const fetchShrine = (id: string, signal?: AbortSignal) =>
  get<ShrineDetail>(`/api/shrines/${encodeURIComponent(id)}`, signal);

export const fetchAreas = (signal?: AbortSignal) => get<AreaGroupCount[]>("/api/areas", signal);

export const fetchStations = (signal?: AbortSignal) => get<StationGroup[]>("/api/stations", signal);

/** まだ /api/sakes がない古い backend では、地酒なしで出す */
export const fetchSakes = (signal?: AbortSignal) =>
  get<SakePrefecture[]>("/api/sakes", signal).catch((err): SakePrefecture[] => {
    if (err instanceof NotFoundError) return [];
    throw err;
  });

export const fetchDeities = (signal?: AbortSignal) => get<DeityCount[]>("/api/deities", signal);

export const fetchDeity = (slug: string, signal?: AbortSignal) =>
  get<DeityDetail>(`/api/deities/${encodeURIComponent(slug)}`, signal);

/** まだ /api/timeline/shrines がない古い backend では、神社なし（歴史の出来事だけ）で出す */
export const fetchShrineTimeline = (signal?: AbortSignal) =>
  get<TimelineShrine[]>("/api/timeline/shrines", signal).catch((err): TimelineShrine[] => {
    if (err instanceof NotFoundError) return [];
    throw err;
  });

export const fetchFeatures = (signal?: AbortSignal) => get<Feature[]>("/api/features", signal);

export const fetchFeature = (id: string, signal?: AbortSignal) =>
  get<FeatureDetail>(`/api/features/${encodeURIComponent(id)}`, signal);

export const fetchLogs = (signal?: AbortSignal) => get<VisitLog[]>("/api/logs", signal);

export const fetchLog = (id: string, signal?: AbortSignal) =>
  get<VisitLogDetail>(`/api/logs/${encodeURIComponent(id)}`, signal);
