package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/go-sql-driver/mysql"
)

func TestParseConditions(t *testing.T) {
	q, err := parseConditions([]byte(`{"worry":"career","k":["solo","sake"],"q":"","area":null}`))
	if err != nil {
		t.Fatal(err)
	}
	if q.Get("worry") != "career" || len(q["k"]) != 2 || q.Has("q") || q.Has("area") {
		t.Errorf("conditions = %v", q)
	}
}

// MySQL 8・TiDB の予約語を列名に使うときは囲む（テストで使う MariaDB では通ってしまうので、文字列で確かめる）
func TestFeatureQueryQuotesReservedWord(t *testing.T) {
	if !strings.Contains(featureQuery, "`lead`") {
		t.Errorf("lead は予約語なのでバッククォートで囲む: %s", featureQuery)
	}
}

func TestSplitParagraphs(t *testing.T) {
	got := splitParagraphs("一段落目\r\n続き\r\n\r\n\r\n二段落目\n\n  ")
	if len(got) != 2 || got[0] != "一段落目\n続き" || got[1] != "二段落目" {
		t.Errorf("paragraphs = %q", got)
	}
}

func TestPhotoURL(t *testing.T) {
	if got := photoURL("https://img.jinja-meshinomi.com", "/photos/a b.jpg"); got != "https://img.jinja-meshinomi.com/photos/a%20b.jpg" {
		t.Errorf("photoURL = %s", got)
	}
}

func TestWithCatalogWithoutDB(t *testing.T) {
	mux := newMux("")
	if withCatalog(nil, mux) != http.Handler(mux) {
		t.Error("DB がなければ何も挟まない")
	}
}

// --- ここから DB を使うテスト ---
//
// TEST_DB_DSN に、テスト用のデータベースを作れるユーザーの DSN を指定したときだけ動く。例：
//
//	TEST_DB_DSN='root@tcp(127.0.0.1:3306)/' go test ./...
//
// 一時的なデータベースを作り、testdata/schema.sql（管理画面と同じ形のテーブル）にデータを入れて確かめる。

func openTestDB(t *testing.T) *sql.DB {
	t.Helper()
	dsn := os.Getenv("TEST_DB_DSN")
	if dsn == "" {
		t.Skip("TEST_DB_DSN が未指定なので DB を使うテストは省く")
	}
	admin, err := sql.Open("mysql", dsn)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { admin.Close() })
	name := fmt.Sprintf("jinja_test_%d", time.Now().UnixNano())
	if _, err := admin.Exec("CREATE DATABASE " + name + " CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { admin.Exec("DROP DATABASE " + name) })

	cfg, err := mysql.ParseDSN(dsn)
	if err != nil {
		t.Fatal(err)
	}
	cfg.DBName = name
	cfg.ParseTime = true
	cfg.MultiStatements = true
	db, err := sql.Open("mysql", cfg.FormatDSN())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })

	schema, err := os.ReadFile("testdata/schema.sql")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(string(schema)); err != nil {
		t.Fatalf("schema: %v", err)
	}
	if _, err := db.Exec(testSeed); err != nil {
		t.Fatalf("seed: %v", err)
	}
	return db
}

