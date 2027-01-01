// backend の JSON と対応
/** path はエリアだけ：エリアの一覧ページの URL（例：/tokyo/minato） */
export type Option = { slug: string; label: string; icon?: string; path?: string };

/** 写真（url は Cloudflare R2 の公開 URL、alt は説明） */
/** 写真。credit・license・sourceUrl はフリー素材・生成AIの画像のときだけ（自分で撮った写真は空） */
export type Photo = {
  url: string;
  alt: string;
  credit?: string;
  license?: string;
  sourceUrl?: string;
  /** 写真の幅・高さ（ピクセル）。分からない写真はない */
  width?: number;
  height?: number;
  /** 幅を縮めた写真も入れた srcset（例：".../a-w480.webp 480w, .../a.webp 1600w"）。縮めた写真がなければない。#69 */
  srcset?: string;
};

// ---------- TOP（backend/top.go） ----------
export type ShrineCard = {
  id: string;
  /** 神社のページの URL（例：/tokyo/minato/atago-jinja） */
  path: string;
  name: string;
  worry: string;
  area: string;
  access: string;
  afterVisit: string;
  /** メイン写真。写真がまだなければない */
  image?: Photo;
};

export type Feature = {
  id: string;
  title: string;
  summary: string;
  /** メイン写真。写真がまだなければない */
  image?: Photo;
};

/** TOP の「エリアから探す」の都道府県1つ分（神社のある市区町村だけ）。path は都道府県の一覧ページ（#82） */
export type AreaGroup = { name: string; path?: string; count?: number; areas: Option[] };

/** date は YYYY-MM-DD */
export type VisitLog = { id: string; date: string; title: string; worry: string; shrine: RelatedShrine };

export type TopResponse = {
  worries: Option[];
  popular: ShrineCard[];
  mainFeature: Feature;
  subFeatures: Feature[];
  areaGroups: AreaGroup[];
  recentLogs: VisitLog[];
  instagramUser: string;
};

// ---------- 一覧（backend/shrines.go） ----------
export type ShrineItem = {
  id: string;
  /** 神社のページの URL（例：/tokyo/minato/atago-jinja） */
  path: string;
  name: string;
  worry: Option;
  area: Option;
  stations: string;
  access: string;
  benefit: string;
  catch: string;
  afterVisit: string;
  goshuin: boolean;
  /** メイン写真。写真がまだなければない */
  image?: Photo;
};

/** path はエリアだけ：エリアの一覧ページの URL */
export type FilterOption = { slug: string; label: string; count: number; selected: boolean; path?: string };

export type SortKey = "new" | "popular" | "near";

export type ShrineListResponse = {
  /** 都道府県（都道府県で絞ったとき・エリアを選んだときのその都道府県）。path は都道府県の一覧ページ（#82） */
  prefecture?: Option;
  total: number;
  items: ShrineItem[];
  /**
   * prefecture：都道府県が決まっていなければ神社のある都道府県すべて、決まっていればその都道府県だけ。
   * area：都道府県が決まっているときだけ、その都道府県の市区町村（#82）
   */
  filters: { worry: FilterOption[]; prefecture?: FilterOption[]; area: FilterOption[]; kodawari: FilterOption[] };
  q: string;
  station: string;
  sort: SortKey;
  /** その都道府県の地酒。都道府県で絞ったときだけで、登録がなければない（#112） */
  sakes?: LocalSake[];
};

// ---------- 詳細（backend/shrine_detail.go） ----------
export type InfoRow = { label: string; value: string };

export type Shop = { name: string; genre: string; distance: string; budget: string; recommend: string; image?: Photo | null };

export type RelatedShrine = { id: string; path: string; name: string; area: string; image?: Photo | null };

/** 祀られている神様 */
export type Deity = { name: string; kana?: string; slug?: string };

/** 緯度・経度（世界測地系） */
export type Location = { lat: number; lng: number };

/** 産地の地酒（backend/sakes.go） */
export type LocalSake = {
  name: string;
  brewery: string;
  /** 産地（例：宮城県塩竈市） */
  place: string;
  description: string[];
  /** 酒蔵などの写真。なければない */
  image?: Photo;
  /** ゆかりの神社と、そのつながり */
  shrine?: { id: string; path: string; name: string; note?: string };
};

/** 地酒の一覧ページの都道府県1つ分（backend/sakes.go）。path は都道府県の一覧ページで、公開中の神社がなければない */
export type SakePrefecture = { name: string; path?: string; count: number; sakes: LocalSake[] };

