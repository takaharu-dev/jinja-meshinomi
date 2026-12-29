// GA4 に送るイベント（#120）。タグは index.html にあり、ローカル開発では送られない
type Gtag = (command: "event", name: string, params: Record<string, string>) => void;

/**
 * content_type・content_id は GA4 に最初からある項目なので、管理画面で「カスタム ディメンション」を
 * 作らなくてもレポートで見分けられる
 */
export function trackEvent(name: string, contentType: string, contentId: string) {
  (globalThis as { gtag?: Gtag }).gtag?.("event", name, { content_type: contentType, content_id: contentId });
}

const completed = new Set<string>();

/**
 * 診断の結果が出た（悩みの slug つき）。同じ答えは、ページを読み込み直すまで1回だけ数える
 * （結果から神社を見て戻ったとき・「別の神社も見る」を押したときに、また数えないように）
 */
export function trackShindanComplete(worry: string, region: string, pref: string) {
  const key = [worry, region, pref].join("/");
  if (completed.has(key)) return;
  completed.add(key);
  trackEvent("shindan_complete", "worry", worry);
}

/** 診断の結果から神社のページを開いた */
export function trackShindanShrine(shrineId: string) {
  trackEvent("shindan_open_shrine", "shrine", shrineId);
}

/** 参拝プランの LP で申し込みボタンを押した（top：一番上 / price：料金のところ）。#122 */
export function trackPlanApply(position: string) {
  trackEvent("plan_apply_click", "button", position);
}

/** 診断の結果から参拝プランの LP を開いた（悩みの slug つき）。#122 */
export function trackShindanPlan(worry: string) {
  trackEvent("shindan_open_plan", "worry", worry);
}