// 公開中の神社2つ（愛宕神社・日枝神社）と非公開の神社1つ、特集2つ（1つは非公開）、参拝記録2つ（1つは非公開）
const testSeed = `
INSERT INTO worries (id, slug, label, icon, sort_order) VALUES
  (1, 'career', '仕事・出世', '出', 1), (2, 'love', '恋愛・縁結び', '縁', 2), (3, 'money', '金運', '金', 3);
INSERT INTO worry_scenes (worry_id, text, sort_order) VALUES
  (1, '上司のことで沈んでいる日', 1), (1, '仕事の節目の前', 2);
INSERT INTO prefectures (id, code, slug, label, sort_order) VALUES (1, '13', 'tokyo', '東京都', 2), (2, '26', 'kyoto', '京都府', 1);
INSERT INTO areas (id, prefecture_id, code, slug, label, sort_order) VALUES
  (1, 1, '13101', 'chiyoda', '千代田区', 3), (2, 1, '13103', 'minato', '港区', 1), (3, 1, '13106', 'taito', '台東区', 2),
  (4, 2, '26108', 'kyoto-ukyo', '右京区', 1);
INSERT INTO stations (id, name, area_id) VALUES (1, '神谷町駅', 2), (2, '虎ノ門ヒルズ駅', 2), (3, '溜池山王駅', 1), (4, '赤坂駅', 1);
INSERT INTO shrines (id, slug, name, kana, area_id, catch, benefit, address, official_url, instagram_url, highlight, after_visit, popularity, has_goshuin, is_published, created_at) VALUES
  (1, 'atago', '愛宕神社', 'あたごじんじゃ', 2, '出世の石段', '出世・仕事運', '東京都港区愛宕1-5-3', 'https://www.atago-jinja.com/', 'https://www.instagram.com/atagojinja/', '86段の石段', '近くの蕎麦屋で一杯', 98, 1, 1, '2026-11-01 00:00:00'),
  (2, 'hie', '日枝神社', 'ひえじんじゃ', 1, '山王さん', '仕事運', '東京都千代田区永田町2-10-5', NULL, NULL, NULL, '赤坂で一杯', 80, 0, 1, '2026-11-02 00:00:00'),
  (3, 'draft', '下書きの神社', 'したがき', 3, '未公開', '-', '-', NULL, NULL, NULL, '-', 1, 0, 0, '2026-11-03 00:00:00');
UPDATE shrines SET latitude = 35.664918, longitude = 139.748543 WHERE id = 1;
UPDATE shrines SET latitude = 35.674952 WHERE id = 2;
UPDATE shrines SET founded_year = 1603, founded_label = '慶長8年（1603年）', founded_note = '徳川家康公の命で祀られた。' WHERE id = 1;
UPDATE shrines SET founded_label = '神代' WHERE id = 2;
INSERT INTO shrine_worry (shrine_id, worry_id, is_primary) VALUES (1, 3, 0), (1, 1, 1), (2, 1, 1), (3, 2, 1);
INSERT INTO shrine_station (shrine_id, station_id, walk_minutes, is_nearest, sort_order) VALUES
  (1, 1, 5, 1, 1), (1, 2, 8, 0, 2), (2, 4, NULL, 0, 1), (2, 3, NULL, 1, 2);
INSERT INTO shops (id, name, genre, budget, has_sake, solo_friendly) VALUES
  (1, '蕎麦処', '蕎麦・日本酒', '3,000円〜', 1, 0), (2, '赤坂酒場', '居酒屋', '4,000円〜', 0, 1);
INSERT INTO shrine_shop (shrine_id, shop_id, distance, recommend, sort_order) VALUES
  (1, 1, '徒歩3分', '鴨せいろと日本酒', 1), (2, 2, '徒歩5分', '焼き鳥', 1);
INSERT INTO shrine_sakes (shrine_id, has_omiki, recommended_brand) VALUES (1, 1, '澤乃井');
INSERT INTO features (slug, title, is_numbered, summary, ` + "`lead`" + `, conditions, sort_order, is_published) VALUES
  ('career', '仕事でモヤモヤした日に行きたい神社%d選', 1, '蕎麦屋と酒場も', '導入文', '{"worry": "career"}', 1, 1),
  ('solo', '一人で行ける神社', 0, '一人でも', '導入文', '{"k": ["solo"]}', 2, 1),
  ('hidden', '下書きの特集', 0, '-', '-', '{}', 3, 0);
INSERT INTO visit_logs (id, slug, visited_on, shrine_id, shop_id, title, body, is_published) VALUES
  (1, '2026-10-24-hie', '2026-10-24', 2, 2, '日枝神社 → 赤坂', '一段落目\n\n二段落目', 1),
  (2, '2026-10-30-draft', '2026-10-30', 1, NULL, '下書き', '-', 0);
INSERT INTO photos (photoable_type, photoable_id, path, caption, sort_order) VALUES
  ('shrine', 1, 'photos/atago-2.jpg', NULL, 2),
  ('shrine', 1, 'photos/atago-1.jpg', '出世の石段', 1),
  ('visit_log', 1, 'photos/hie-log.jpg', '赤坂の夜', 1),
  ('shop', 1, 'photos/shop-2.jpg', '店の外観', 2),
  ('shop', 1, 'photos/shop.jpg', '鴨せいろ', 1),
  ('shop', 2, 'photos/akasaka.jpg', NULL, 1);
INSERT INTO photos (photoable_type, photoable_id, path, width, height, caption, credit, license, source_url, sort_order) VALUES
  ('deity', 1, 'photos/homusubi.webp', NULL, NULL, NULL, '生成AIで作成', NULL, NULL, 1),
  ('shrine', 1, 'photos/atago-3.webp', 1600, 1200, '愛宕神社の社殿', 'Example Author', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Atago.jpg', 3);
INSERT INTO deities (id, name, slug, kana, summary, aliases, description, myth) VALUES (1, '火産霊命', 'homusubinomikoto', 'ほむすびのみこと', '火の神', '軻遇突智・火之迦具土神', '一段落目\n\n二段落目', '神話'), (2, '豊受大神', NULL, NULL, NULL, NULL, NULL, NULL), (3, '大山咋神', 'ooyamakuinokami', 'おおやまくいのかみ', NULL, NULL, NULL, NULL);
INSERT INTO deity_worry (deity_id, worry_id) VALUES (1, 3), (1, 1);
INSERT INTO shrine_deity (shrine_id, deity_id, sort_order) VALUES (1, 2, 2), (1, 1, 1), (2, 3, 0);
INSERT INTO shrine_groups (id, slug, name, sort_order) VALUES (1, 'jingu', '神宮', 2), (2, 'tokyo-jissha', '東京十社', 1);
INSERT INTO shrine_shrine_group (shrine_id, shrine_group_id) VALUES (2, 1), (2, 2), (3, 2);
INSERT INTO sakes (id, prefecture_id, name, brewery, municipality, description, shrine_id, shrine_note) VALUES
  (1, 2, '月桂冠', '月桂冠', '京都市伏見区', NULL, 1, '御神酒の蔵元'),
  (2, 1, '澤乃井', '小澤酒造', '青梅市', '一段落目\n\n二段落目', NULL, NULL),
  (3, 1, '下書きの神社の酒', '蔵', NULL, NULL, 3, '非公開の神社');
INSERT INTO photos (photoable_type, photoable_id, path, width, height, caption, credit, license, source_url, sort_order) VALUES
  ('sake', 2, 'photos/sawanoi.webp', 1280, 960, NULL, 'Example Author', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Sawanoi.jpg', 1);
`

// useCatalog は DB から読んだデータで API の変数を置き換え、テストの後に元に戻す
func useCatalog(t *testing.T, db *sql.DB) *catalog {
	t.Helper()
	orig := catalog{worries, worryDays, areas, areaPrefs, shrines, featureDefs, logDefs, deityProfiles, localSakeDefs}
	t.Cleanup(func() { orig.apply() })
	c, err := loadCatalog(context.Background(), db)
	if err != nil {
		t.Fatalf("loadCatalog: %v", err)
	}
	c.apply()
	return c
}

func getJSON(t *testing.T, h http.Handler, target string, v any) int {
	t.Helper()
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, target, nil))
	if rec.Code == http.StatusOK && v != nil {
		if err := json.NewDecoder(rec.Body).Decode(v); err != nil {
			t.Fatalf("%s: decode: %v", target, err)
		}
	}
	return rec.Code
}

