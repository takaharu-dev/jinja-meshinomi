// 神社年表（/timeline/shrines）の時代区分と、神社の歴史の出来事。#102
// 神社ごとの創建は管理画面（DB）から API で取り、ここの出来事と混ぜて古い順に並べる。
import type { TimelineShrine } from "../types";

export type HistoryEvent = {
  /** 並べるための西暦。神代・有史以前はなし */
  year?: number;
  when: string;
  title: string;
  text: string;
};

/** from はその時代の最初の年（西暦）。西暦のないものは先頭の時代に入れる */
export type Era = { id: string; title: string; note?: string; from: number };

export const ERAS: readonly Era[] = [
  { id: "origin", title: "神代・創建年不詳", from: -Infinity, note: "神話の時代に始まったと伝わる神社と、創建の年が分からない神社です。" },
  {
    id: "legend",
    title: "伝承の時代（〜古墳時代）",
    from: -9999,
    note: "社伝に残る天皇の年で並べています。史実として確かめられる年ではありません。",
  },
  { id: "asuka", title: "飛鳥時代", from: 592 },
  { id: "nara", title: "奈良時代", from: 710 },
  { id: "heian", title: "平安時代", from: 794 },
  { id: "medieval", title: "鎌倉〜戦国時代", from: 1185 },
  { id: "edo", title: "江戸時代", from: 1603 },
  { id: "modern", title: "明治から現代", from: 1868 },
];

export const HISTORY_EVENTS: readonly HistoryEvent[] = [
  {
    when: "社殿ができる前",
    title: "山や岩、森に神を見る",
    text: "はじめは決まった建物がなく、山、大きな岩、木などに神を迎えて祀っていたと考えられている。",
  },
  {
    year: 350,
    when: "4世紀後半",
    title: "沖ノ島で祭祀が始まる",
    text: "玄界灘に浮かぶ沖ノ島で、航海の安全を願う祭りが始まる。巨岩のそばに鏡や金の指輪などがささげられた。",
  },
  {
    year: 538,
    when: "538年（552年とも）",
    title: "仏教が伝わる",
    text: "百済から仏像と経典がもたらされた。のちに神と仏をともに敬う、神仏習合が広がっていく。",
  },
  {
    year: 690,
    when: "690年",
    title: "伊勢神宮で第1回の式年遷宮",
    text: "20年ごとに社殿を建て替え、神様に移っていただく行事が内宮で始まった。今も続いている。",
  },
  {
    year: 701,
    when: "701年",
    title: "大宝律令で神祇官が置かれる",
    text: "国の祭祀を受け持つ役所ができ、各地の有力な神社が国のしくみに組み込まれた。",
  },
  {
    year: 712,
    when: "712年・720年",
    title: "『古事記』と『日本書紀』ができる",
    text: "神話と天皇の歴史がまとめられた。今の神社のご祭神の多くが、この2つの書物に登場する。",
  },
  {
    year: 749,
    when: "749年",
    title: "宇佐の八幡神が奈良の大仏のもとへ",
    text: "東大寺の大仏づくりを助けるとして、八幡神が九州から都へ迎えられた。神と仏が近づいた象徴的な出来事。",
  },
  {
    year: 927,
    when: "927年",
    title: "『延喜式』の神名帳がまとまる",
    text: "国が認めた神社2,861社の一覧が載る。ここに名前がある神社は「式内社」と呼ばれ、古さと格式の目安になっている。",
  },
  {
    year: 1081,
    when: "1081年",
    title: "二十二社が定まる",
    text: "国の大事や災害のとき、朝廷が特別に使いを送る22の神社が決まった。伊勢や石清水、賀茂、春日などが入る。",
  },
  {
    year: 1090,
    when: "1090年",
    title: "白河上皇が熊野へ参る",
    text: "上皇の熊野詣が盛んになるきっかけとなった。のちには武士や庶民も続き、「蟻の熊野詣」といわれるほどにぎわう。",
  },
  {
    year: 1180,
    when: "1180年",
    title: "源頼朝が鶴岡八幡宮を今の地に移す",
    text: "鎌倉の町づくりの中心に八幡宮が置かれた。武士の広がりとともに、八幡信仰も全国へ広まっていく。",
  },
  {
    year: 1467,
    when: "1467年",
    title: "応仁の乱が始まる",
    text: "京都の多くの社寺が焼けた。戦乱で費用が集まらず、伊勢神宮の式年遷宮も100年以上途絶えた。",
  },
  {
    year: 1484,
    when: "1484年",
    title: "吉田兼倶が斎場所を吉田山に移す",
    text: "神道を中心に置く吉田神道を説いた。江戸時代には、吉田家が全国の多くの神職に免許を出すようになる。",
  },
  {
    year: 1665,
    when: "1665年",
    title: "幕府が神社と神職の決まりを定める",
    text: "諸社禰宜神主法度が出され、神職の装束や位、社領の扱いなどが決められた。",
  },
  {
    year: 1705,
    when: "1705年",
    title: "お蔭参りがブームになる",
    text: "数百万人ともいわれる人が伊勢を目指した。お参りは信仰であり、庶民の旅の楽しみでもあった。",
  },
  {
    year: 1868,
    when: "1868年",
    title: "神仏分離令が出される",
    text: "長く一体だった神社と寺を分けるよう命じられた。仏像や仏具が壊される廃仏毀釈も各地で起きた。",
  },
  {
    year: 1871,
    when: "1871年",
    title: "近代の社格制度が始まる",
    text: "官幣社、国幣社、府県社などの格が付けられ、神社は国が管理するものになった。",
  },
  {
    year: 1906,
    when: "1906年",
    title: "神社の合祀が進められる",
    text: "町村ごとに神社をまとめる政策で、多くの小さな神社が姿を消した。南方熊楠は鎮守の森が失われると反対した。",
  },
  {
    year: 1945,
    when: "1945年・1946年",
    title: "国の管理を離れ、神社本庁ができる",
    text: "戦後の神道指令で神社は国家と切り離された。翌年、全国の神社をまとめる神社本庁が設立された。",
  },
  {
    year: 2013,
    when: "2013年",
    title: "伊勢と出雲の遷宮が重なる",
    text: "伊勢神宮の第62回式年遷宮と、出雲大社の平成の大遷宮が同じ年に行われ、神社めぐりが注目された。",
  },
];

export type TimelineItem =
  | { kind: "event"; year?: number; event: HistoryEvent }
  | { kind: "shrine"; year?: number; shrine: TimelineShrine };

/** 時代ごとに、歴史の出来事と神社の創建を古い順に並べる。中身のない時代は出さない */
export function groupByEra(shrines: TimelineShrine[]): { era: Era; items: TimelineItem[] }[] {
  const items: TimelineItem[] = [
    ...HISTORY_EVENTS.map((event) => ({ kind: "event" as const, year: event.year, event })),
    ...shrines.map((shrine) => ({ kind: "shrine" as const, year: shrine.year, shrine })),
  ];
  const at = (i: TimelineItem) => i.year ?? -Infinity;
  // 同じ年なら、歴史の出来事 → 神社の順（sort は安定なので、神社は API の順のまま）。
  // -Infinity 同士の引き算は NaN になるので、大小で比べる
  items.sort((a, b) => (at(a) < at(b) ? -1 : at(a) > at(b) ? 1 : 0));
  return ERAS.map((era, n) => {
    const next = ERAS[n + 1]?.from ?? Infinity;
    return { era, items: items.filter((i) => at(i) >= era.from && at(i) < next) };
  }).filter((g) => g.items.length > 0);
}
