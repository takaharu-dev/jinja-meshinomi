/** TOP の「エリアから探す」を地方ごとにまとめるための区分（#100） */
export const REGIONS: { name: string; prefectures: string[] }[] = [
  { name: "北海道・東北", prefectures: ["北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県"] },
  { name: "関東", prefectures: ["茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県"] },
  { name: "中部", prefectures: ["新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県", "静岡県", "愛知県"] },
  { name: "近畿", prefectures: ["三重県", "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県"] },
  { name: "中国・四国", prefectures: ["鳥取県", "島根県", "岡山県", "広島県", "山口県", "徳島県", "香川県", "愛媛県", "高知県"] },
  { name: "九州・沖縄", prefectures: ["福岡県", "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県"] },
];

/** 都道府県のまとまりを地方ごとに分ける。どの地方にも入らないものは「その他」にまとめる。空の地方は返さない */
export function groupByRegion<T extends { name: string }>(groups: T[]): { name: string; groups: T[] }[] {
  const out = REGIONS.map((r) => ({ name: r.name, groups: groups.filter((g) => r.prefectures.includes(g.name)) }));
  const known = new Set(REGIONS.flatMap((r) => r.prefectures));
  out.push({ name: "その他", groups: groups.filter((g) => !known.has(g.name)) });
  return out.filter((r) => r.groups.length > 0);
}