func TestLoadCatalogFromDB(t *testing.T) {
	t.Setenv("IMAGE_BASE_URL", "https://img.example.test/")
	c := useCatalog(t, openTestDB(t))

	if len(c.worries) != 3 || c.worries[0].Slug != "career" || c.worries[0].Icon != "出" {
		t.Errorf("worries = %+v", c.worries)
	}
	if got := optionSlugs(c.areas); got != "chiyoda,minato,taito,kyoto-ukyo" {
		t.Errorf("エリアは都道府県コード → 市区町村コードの順（#86）: %s", got)
	}
	if len(c.shrines) != 2 || c.shrines[0].ID != "hie" || c.shrines[1].ID != "atago" {
		t.Fatalf("公開中の神社だけを新着順に: %+v", c.shrines)
	}

	atago := c.shrines[1]
	if atago.Worry != "career" {
		t.Errorf("メインの悩みを使う: %s", atago.Worry)
	}
	if atago.Stations != "神谷町駅・虎ノ門ヒルズ駅" || atago.Nearest != "神谷町駅" || atago.WalkMin != 5 {
		t.Errorf("駅: %q %q %d", atago.Stations, atago.Nearest, atago.WalkMin)
	}
	if !atago.Has("goshuin") || !atago.Has("sake") || atago.Has("solo") || !atago.Has(kodawariNearStation) {
		t.Errorf("こだわり: %v walk=%d", atago.Tags, atago.WalkMin)
	}
	if len(atago.Shops) != 1 || atago.Shops[0].Distance != "徒歩3分" || atago.Shops[0].Recommend != "鴨せいろと日本酒" {
		t.Errorf("お店: %+v", atago.Shops)
	} else if img := atago.Shops[0].Image; img == nil || *img != (Photo{URL: "https://img.example.test/photos/shop.jpg", Alt: "鴨せいろ"}) {
		t.Errorf("お店の写真は並び順の先頭の1枚: %+v", img)
	}
	if atago.Sake == nil || !atago.Sake.HasOmiki || atago.Sake.Brand != "澤乃井" {
		t.Errorf("地酒: %+v", atago.Sake)
	}
	if len(atago.Photos) != 3 || atago.Photos[0] != (Photo{URL: "https://img.example.test/photos/atago-1.jpg", Alt: "出世の石段"}) || atago.Photos[1].Alt != "愛宕神社" {
		t.Errorf("写真（並び順・説明がなければ神社名）: %+v", atago.Photos)
	}
	// 幅が分かる WebP の写真は、幅を縮めた写真の srcset を出す（#69）
	if p := atago.Photos[2]; p.Width != 1600 || p.Height != 1200 ||
		p.Srcset != "https://img.example.test/photos/atago-3-w480.webp 480w, https://img.example.test/photos/atago-3-w960.webp 960w, https://img.example.test/photos/atago-3.webp 1600w" {
		t.Errorf("写真の幅・srcset: %+v", p)
	}

	if len(atago.Deities) != 2 || atago.Deities[0] != (Deity{Name: "火産霊命", Kana: "ほむすびのみこと", Slug: "homusubinomikoto"}) || atago.Deities[1] != (Deity{Name: "豊受大神"}) {
		t.Errorf("祭神（並び順・読みがなが空なら空）: %+v", atago.Deities)
	}
	if len(atago.Groups) != 0 {
		t.Errorf("くくりがなければ空: %+v", atago.Groups)
	}
	if atago.Location == nil || *atago.Location != (Location{Lat: 35.664918, Lng: 139.748543}) {
		t.Errorf("緯度・経度: %+v", atago.Location)
	}

	hie := c.shrines[0]
	if len(hie.Groups) != 2 || hie.Groups[0] != (Option{Slug: "tokyo-jissha", Label: "東京十社"}) || hie.Groups[1].Slug != "jingu" {
		t.Errorf("くくり（くくりの並び順）: %+v", hie.Groups)
	}
	if hie.Nearest != "溜池山王駅" || hie.WalkMin != -1 || hie.Access() != "溜池山王駅" || hie.Has(kodawariNearStation) {
		t.Errorf("徒歩分数が分からない駅: %q %d %q", hie.Nearest, hie.WalkMin, hie.Access())
	}
	if hie.Location != nil {
		t.Errorf("経度がなければ緯度・経度なし: %+v", hie.Location)
	}
	if !hie.Has("solo") || hie.Highlight != "" {
		t.Errorf("日枝神社: %+v", hie)
	}

	if len(c.featureDefs) != 2 || c.featureDefs[0].Query.Get("worry") != "career" || c.featureDefs[1].Query.Get("k") != "solo" {
		t.Errorf("features = %+v", c.featureDefs)
	}
	if len(c.logDefs) != 1 {
		t.Fatalf("公開中の参拝記録だけ: %+v", c.logDefs)
	}
	l := c.logDefs[0]
	if l.Shrine != "hie" || l.Date != "2026-10-24" || len(l.Body) != 2 || l.Shop.Name != "赤坂酒場" || l.Shop.Distance != "徒歩5分" || len(l.Photos) != 1 {
		t.Errorf("参拝記録: %+v", l)
	}
	// 説明のない写真は店名を alt にする
	if l.Shop.Image == nil || l.Shop.Image.URL != "https://img.example.test/photos/akasaka.jpg" || l.Shop.Image.Alt != "赤坂酒場" {
		t.Errorf("参拝記録のお店の写真: %+v", l.Shop.Image)
	}

}