export type ShrineDetail = {
  id: string;
  /** このページの URL（例：/tokyo/minato/atago-jinja） */
  path: string;
  /** 都道府県 */
  prefecture: Option;
  name: string;
  kana: string;
  worry: Option;
  /** くくり（東京十社・神宮・大社 など）。なければ空 */
  groups?: Option[];
  /** 祀られている神様（先頭が主祭神）。「神社の情報」の表には「ご祭神」の行として入っている */
  deities?: Deity[];
  area: Option;
  tags: string[];
  catch: string;
  stations: string;
  address: string;
  /** 公式サイトの URL。分からない神社はない（#78） */
  officialUrl?: string;
  /** 緯度・経度。あれば詳細ページに地図を埋め込む。なければ「Googleマップで開く」の枠 */
  location?: Location;
  mainPhoto: string;
  thumbs: string[];
  /** 写真（先頭がメイン写真）。空なら mainPhoto・thumbs の仮の枠を出す */
  images?: Photo[];
  days: string[];
  info: InfoRow[];
  shops: Shop[];
  sake: InfoRow[];
  /** 産地の地酒（この神社にゆかりのあるもの → この都道府県のもの）。古い backend は返さない（#112） */
  localSakes?: LocalSake[];
  related: RelatedShrine[];
  /** 「リールで雰囲気を見る」の行き先（このサイトのアカウント） */
  instagramUrl: string;
  /** この神社のリールの URL。登録がなければ省かれ、リールの欄・ボタンを出さない */
  reelUrl?: string;
  /** 神社の公式 Instagram アカウントの URL。やっていない神社はない（#92） */
  officialInstagramUrl?: string;
};

// ---------- エリア（backend/areas.go） ----------
export type AreaCount = { slug: string; label: string; count: number; path?: string };

/** 「エリアから探す」の都道府県1つ分。path は都道府県の一覧ページ、count はその都道府県の神社の数（#82） */
export type AreaGroupCount = { name: string; path?: string; count?: number; areas: AreaCount[] };

// ---------- 祭神（backend/deities.go） ----------
export type DeityCount = { slug: string; name: string; kana?: string; count: number; summary?: string; image?: Photo };

/** 祭神ページのギャラリーの1枚（その神様を祀る神社の写真） */
export type GalleryPhoto = Photo & { shrine: RelatedShrine };

export type DeityDetail = {
  slug: string;
  name: string;
  kana?: string;
  // 以下は後から足した項目。frontend の書き出しは本番の API（古い backend のこともある）を読むので、ないこともある
  summary?: string;
  aliases?: string[];
  /** どんな神様か（段落） */
  description?: string[];
  /** 神話・伝承（段落） */
  myth?: string[];
  /** ご利益（悩み） */
  worries?: Option[];
  /** 神様の画像（生成AIのイメージ画像など） */
  images?: Photo[];
  /** 祀っている神社の写真 */
  gallery?: GalleryPhoto[];
  /** 祀っている神社（人気順） */
  items: ShrineItem[];
  /** 同じ神社に一緒に祀られている祭神 */
  others: DeityCount[];
};

// ---------- 神社年表（backend/timeline.go） ----------
/** year は並べるための西暦（紀元前はマイナス）。神代・有史以前・不詳の神社にはない */
export type TimelineShrine = RelatedShrine & { year?: number; label: string; note?: string };

// ---------- 駅（backend/stations.go） ----------
/** pref は都道府県の名前（古い backend は返さない。#116） */
export type StationGroup = { pref?: string; area: Option; stations: { name: string; count: number }[] };

// ---------- 特集（backend/features.go） ----------
/** 手で選ぶ特集の、神社1社分。difficulty はきつさ（1〜3） */
export type FeatureSection = { shrine: ShrineItem; heading?: string; body: string[]; difficulty?: number };

export type FeatureDetail = Feature & {
  lead: string;
  /** 同じ条件で神社一覧を開くクエリ。手で選ぶ特集では空 */
  listQuery: string;
  items: ShrineItem[];
  others: Feature[];
  /** 手で選ぶ特集だけにある。あれば items の一覧の代わりに、神社ごとの文章を出す */
  sections?: FeatureSection[];
  closing?: string[];
  metaDescription?: string;
  /** 自由に書く特集だけにある本文（backend/article.go） */
  article?: ArticleBlock[];
};

/** 同じ飾りが続く文字。改行は "\n" */
export type ArticleText = { text: string; bold?: boolean; href?: string };

export type ArticleBlock = {
  type: "heading" | "paragraph" | "list" | "quote" | "rule" | "photo" | "shrine" | "sake" | "levels";
  /** heading：2 か 3 */
  level?: number;
  ordered?: boolean;
  text?: ArticleText[];
  /** list・quote：1項目・1段落ごと */
  items?: ArticleText[][];
  photo?: Photo;
  shrine?: ShrineItem;
  sake?: LocalSake;
  levels?: { shrine: ShrineItem; difficulty: number }[];
};

// ---------- 参拝記録（backend/logs.go） ----------
export type VisitLogDetail = VisitLog & {
  body: string[];
  photos: string[];
  /** 写真（先頭がメイン写真）。空なら photos の仮の枠を出す */
  images?: Photo[];
  shop: Shop;
  others: VisitLog[];
};