func TestAPIFromDB(t *testing.T) {
	useCatalog(t, openTestDB(t))
	mux := newMux("")

	var top TopResponse
	getJSON(t, mux, "/api/top", &top)
	if len(top.Popular) != 2 || top.Popular[0].ID != "atago" || top.Popular[0].Image == nil {
		t.Errorf("人気の神社（写真つき）: %+v", top.Popular)
	}
	if top.MainFeature.Title != "仕事でモヤモヤした日に行きたい神社2選" || len(top.SubFeatures) != 1 || len(top.RecentLogs) != 1 {
		t.Errorf("TOP: %+v", top)
	}
	// TOP のエリアは都道府県ごと。神社のある都道府県・市区町村だけ（#82）
	if len(top.AreaGroups) != 1 || top.AreaGroups[0].Name != "東京都" || top.AreaGroups[0].Path != "/tokyo" || top.AreaGroups[0].Count != 2 ||
		len(top.AreaGroups[0].Areas) != 2 || top.AreaGroups[0].Areas[0].Slug != "chiyoda" || top.AreaGroups[0].Areas[1].Slug != "minato" {
		t.Errorf("TOP のエリア: %+v", top.AreaGroups)
	}
	var ag []AreaGroupCount
	getJSON(t, mux, "/api/areas", &ag)
	if len(ag) != 2 || ag[0].Name != "東京都" || len(ag[0].Areas) != 3 || ag[1].Name != "京都府" || ag[1].Path != "/kyoto" || ag[1].Count != 0 || ag[1].Areas[0].Label != "右京区" {
		t.Errorf("エリアから探す（都道府県 → 市区町村。神社のない都道府県・市区町村も出す）: %+v", ag)
	}

	var list ShrineListResponse
	getJSON(t, mux, "/api/shrines?k=solo", &list)
	if list.Total != 1 || list.Items[0].ID != "hie" || list.Items[0].Image != nil {
		t.Errorf("一覧（一人でも入りやすい）: %+v", list.Items)
	}
	getJSON(t, mux, "/api/shrines?sort=near", &list)
	if list.Items[0].ID != "atago" {
		t.Errorf("近い順で徒歩分数が分からない神社は最後: %+v", list.Items)
	}

	// 都道府県の一覧ページ（/{都道府県}）は pref だけで絞る（#82）
	list = ShrineListResponse{}
	getJSON(t, mux, "/api/shrines?pref=tokyo", &list)
	if list.Total != 2 || list.Prefecture == nil || *list.Prefecture != (Option{Slug: "tokyo", Label: "東京都", Path: "/tokyo"}) {
		t.Errorf("都道府県で絞る: total=%d prefecture=%+v", list.Total, list.Prefecture)
	}
	for _, o := range list.Filters.Area {
		if prefOf(o.Slug).Pref != "tokyo" {
			t.Errorf("エリアのチップはその都道府県の市区町村だけ: %+v", list.Filters.Area)
		}
	}
	list = ShrineListResponse{}
	getJSON(t, mux, "/api/shrines?pref=kyoto", &list)
	if list.Total != 0 || list.Prefecture == nil || list.Prefecture.Label != "京都府" {
		t.Errorf("神社のない都道府県も、エリアがあれば選べる: total=%d prefecture=%+v", list.Total, list.Prefecture)
	}
	list = ShrineListResponse{}
	getJSON(t, mux, "/api/shrines?pref=osaka", &list)
	if list.Total != 2 || list.Prefecture != nil {
		t.Errorf("エリアのない都道府県は無視: total=%d prefecture=%+v", list.Total, list.Prefecture)
	}
	list = ShrineListResponse{}
	getJSON(t, mux, "/api/shrines?pref=tokyo&city=minato", &list)
	if list.Total != 1 || list.Prefecture == nil || list.Prefecture.Path != "/tokyo" {
		t.Errorf("市区町村のページでも、その都道府県を返す（パンくず用）: total=%d prefecture=%+v", list.Total, list.Prefecture)
	}

	var d ShrineDetail
	getJSON(t, mux, "/api/shrines/atago", &d)
	if len(d.Images) != 3 || d.MainPhoto != "メイン写真（出世の石段）" || len(d.Days) != 2 {
		t.Errorf("詳細: images=%v mainPhoto=%q days=%v", d.Images, d.MainPhoto, d.Days)
	}
	if len(d.Sake) != 3 || d.Sake[0].Value != "あり" || d.Sake[1].Value != "澤乃井" {
		t.Errorf("地酒: %+v", d.Sake)
	}
	if len(d.Deities) != 2 || d.Info[1] != (InfoRow{Label: "ご祭神", Value: "火産霊命（ほむすびのみこと）・豊受大神"}) {
		t.Errorf("祭神: deities=%+v info=%+v", d.Deities, d.Info)
	}
	if d.Location == nil || d.Location.Lat != 35.664918 || d.Location.Lng != 139.748543 {
		t.Errorf("緯度・経度: %+v", d.Location)
	}
	if code := getJSON(t, mux, "/api/shrines/draft", nil); code != http.StatusNotFound {
		t.Errorf("非公開の神社は 404: %d", code)
	}

	// 神社の URL は /{都道府県}/{市区町村}/{神社}（#67）
	var pd ShrineDetail
	getJSON(t, mux, "/api/shrines/atago", &pd)
	// 公式サイト（#78）
	if pd.OfficialURL != "https://www.atago-jinja.com/" {
		t.Errorf("公式サイト: %q", pd.OfficialURL)
	}
	var hd ShrineDetail
	getJSON(t, mux, "/api/shrines/hie", &hd)
	if hd.OfficialURL != "" {
		t.Errorf("公式サイトがない神社: %q", hd.OfficialURL)
	}
	// 公式Instagram（#92）
	if pd.OfficialInstagramURL != "https://www.instagram.com/atagojinja/" || pd.InstagramURL != "https://www.instagram.com/jinja_meshinomi/" {
		t.Errorf("公式Instagram: %q %q", pd.OfficialInstagramURL, pd.InstagramURL)
	}
	if hd.OfficialInstagramURL != "" {
		t.Errorf("公式Instagram がない神社: %q", hd.OfficialInstagramURL)
	}
	if pd.Path != "/tokyo/minato/atago" || pd.Prefecture != (Option{Slug: "tokyo", Label: "東京都"}) {
		t.Errorf("path = %s, prefecture = %+v", pd.Path, pd.Prefecture)
	}
	if p := areaPrefs["kyoto-ukyo"]; p != (areaPref{Pref: "kyoto", PrefLabel: "京都府", City: "ukyo"}) {
		t.Errorf("kyoto-ukyo = %+v", p)
	}
	// エリアの一覧ページの URL（#68）
	if pd.Area.Path != "/tokyo/minato" {
		t.Errorf("area.path = %s", pd.Area.Path)
	}

	var ld VisitLogDetail
	getJSON(t, mux, "/api/logs/2026-10-24-hie", &ld)
	if len(ld.Images) != 1 || ld.Images[0].Alt != "赤坂の夜" || ld.Body[1] != "二段落目" {
		t.Errorf("参拝記録: %+v", ld)
	}

	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/sitemap.xml", nil))
	body := rec.Body.String()
	if !strings.Contains(body, "/tokyo<") || strings.Contains(body, "/kyoto<") {
		t.Errorf("sitemap の都道府県のページ（神社が公開中のものだけ）: %s", body)
	}
	if !strings.Contains(body, "/worries/career<") || !strings.Contains(body, "/tokyo/minato<") || strings.Contains(body, "/tokyo/taito<") {
		t.Errorf("sitemap の一覧ページ（神社が公開中のものだけ）: %s", body)
	}
	if !strings.Contains(body, "/tokyo/minato/atago<") || strings.Contains(body, "/draft<") || strings.Contains(body, "/features/hidden") {
		t.Errorf("sitemap は公開中だけ: %s", body)
	}
}

// 管理画面のマイグレーションより先にデプロイしても、祭神・くくりなしで読める
func TestLoadCatalogWithoutDeityAndGroupTables(t *testing.T) {
	db := openTestDB(t)
	if _, err := db.Exec("DROP TABLE shrine_deity, deities, shrine_shrine_group, shrine_groups"); err != nil {
		t.Fatal(err)
	}
	c, err := loadCatalog(context.Background(), db)
	if err != nil {
		t.Fatalf("テーブルがなくても読める: %v", err)
	}
	if len(c.shrines) != 2 || c.shrines[1].Deities != nil || c.shrines[0].Groups != nil {
		t.Errorf("祭神・くくりなし: %+v", c.shrines)
	}
}

// 管理画面で deities.slug を足す前の DB でも、slug なしで読める
func TestLoadCatalogWithoutDeitySlug(t *testing.T) {
	db := openTestDB(t)
	if _, err := db.Exec("ALTER TABLE deities DROP COLUMN slug"); err != nil {
		t.Fatal(err)
	}
	c, err := loadCatalog(context.Background(), db)
	if err != nil {
		t.Fatalf("slug の列がなくても読める: %v", err)
	}
	if d := c.shrines[1].Deities; len(d) != 2 || d[0].Name != "火産霊命" || d[0].Slug != "" {
		t.Errorf("祭神は読めて slug は空: %+v", d)
	}
}

func TestDeityProfileFromDB(t *testing.T) {
	useCatalog(t, openTestDB(t))
	mux := newMux("")
	var d DeityDetail
	if code := getJSON(t, mux, "/api/deities/homusubinomikoto", &d); code != http.StatusOK {
		t.Fatalf("status = %d", code)
	}
	if d.Summary != "火の神" || len(d.Aliases) != 2 || d.Aliases[1] != "火之迦具土神" || len(d.Description) != 2 || len(d.Myth) != 1 {
		t.Errorf("紹介: %+v", d)
	}
	if len(d.Worries) != 2 || d.Worries[0].Slug != "career" || d.Worries[1].Slug != "money" {
		t.Errorf("ご利益（悩みの並び順）: %+v", d.Worries)
	}
	if len(d.Images) != 1 || d.Images[0].Alt != "火産霊命" || d.Images[0].Credit != "生成AIで作成" {
		t.Errorf("神様の画像（説明がなければ神様の名前）: %+v", d.Images)
	}
	if len(d.Gallery) != 1 || d.Gallery[0].Shrine.ID != "atago" {
		t.Errorf("ギャラリー（祀っている神社の写真）: %+v", d.Gallery)
	}

	var list []DeityCount
	getJSON(t, mux, "/api/deities", &list)
	for _, c := range list {
		if c.Slug == "homusubinomikoto" && (c.Summary != "火の神" || c.Image == nil) {
			t.Errorf("一覧のカードにひとこと紹介と画像: %+v", c)
		}
	}

	var sd ShrineDetail
	getJSON(t, mux, "/api/shrines/atago", &sd)
	if len(sd.Images) != 3 || sd.Images[2].License != "CC BY-SA 4.0" || sd.Images[2].SourceURL == "" || sd.Images[0].Credit != "" {
		t.Errorf("写真の出典: %+v", sd.Images)
	}
}

// 管理画面で紹介の列・deity_worry・写真の出典を足す前の DB でも読める
func TestLoadCatalogWithoutDeityProfileColumns(t *testing.T) {
	db := openTestDB(t)
	for _, q := range []string{
		"ALTER TABLE deities DROP COLUMN summary, DROP COLUMN aliases, DROP COLUMN description, DROP COLUMN myth",
		"DROP TABLE deity_worry",
		"ALTER TABLE photos DROP COLUMN credit, DROP COLUMN license, DROP COLUMN source_url",
	} {
		if _, err := db.Exec(q); err != nil {
			t.Fatal(err)
		}
	}
	c, err := loadCatalog(context.Background(), db)
	if err != nil {
		t.Fatalf("列やテーブルがなくても読める: %v", err)
	}
	if len(c.deityProfiles) != 0 || len(c.shrines[1].Photos) != 3 {
		t.Errorf("紹介なし・写真は読める: %+v / %+v", c.deityProfiles, c.shrines[1].Photos)
	}
}

func optionSlugs(opts []Option) string {
	s := make([]string, 0, len(opts))
	for _, o := range opts {
		s = append(s, o.Slug)
	}
	return strings.Join(s, ",")
}

// 管理画面でコードの列を足す前の DB では、並び順（sort_order）で並べる（#86）
func TestLoadCatalogWithoutCode(t *testing.T) {
	db := openTestDB(t)
	if _, err := db.Exec("ALTER TABLE prefectures DROP COLUMN code"); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec("ALTER TABLE areas DROP COLUMN code"); err != nil {
		t.Fatal(err)
	}
	c, err := loadCatalog(context.Background(), db)
	if err != nil {
		t.Fatalf("コードの列がなくても読める: %v", err)
	}
	if got := optionSlugs(c.areas); got != "kyoto-ukyo,minato,taito,chiyoda" {
		t.Errorf("並び順で並べる: %s", got)
	}
}

// 管理画面で並び順の列を消したあとの DB でも、コード順で読める（#86）
func TestLoadCatalogWithoutSortOrder(t *testing.T) {
	db := openTestDB(t)
	if _, err := db.Exec("ALTER TABLE prefectures DROP COLUMN sort_order"); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec("ALTER TABLE areas DROP COLUMN sort_order"); err != nil {
		t.Fatal(err)
	}
	c, err := loadCatalog(context.Background(), db)
	if err != nil {
		t.Fatalf("並び順の列がなくても読める: %v", err)
	}
	if got := optionSlugs(c.areas); got != "chiyoda,minato,taito,kyoto-ukyo" {
		t.Errorf("コード順で並べる: %s", got)
	}
}

// 管理画面で公式サイトの列を足す前の DB でも読める（#78）
func TestLoadCatalogWithoutOfficialURL(t *testing.T) {
	db := openTestDB(t)
	if _, err := db.Exec("ALTER TABLE shrines DROP COLUMN official_url"); err != nil {
		t.Fatal(err)
	}
	c, err := loadCatalog(context.Background(), db)
	if err != nil {
		t.Fatalf("公式サイトの列がなくても読める: %v", err)
	}
	if len(c.shrines) != 2 || c.shrines[1].OfficialURL != "" {
		t.Errorf("神社は読め、公式サイトはなし: %+v", c.shrines)
	}
}

// 管理画面で公式Instagram の列を足す前の DB でも読める（#90・#92）
func TestLoadCatalogWithoutInstagramURL(t *testing.T) {
	db := openTestDB(t)
	if _, err := db.Exec("ALTER TABLE shrines DROP COLUMN instagram_url"); err != nil {
		t.Fatal(err)
	}
	c, err := loadCatalog(context.Background(), db)
	if err != nil {
		t.Fatalf("公式Instagram の列がなくても読める: %v", err)
	}
	if len(c.shrines) != 2 || c.shrines[1].InstagramURL != "" || c.shrines[1].OfficialURL != "https://www.atago-jinja.com/" {
		t.Errorf("神社と公式サイトは読め、公式Instagram はなし: %+v", c.shrines)
	}
}

// 管理画面で緯度・経度の列を足す前の DB でも、地図なしで読める（#80）
func TestLoadCatalogWithoutLocation(t *testing.T) {
	db := openTestDB(t)
	if _, err := db.Exec("ALTER TABLE shrines DROP COLUMN latitude, DROP COLUMN longitude"); err != nil {
		t.Fatal(err)
	}
	c, err := loadCatalog(context.Background(), db)
	if err != nil {
		t.Fatalf("緯度・経度の列がなくても読める: %v", err)
	}
	if len(c.shrines) != 2 || c.shrines[1].Location != nil {
		t.Errorf("神社は読め、緯度・経度はなし: %+v", c.shrines)
	}
}

// 神社の創建を読む。西暦がない神社（神代など）は Year が nil（#102）
func TestLoadCatalogFounded(t *testing.T) {
	db := openTestDB(t)
	c, err := loadCatalog(context.Background(), db)
	if err != nil {
		t.Fatal(err)
	}
	for _, s := range c.shrines {
		f := s.Founded
		switch {
		case f == nil:
			t.Errorf("%s の創建がない", s.ID)
		case f.Label == "神代" && f.Year != nil:
			t.Errorf("神代なのに西暦がある: %d", *f.Year)
		case f.Label != "神代" && (f.Year == nil || *f.Year != 1603 || f.Note == ""):
			t.Errorf("創建: %+v", f)
		}
	}
}

// 管理画面で創建の列を足す前の DB でも、創建なしで読める（#102）
func TestLoadCatalogWithoutFounded(t *testing.T) {
	db := openTestDB(t)
	if _, err := db.Exec("ALTER TABLE shrines DROP COLUMN founded_year, DROP COLUMN founded_label, DROP COLUMN founded_note"); err != nil {
		t.Fatal(err)
	}
	c, err := loadCatalog(context.Background(), db)
	if err != nil {
		t.Fatalf("創建の列がなくても読める: %v", err)
	}
	if len(c.shrines) != 2 || c.shrines[0].Founded != nil {
		t.Errorf("神社は読め、創建はなし: %+v", c.shrines)
	}
}

// 管理画面で写真の幅・高さの列を足す前の DB でも読める（#69）
func TestLoadCatalogWithoutPhotoSize(t *testing.T) {
	db := openTestDB(t)
	if _, err := db.Exec("ALTER TABLE photos DROP COLUMN width, DROP COLUMN height"); err != nil {
		t.Fatal(err)
	}
	c, err := loadCatalog(context.Background(), db)
	if err != nil {
		t.Fatalf("幅・高さの列がなくても読める: %v", err)
	}
	ps := c.shrines[1].Photos
	if len(ps) != 3 || ps[2].Credit != "Example Author" || ps[2].Width != 0 || ps[2].Srcset != "" {
		t.Errorf("出典は読め、幅・srcset はなし: %+v", ps)
	}
}

func TestLoadDeityProfilesWithoutDeityWorry(t *testing.T) {
	db := openTestDB(t)
	if _, err := db.Exec("DROP TABLE deity_worry"); err != nil {
		t.Fatal(err)
	}
	c, err := loadCatalog(context.Background(), db)
	if err != nil {
		t.Fatal(err)
	}
	if p := c.deityProfiles["homusubinomikoto"]; p.Summary != "火の神" || len(p.Worries) != 0 {
		t.Errorf("紹介は読めてご利益は空: %+v", p)
	}
}

func TestSplitAliases(t *testing.T) {
	if got := splitAliases(" 天神さま・天満大自在天神、菅公 ,"); len(got) != 3 || got[2] != "菅公" {
		t.Errorf("aliases = %q", got)
	}
}

func TestDeitiesFromDB(t *testing.T) {
	useCatalog(t, openTestDB(t))
	mux := newMux("")
	var list []DeityCount
	getJSON(t, mux, "/api/deities", &list)
	if len(list) != 2 {
		t.Errorf("slug のある祭神だけ（豊受大神は slug なし）: %+v", list)
	}
	var d DeityDetail
	if code := getJSON(t, mux, "/api/deities/homusubinomikoto", &d); code != http.StatusOK || d.Items[0].ID != "atago" {
		t.Errorf("祭神ページ: %d %+v", code, d)
	}
}

func TestIsMissingTable(t *testing.T) {
	if !isMissingTable(fmt.Errorf("wrap: %w", &mysql.MySQLError{Number: 1146})) {
		t.Error("1146 はテーブルがないエラー")
	}
	if !isUnknownColumn(&mysql.MySQLError{Number: 1054}) || isUnknownColumn(nil) {
		t.Error("1054 は列がないエラー")
	}
	if isMissingTable(&mysql.MySQLError{Number: 1054}) || isMissingTable(nil) {
		t.Error("ほかのエラーはテーブルがないエラーではない")
	}
}

func TestCatalogStoreRefresh(t *testing.T) {
	db := openTestDB(t)
	orig := catalog{worries, worryDays, areas, areaPrefs, shrines, featureDefs, logDefs, deityProfiles, localSakeDefs}
	t.Cleanup(func() { orig.apply() })

	h := withCatalog(db, newMux(""))
	var list ShrineListResponse
	if code := getJSON(t, h, "/api/shrines", &list); code != http.StatusOK || list.Total != 2 {
		t.Fatalf("最初のリクエストで DB から読む: code=%d total=%d", code, list.Total)
	}

	// DB が使えなくなったら、一度も読めていないストアは仮のデータを返さず 503
	broken, _ := sql.Open("mysql", "nobody:x@tcp(127.0.0.1:1)/none?timeout=1s")
	t.Cleanup(func() { broken.Close() })
	rec := httptest.NewRecorder()
	withCatalog(broken, newMux("")).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/shrines", nil))
	if rec.Code != http.StatusServiceUnavailable {
		t.Errorf("DB に一度もつながらなければ 503: %d", rec.Code)
	}
	// 503 を CDN にキャッシュさせると、DB が戻ってもしばらくエラーのままになる
	if cc := rec.Header().Get("Cache-Control"); cc != "" {
		t.Errorf("503 にはキャッシュの指定を付けない: %q", cc)
	}
}

func TestCleanAfterVisit(t *testing.T) {
	cases := map[string]string{
		"（参拝後の過ごし方はあとで記入）": "",
		"後で記入":       "",
		"  赤坂で軽く一杯 ": "赤坂で軽く一杯",
		"":           "",
	}
	for in, want := range cases {
		if got := cleanAfterVisit(in); got != want {
			t.Errorf("cleanAfterVisit(%q) = %q, want %q", in, got, want)
		}
	}
}

// 手で選ぶ特集：選んだ順に公開中の神社だけを、文章と一緒に返す
func TestCuratedFeature(t *testing.T) {
	db := openTestDB(t)
	if _, err := db.Exec("INSERT INTO features (id, slug, title, is_numbered, summary, `lead`, is_curated, closing, meta_description, conditions, sort_order, is_published) VALUES" + `
		(10, 'tozan', '登山みたいに行く神社%d選', 1, '概要', '導入文', 1, '締め1\n\n締め2', '説明文', '[]', 4, 1);
		INSERT INTO feature_shrine (feature_id, shrine_id, heading, body, difficulty, sort_order) VALUES
		(10, 1, '86段から', '一段落目\n\n二段落目', 1, 2), (10, 2, NULL, NULL, NULL, 1), (10, 3, '非公開の神社', '-', 3, 0);`); err != nil {
		t.Fatal(err)
	}
	useCatalog(t, db)
	rec := serve(newMux(""), http.MethodGet, "/api/features/tozan")
	var got FeatureDetail
	if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
		t.Fatal(err)
	}
	if got.Title != "登山みたいに行く神社2選" || got.MetaDescription != "説明文" || got.ListQuery != "" || len(got.Closing) != 2 || len(got.Items) != 2 {
		t.Errorf("特集: %+v", got)
	}
	if len(got.Sections) != 2 || got.Sections[0].Shrine.ID != "hie" || got.Sections[1].Shrine.ID != "atago" {
		t.Fatalf("選んだ順に、公開中の神社だけ: %+v", got.Sections)
	}
	if s := got.Sections[1]; s.Heading != "86段から" || len(s.Body) != 2 || s.Difficulty != 1 {
		t.Errorf("神社ごとの文章: %+v", s)
	}
	if body := serve(newMux(""), http.MethodGet, "/api/sitemap.xml").Body.String(); !strings.Contains(body, "/features/tozan<") {
		t.Error("sitemap に載る")
	}
}

// 管理画面のマイグレーションより先にデプロイしても、条件の特集はこれまでどおり読める
func TestLoadCatalogWithoutCuration(t *testing.T) {
	db := openTestDB(t)
	if _, err := db.Exec("DROP TABLE feature_shrine; ALTER TABLE features DROP COLUMN is_article, DROP COLUMN content, DROP COLUMN is_curated, DROP COLUMN closing, DROP COLUMN meta_description"); err != nil {
		t.Fatal(err)
	}
	c, err := loadCatalog(context.Background(), db)
	if err != nil {
		t.Fatal(err)
	}
	if len(c.featureDefs) != 2 || c.featureDefs[0].Query.Get("worry") != "career" || c.featureDefs[0].Curated {
		t.Errorf("features = %+v", c.featureDefs)
	}
}

// 自由に書く特集：書いた順に部品を返す。公開していない神社・知らない部品・危ないリンクは出さない
func TestArticleFeature(t *testing.T) {
	db := openTestDB(t)
	content := `{"type":"doc","content":[
		{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"見出し"}]},
		{"type":"paragraph","content":[{"type":"text","text":"一行目"},{"type":"hardBreak"},{"type":"text","text":"太字","marks":[{"type":"bold"}]},{"type":"text","text":"危ない","marks":[{"type":"link","attrs":{"href":"javascript:alert(1)"}}]},{"type":"text","text":"公式","marks":[{"type":"link","attrs":{"href":"https://example.com/"}}]}]},
		{"type":"paragraph"},
		{"type":"customBlock","attrs":{"id":"levels","config":{"items":[{"shrine_id":"1","difficulty":"2"},{"shrine_id":3,"difficulty":3}]}}},
		{"type":"customBlock","attrs":{"id":"shrine","config":{"shrine_id":"1"}}},
		{"type":"customBlock","attrs":{"id":"shrine","config":{"shrine_id":3}}},
		{"type":"customBlock","attrs":{"id":"unknown","config":{}}},
		{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"A"}]},{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"A-1"}]}]}]}]}]},
		{"type":"customBlock","attrs":{"id":"photo","config":{"path":"photos/a.webp","caption":"参道","credit":null,"width":1600,"height":900}}}
	]}`
	if _, err := db.Exec("INSERT INTO features (id, slug, title, is_numbered, summary, `lead`, is_curated, is_article, content, conditions, sort_order, is_published) VALUES"+
		" (11, 'tozan', '登山みたいに行く神社', 0, '概要', '前の導入文', 1, 1, ?, '{}', 4, 1), (12, 'broken', '本文が違う形', 0, '概要', '', 0, 1, '[1]', '{}', 5, 1)", content); err != nil {
		t.Fatal(err)
	}
	useCatalog(t, db)
	var got FeatureDetail
	if err := json.NewDecoder(serve(newMux(""), http.MethodGet, "/api/features/tozan").Body).Decode(&got); err != nil {
		t.Fatal(err)
	}
	types := []string{}
	for _, b := range got.Article {
		types = append(types, b.Type)
	}
	if strings.Join(types, ",") != "heading,paragraph,levels,shrine,list,photo" {
		t.Fatalf("部品の並び: %v", types)
	}
	if got.Lead != "" || got.Sections != nil || got.ListQuery != "" || len(got.Items) != 1 || got.Items[0].ID != "atago" {
		t.Errorf("特集: %+v", got)
	}
	if text := got.Article[1].Text; len(text) != 4 || text[0].Text != "一行目\n" || !text[1].Bold || text[2].Href != "" || text[3].Href != "https://example.com/" {
		t.Errorf("文字の飾り: %+v", text)
	}
	if l := got.Article[2].Levels; len(l) != 1 || l[0].Difficulty != 2 {
		t.Errorf("きつさの表は公開中の神社だけ: %+v", l)
	}
	if items := got.Article[4].Items; len(items) != 2 || items[1][0].Text != "A-1" {
		t.Errorf("箇条書き: %+v", items)
	}
	if p := got.Article[5].Photo; p == nil || !strings.HasSuffix(p.URL, "/photos/a.webp") || !strings.Contains(p.Srcset, "-w960.webp 960w") || got.Image == nil || got.Image.URL != p.URL {
		t.Errorf("写真: %+v", p)
	}
	if rec := serve(newMux(""), http.MethodGet, "/api/features/broken"); rec.Code != http.StatusOK {
		t.Errorf("本文が読めなくても記事は返す: %d", rec.Code)
	}
}

// 管理画面のマイグレーションより先にデプロイしても、手で選ぶ特集はこれまでどおり読める
func TestLoadCatalogWithoutArticle(t *testing.T) {
	db := openTestDB(t)
	if _, err := db.Exec("ALTER TABLE features DROP COLUMN is_article, DROP COLUMN content; UPDATE features SET is_curated = 1, closing = '締め' WHERE slug = 'career'"); err != nil {
		t.Fatal(err)
	}
	c, err := loadCatalog(context.Background(), db)
	if err != nil {
		t.Fatal(err)
	}
	if len(c.featureDefs) != 2 || !c.featureDefs[0].Curated || len(c.featureDefs[0].Closing) != 1 {
		t.Errorf("features = %+v", c.featureDefs)
	}
}
