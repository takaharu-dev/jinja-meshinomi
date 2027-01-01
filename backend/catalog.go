package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/go-sql-driver/mysql"
)

// 管理画面（takaharu-dev/jinja-meshinomi-admin）の DB から、API が使うデータをまとめて読む。
//
// 読んだデータは data.go・features.go・logs.go などの変数（shrines・featureDefs・logDefs など）を
// 丸ごと置き換える。各 API はこれまでどおりその変数を使うので、返す JSON の形は変わらない。
// テーブルの定義とルールは管理画面のリポジトリの README（「テーブル」「DB を共有する構成」）を参照。

// catalogTTL は DB から読み直す間隔。管理画面で直したデータは、長くてもこの時間で API に出る
const catalogTTL = time.Minute

const defaultImageBaseURL = "https://img.jinja-meshinomi.com"

// imageBaseURL は写真を配信するドメイン（Cloudflare R2 のカスタムドメイン）
func imageBaseURL() string {
	return strings.TrimRight(envOr("IMAGE_BASE_URL", defaultImageBaseURL), "/")
}

// photoURL は DB の photos.path（例：photos/abc.jpg）から公開 URL を作る
func photoURL(base, path string) string {
	u, err := url.JoinPath(base, strings.TrimLeft(path, "/"))
	if err != nil {
		return base + "/" + strings.TrimLeft(path, "/")
	}
	return u
}

// catalog は DB から読んだデータ一式
type catalog struct {
	worries     []Option
	worryDays   map[string][]string
	areas       []Option
	areaPrefs   map[string]areaPref
	shrines     []Shrine
	featureDefs []featureDef
	logDefs     []logDef

	deityProfiles map[string]deityProfile
	localSakes    []localSakeDef
}

// apply は読んだデータで API の変数を置き換える（呼ぶ側でロックを取る）
func (c *catalog) apply() {
	worries = c.worries
	worryDays = c.worryDays
	areas = c.areas
	areaPrefs = c.areaPrefs
	fillAreaPaths()
	shrines = c.shrines
	featureDefs = c.featureDefs
	logDefs = c.logDefs
	deityProfiles = c.deityProfiles
	if deityProfiles == nil {
		deityProfiles = map[string]deityProfile{}
	}
	localSakeDefs = c.localSakes
	topData = buildTopData()
}

// shopRow は shops の1行
type shopRow struct {
	Shop
	hasSake bool
	solo    bool
}

// loadCatalog は公開中（is_published）のデータだけを読む
func loadCatalog(ctx context.Context, db *sql.DB) (*catalog, error) {
	c := &catalog{worryDays: map[string][]string{}}
	base := imageBaseURL()

	// 悩み
	worryRows, err := db.QueryContext(ctx, `SELECT slug, label, icon FROM worries ORDER BY sort_order, id`)
	if err != nil {
		return nil, fmt.Errorf("worries: %w", err)
	}
	if err := scanAll(worryRows, func() error {
		var o Option
		if err := worryRows.Scan(&o.Slug, &o.Label, &o.Icon); err != nil {
			return err
		}
		c.worries = append(c.worries, o)
		return nil
	}); err != nil {
		return nil, fmt.Errorf("worries: %w", err)
	}

	// こんな日に行きたい（悩みごとの文章）
	sceneRows, err := db.QueryContext(ctx, `
		SELECT w.slug, s.text FROM worry_scenes s JOIN worries w ON w.id = s.worry_id
		ORDER BY s.worry_id, s.sort_order, s.id`)
	if err != nil {
		return nil, fmt.Errorf("worry_scenes: %w", err)
	}
	if err := scanAll(sceneRows, func() error {
		var slug, text string
		if err := sceneRows.Scan(&slug, &text); err != nil {
			return err
		}
		c.worryDays[slug] = append(c.worryDays[slug], text)
		return nil
	}); err != nil {
		return nil, fmt.Errorf("worry_scenes: %w", err)
	}

	// エリア（都道府県コード → 市区町村コードの順。コードがないものは最後）。
	// TOP とエリアから探すページは都道府県ごとにまとめる（#82）。
	// コードの列は後から足した（#86）ので、まだない DB では並び順（sort_order）で並べる
	const areaQuery = `
		SELECT a.slug, a.label, p.slug, p.label
		FROM areas a JOIN prefectures p ON p.id = a.prefecture_id
		ORDER BY %s`
	areaRows, err := db.QueryContext(ctx, fmt.Sprintf(areaQuery,
		"p.code IS NULL, p.code, p.id, a.code IS NULL, a.code, a.id"))
	if isUnknownColumn(err) {
		log.Printf("catalog: prefectures・areas の code がまだないので、並び順で並べる: %v", err)
		areaRows, err = db.QueryContext(ctx, fmt.Sprintf(areaQuery, "p.sort_order, p.id, a.sort_order, a.id"))
	}
	if err != nil {
		return nil, fmt.Errorf("areas: %w", err)
	}
	var areaRefs []areaRef
	if err := scanAll(areaRows, func() error {
		var o Option
		var ref areaRef
		if err := areaRows.Scan(&o.Slug, &o.Label, &ref.Pref, &ref.PrefLabel); err != nil {
			return err
		}
		ref.Slug = o.Slug
		areaRefs = append(areaRefs, ref)
		c.areas = append(c.areas, o)
		return nil
	}); err != nil {
		return nil, fmt.Errorf("areas: %w", err)
	}
	c.areaPrefs = buildAreaPrefs(areaRefs)

	// 神社（新着順）。公式サイトの列（official_url）と 公式Instagram の列（instagram_url）は後から足したので、
	// まだない DB ではそれなしで読む
	const shrineQuery = `
		SELECT s.id, s.slug, s.name, s.kana, a.slug, s.catch, s.benefit, s.address,
		       COALESCE(s.highlight, ''), s.after_visit, s.popularity, s.has_goshuin, %s, %s
		FROM shrines s JOIN areas a ON a.id = s.area_id
		WHERE s.is_published
		ORDER BY s.created_at DESC, s.id DESC`
	const officialCol, instagramCol = "COALESCE(s.official_url, '')", "COALESCE(s.instagram_url, '')"
	shrineRows, err := db.QueryContext(ctx, fmt.Sprintf(shrineQuery, officialCol, instagramCol))
	if isUnknownColumn(err) {
		log.Printf("catalog: shrines の公式Instagram の列がまだないので、公式Instagram なしで読む: %v", err)
		shrineRows, err = db.QueryContext(ctx, fmt.Sprintf(shrineQuery, officialCol, "''"))
	}
	if isUnknownColumn(err) {
		log.Printf("catalog: shrines の公式サイトの列がまだないので、公式サイトなしで読む: %v", err)
		shrineRows, err = db.QueryContext(ctx, fmt.Sprintf(shrineQuery, "''", "''"))
	}
	if err != nil {
		return nil, fmt.Errorf("shrines: %w", err)
	}
	shrineIndex := map[int64]int{} // shrines.id → c.shrines の位置
	if err := scanAll(shrineRows, func() error {
		var id int64
		var s Shrine
		var goshuin bool
		if err := shrineRows.Scan(&id, &s.ID, &s.Name, &s.Kana, &s.Area, &s.Catch, &s.Benefit, &s.Address,
			&s.Highlight, &s.AfterVisit, &s.Popularity, &goshuin, &s.OfficialURL, &s.InstagramURL); err != nil {
			return err
		}
		s.AfterVisit = cleanAfterVisit(s.AfterVisit)
		s.WalkMin = -1
		s.Tags = []string{}
		if goshuin {
			s.Tags = append(s.Tags, "goshuin")
		}
		shrineIndex[id] = len(c.shrines)
		c.shrines = append(c.shrines, s)
		return nil
	}); err != nil {
		return nil, fmt.Errorf("shrines: %w", err)
	}

	// 神社の悩み。API はメインの悩み（is_primary）を1つだけ使う。メインがなければ悩みの並び順で最初のもの
	swRows, err := db.QueryContext(ctx, `
		SELECT sw.shrine_id, w.slug FROM shrine_worry sw JOIN worries w ON w.id = sw.worry_id
		ORDER BY sw.is_primary DESC, w.sort_order, w.id`)
	if err != nil {
		return nil, fmt.Errorf("shrine_worry: %w", err)
	}
	if err := scanAll(swRows, func() error {
		var id int64
		var slug string
		if err := swRows.Scan(&id, &slug); err != nil {
			return err
		}
		if i, ok := shrineIndex[id]; ok && c.shrines[i].Worry == "" {
			c.shrines[i].Worry = slug
		}
		return nil
	}); err != nil {
		return nil, fmt.Errorf("shrine_worry: %w", err)
	}

	// 最寄り駅。Stations は表示順に「・」でつなぐ。Nearest は is_nearest の駅（なければ最初の駅）
	ssRows, err := db.QueryContext(ctx, `
		SELECT ss.shrine_id, st.name, ss.walk_minutes, ss.is_nearest
		FROM shrine_station ss JOIN stations st ON st.id = ss.station_id
		ORDER BY ss.sort_order, ss.id`)
	if err != nil {
		return nil, fmt.Errorf("shrine_station: %w", err)
	}
	stationNames := map[int][]string{}
	nearestSet := map[int]bool{}
	if err := scanAll(ssRows, func() error {
		var id int64
		var name string
		var walk sql.NullInt64
		var nearest bool
		if err := ssRows.Scan(&id, &name, &walk, &nearest); err != nil {
			return err
		}
		i, ok := shrineIndex[id]
		if !ok {
			return nil
		}
		stationNames[i] = append(stationNames[i], name)
		s := &c.shrines[i]
		if (nearest && !nearestSet[i]) || s.Nearest == "" {
			s.Nearest = name
			s.WalkMin = -1
			if walk.Valid {
				s.WalkMin = int(walk.Int64)
			}
			if nearest {
				nearestSet[i] = true
			}
		}
		return nil
	}); err != nil {
		return nil, fmt.Errorf("shrine_station: %w", err)
	}
	for i, names := range stationNames {
		c.shrines[i].Stations = strings.Join(names, "・")
	}

	// 写真（神社・参拝記録・祭神・地酒・特集・お店）。photoable_type は管理画面の morph map の短い名前。
	// 出典の列（credit・license・source_url）と幅・高さの列（width・height）は後から足したので、
	// まだない DB ではそれなしで読む
	photosBy := map[string]map[int64][]Photo{"shrine": {}, "visit_log": {}, "deity": {}, "sake": {}, "feature": {}, "shop": {}}
	const photoQuery = `
		SELECT photoable_type, photoable_id, path, COALESCE(caption, ''), %s, %s FROM photos
		WHERE photoable_type IN ('shrine', 'visit_log', 'deity', 'sake', 'feature', 'shop')
		ORDER BY sort_order, id`
	const creditCols, sizeCols = "COALESCE(credit, ''), COALESCE(license, ''), COALESCE(source_url, '')", "COALESCE(width, 0), COALESCE(height, 0)"
	photoRows, err := db.QueryContext(ctx, fmt.Sprintf(photoQuery, creditCols, sizeCols))
	if isUnknownColumn(err) {
		log.Printf("catalog: photos の幅・高さの列がまだないので、幅・高さなしで読む: %v", err)
		photoRows, err = db.QueryContext(ctx, fmt.Sprintf(photoQuery, creditCols, "0, 0"))
	}
	if isUnknownColumn(err) {
		log.Printf("catalog: photos の出典の列がまだないので、出典なしで読む: %v", err)
		photoRows, err = db.QueryContext(ctx, fmt.Sprintf(photoQuery, "'', '', ''", "0, 0"))
	}
	if err != nil {
		return nil, fmt.Errorf("photos: %w", err)
	}
	if err := scanAll(photoRows, func() error {
		var typ, path string
		var id int64
		var p Photo
		if err := photoRows.Scan(&typ, &id, &path, &p.Alt, &p.Credit, &p.License, &p.SourceURL, &p.Width, &p.Height); err != nil {
			return err
		}
		p.URL = photoURL(base, path)
		p.Srcset = photoSrcset(p.URL, p.Width)
		photosBy[typ][id] = append(photosBy[typ][id], p)
		return nil
	}); err != nil {
		return nil, fmt.Errorf("photos: %w", err)
	}

	// お店（参拝記録でも使う）
	shops := map[int64]shopRow{}
	shopRows, err := db.QueryContext(ctx, `SELECT id, name, genre, budget, has_sake, solo_friendly FROM shops`)
	if err != nil {
		return nil, fmt.Errorf("shops: %w", err)
	}
	if err := scanAll(shopRows, func() error {
		var id int64
		var r shopRow
		if err := shopRows.Scan(&id, &r.Name, &r.Genre, &r.Budget, &r.hasSake, &r.solo); err != nil {
			return err
		}
		// 一覧のカードに出すのは先頭の1枚だけ
		if ps := photosBy["shop"][id]; len(ps) > 0 {
			ph := ps[0]
			if ph.Alt == "" {
				ph.Alt = r.Name
			}
			r.Image = &ph
		}
		shops[id] = r
		return nil
	}); err != nil {
		return nil, fmt.Errorf("shops: %w", err)
	}

	// 参拝後のお店。「日本酒が飲める」「一人でも入りやすい」はお店の属性から神社のこだわりにする
	type pair struct{ shrine, shop int64 }
	shrineShops := map[pair]Shop{}
	sshRows, err := db.QueryContext(ctx, `
		SELECT shrine_id, shop_id, distance, recommend FROM shrine_shop ORDER BY sort_order, id`)
	if err != nil {
		return nil, fmt.Errorf("shrine_shop: %w", err)
	}
	if err := scanAll(sshRows, func() error {
		var shrineID, shopID int64
		var distance, recommend string
		if err := sshRows.Scan(&shrineID, &shopID, &distance, &recommend); err != nil {
			return err
		}
		r, ok := shops[shopID]
		if !ok {
			return nil
		}
		shop := r.Shop
		shop.Distance, shop.Recommend = distance, recommend
		shrineShops[pair{shrineID, shopID}] = shop
		if i, ok := shrineIndex[shrineID]; ok {
			s := &c.shrines[i]
			s.Shops = append(s.Shops, shop)
			if r.hasSake && !slices.Contains(s.Tags, "sake") {
				s.Tags = append(s.Tags, "sake")
			}
			if r.solo && !slices.Contains(s.Tags, "solo") {
				s.Tags = append(s.Tags, "solo")
			}
		}
		return nil
	}); err != nil {
		return nil, fmt.Errorf("shrine_shop: %w", err)
	}

	// 地酒
	sakeRows, err := db.QueryContext(ctx, `SELECT shrine_id, has_omiki, COALESCE(recommended_brand, '') FROM shrine_sakes`)
	if err != nil {
		return nil, fmt.Errorf("shrine_sakes: %w", err)
	}
	if err := scanAll(sakeRows, func() error {
		var id int64
		var sake ShrineSake
		if err := sakeRows.Scan(&id, &sake.HasOmiki, &sake.Brand); err != nil {
			return err
		}
		if i, ok := shrineIndex[id]; ok {
			c.shrines[i].Sake = &sake
		}
		return nil
	}); err != nil {
		return nil, fmt.Errorf("shrine_sakes: %w", err)
	}

	// 祭神（先頭が主祭神）とくくり。管理画面のマイグレーションより先にデプロイしても落ちないよう、
	// テーブルがまだなければ祭神・くくりなしで続ける
	if err := loadDeities(ctx, db, c.shrines, shrineIndex); err != nil {
		return nil, fmt.Errorf("shrine_deity: %w", err)
	}
	if err := loadGroups(ctx, db, c.shrines, shrineIndex); err != nil {
		return nil, fmt.Errorf("shrine_shrine_group: %w", err)
	}
	if err := loadReels(ctx, db, c.shrines, shrineIndex); err != nil {
		return nil, fmt.Errorf("reels: %w", err)
	}
	if err := loadLocations(ctx, db, c.shrines, shrineIndex); err != nil {
		return nil, fmt.Errorf("shrines.latitude: %w", err)
	}
	if err := loadFounded(ctx, db, c.shrines, shrineIndex); err != nil {
		return nil, fmt.Errorf("shrines.founded_label: %w", err)
	}

	// 祭神ページの紹介・ご利益・写真
	profiles, err := loadDeityProfiles(ctx, db, photosBy["deity"])
	if err != nil {
		return nil, fmt.Errorf("deities: %w", err)
	}
	c.deityProfiles = profiles

	shrineSlugs := map[int64]string{}
	for id, i := range shrineIndex {
		s := &c.shrines[i]
		shrineSlugs[id] = s.ID
		for _, p := range photosBy["shrine"][id] {
			if p.Alt == "" {
				p.Alt = s.Name
			}
			s.Photos = append(s.Photos, p)
		}
		if len(s.Photos) > 0 && s.Photos[0].Alt != s.Name {
			s.MainPhoto = s.Photos[0].Alt
		}
	}

	// 産地の地酒
	c.localSakes, err = loadLocalSakes(ctx, db, photosBy["sake"], shrineSlugs)
	if err != nil {
		return nil, fmt.Errorf("sakes: %w", err)
	}

	// 特集（並び順の先頭が TOP のメイン特集）
	// lead は TiDB・MySQL 8 の予約語（ウィンドウ関数 LEAD）なので、バッククォートで囲む
	c.featureDefs, err = loadFeatures(ctx, db, base, photosBy["feature"], shrineSlugs)
	if err != nil {
		return nil, fmt.Errorf("features: %w", err)
	}

	// 参拝記録（新しい順）。公開中の神社の記録だけ
	logRows, err := db.QueryContext(ctx, `
		SELECT id, slug, visited_on, shrine_id, shop_id, title, body FROM visit_logs
		WHERE is_published ORDER BY visited_on DESC, id DESC`)
	if err != nil {
		return nil, fmt.Errorf("visit_logs: %w", err)
	}
	if err := scanAll(logRows, func() error {
		var id, shrineID int64
		var shopID sql.NullInt64
		var visited time.Time
		var d logDef
		var body string
		if err := logRows.Scan(&id, &d.ID, &visited, &shrineID, &shopID, &d.Title, &body); err != nil {
			return err
		}
		slug, ok := shrineSlugs[shrineID]
		if !ok {
			return nil
		}
		d.Shrine = slug
		d.Date = visited.Format("2006-01-02")
		d.Body = splitParagraphs(body)
		if shopID.Valid {
			if shop, ok := shrineShops[pair{shrineID, shopID.Int64}]; ok {
				d.Shop = shop
			} else if r, ok := shops[shopID.Int64]; ok {
				d.Shop = r.Shop
			}
		}
		d.Photos = photosBy["visit_log"][id]
		c.logDefs = append(c.logDefs, d)
		return nil
	}); err != nil {
		return nil, fmt.Errorf("visit_logs: %w", err)
	}

	// 0件でも JSON で null にならないようにする
	if c.worries == nil {
		c.worries = []Option{}
	}
	if c.areas == nil {
		c.areas = []Option{}
	}
	if c.areaPrefs == nil {
		c.areaPrefs = map[string]areaPref{}
	}
	if c.shrines == nil {
		c.shrines = []Shrine{}
	}
	if c.featureDefs == nil {
		c.featureDefs = []featureDef{}
	}
	if c.logDefs == nil {
		c.logDefs = []logDef{}
	}
	return c, nil
}

// loadDeities は神社ごとの祭神を、管理画面で並べた順（先頭が主祭神）に読む。
// loadLocations は神社の緯度・経度（詳細ページの地図に使う）を読む。両方入っている神社だけ。
// 後から足した列なので、まだない DB（管理画面のマイグレーション前）では地図なしで続ける
func loadLocations(ctx context.Context, db *sql.DB, shrines []Shrine, index map[int64]int) error {
	rows, err := db.QueryContext(ctx, `
		SELECT id, latitude, longitude FROM shrines
		WHERE latitude IS NOT NULL AND longitude IS NOT NULL`)
	if isUnknownColumn(err) {
		log.Printf("catalog: shrines.latitude・longitude がまだないので、地図なしで読む: %v", err)
		return nil
	}
	if err != nil {
		return err
	}
	return scanAll(rows, func() error {
		var id int64
		var loc Location
		if err := rows.Scan(&id, &loc.Lat, &loc.Lng); err != nil {
			return err
		}
		if i, ok := index[id]; ok {
			shrines[i].Location = &loc
		}
		return nil
	})
}

// loadFounded は神社の創建（神社年表に使う）を読む。founded_label が入っている神社だけ。#102
// 後から足す列なので、まだない DB（管理画面のマイグレーション前）では創建なしで続ける
func loadFounded(ctx context.Context, db *sql.DB, shrines []Shrine, index map[int64]int) error {
	rows, err := db.QueryContext(ctx, `
		SELECT id, founded_year, founded_label, COALESCE(founded_note, '') FROM shrines
		WHERE founded_label IS NOT NULL AND founded_label <> ''`)
	if isUnknownColumn(err) {
		log.Printf("catalog: shrines.founded_label がまだないので、創建なしで読む: %v", err)
		return nil
	}
	if err != nil {
		return err
	}
	return scanAll(rows, func() error {
		var id int64
		var year sql.NullInt64
		var f Founded
		if err := rows.Scan(&id, &year, &f.Label, &f.Note); err != nil {
			return err
		}
		if year.Valid {
			f.Year = yearPtr(int(year.Int64))
		}
		if i, ok := index[id]; ok {
			shrines[i].Founded = &f
		}
		return nil
	})
}

// loadReels は神社ごとのリールの URL（shrines.reel_url）を読む。後から足す列なので、まだない DB では読まない
func loadReels(ctx context.Context, db *sql.DB, shrines []Shrine, index map[int64]int) error {
	rows, err := db.QueryContext(ctx, `SELECT id, reel_url FROM shrines WHERE reel_url IS NOT NULL AND reel_url <> ''`)
	if isUnknownColumn(err) {
		log.Printf("catalog: shrines.reel_url がまだないので、リールなしで読む: %v", err)
		return nil
	}
	if err != nil {
		return err
	}
	return scanAll(rows, func() error {
		var id int64
		var reel string
		if err := rows.Scan(&id, &reel); err != nil {
			return err
		}
		if i, ok := index[id]; ok {
			shrines[i].ReelURL = reel
		}
		return nil
	})
}

// deities.slug は後から足した列なので、まだない DB（管理画面のマイグレーション前）では slug なしで読む
func loadDeities(ctx context.Context, db *sql.DB, shrines []Shrine, index map[int64]int) error {
	const q = `
		SELECT sd.shrine_id, d.name, COALESCE(d.kana, ''), %s FROM shrine_deity sd JOIN deities d ON d.id = sd.deity_id
		ORDER BY sd.sort_order, sd.id`
	rows, err := db.QueryContext(ctx, fmt.Sprintf(q, "COALESCE(d.slug, '')"))
	if isUnknownColumn(err) {
		log.Printf("catalog: deities.slug がまだないので、祭神ページなしで読む: %v", err)
		rows, err = db.QueryContext(ctx, fmt.Sprintf(q, "''"))
	}
	if isMissingTable(err) {
		log.Printf("catalog: 祭神のテーブルがまだないので省く: %v", err)
		return nil
	}
	if err != nil {
		return err
	}
	return scanAll(rows, func() error {
		var id int64
		var d Deity
		if err := rows.Scan(&id, &d.Name, &d.Kana, &d.Slug); err != nil {
			return err
		}
		if i, ok := index[id]; ok {
			shrines[i].Deities = append(shrines[i].Deities, d)
		}
		return nil
	})
}

// loadDeityProfiles は祭神ページに出す紹介・ご利益・写真を、slug のある祭神について読む。
// 紹介の列や deity_worry がまだない DB（管理画面のマイグレーション前）では、その分を空のまま続ける
func loadDeityProfiles(ctx context.Context, db *sql.DB, photos map[int64][]Photo) (map[string]deityProfile, error) {
	out := map[string]deityProfile{}
	rows, err := db.QueryContext(ctx, `
		SELECT id, slug, name, COALESCE(summary, ''), COALESCE(aliases, ''), COALESCE(description, ''), COALESCE(myth, '')
		FROM deities WHERE slug IS NOT NULL AND slug <> ''`)
	if isUnknownColumn(err) || isMissingTable(err) {
		log.Printf("catalog: 祭神の紹介の列がまだないので省く: %v", err)
		return out, nil
	}
	if err != nil {
		return nil, err
	}
	slugs := map[int64]string{}
	if err := scanAll(rows, func() error {
		var id int64
		var slug, name, summary, aliases, description, myth string
		if err := rows.Scan(&id, &slug, &name, &summary, &aliases, &description, &myth); err != nil {
			return err
		}
		slugs[id] = slug
		p := deityProfile{Summary: summary, Aliases: splitAliases(aliases), Description: splitParagraphs(description), Myth: splitParagraphs(myth)}
		for _, ph := range photos[id] {
			if ph.Alt == "" {
				ph.Alt = name
			}
			p.Photos = append(p.Photos, ph)
		}
		out[slug] = p
		return nil
	}); err != nil {
		return nil, err
	}

	wrows, err := db.QueryContext(ctx, `
		SELECT dw.deity_id, w.slug FROM deity_worry dw JOIN worries w ON w.id = dw.worry_id
		ORDER BY w.sort_order, w.id`)
	if isMissingTable(err) {
		log.Printf("catalog: deity_worry がまだないので、ご利益なしで読む: %v", err)
		return out, nil
	}
	if err != nil {
		return nil, err
	}
	if err := scanAll(wrows, func() error {
		var id int64
		var w string
		if err := wrows.Scan(&id, &w); err != nil {
			return err
		}
		if slug, ok := slugs[id]; ok {
			p := out[slug]
			p.Worries = append(p.Worries, w)
			out[slug] = p
		}
		return nil
	}); err != nil {
		return nil, err
	}
	return out, nil
}

// splitAliases は「・」や「、」で区切った別名を分ける
// cleanAfterVisit は「参拝のあとは」の文。管理画面で入れた仮の文（「（参拝後の過ごし方はあとで記入）」など）は
// 公開ページに出さないよう空にする
func cleanAfterVisit(s string) string {
	s = strings.TrimSpace(s)
	if strings.Contains(s, "あとで記入") || strings.Contains(s, "後で記入") {
		return ""
	}
	return s
}

func splitAliases(s string) []string {
	out := []string{}
	for _, a := range strings.FieldsFunc(s, func(r rune) bool { return r == '・' || r == '、' || r == ',' }) {
		if a = strings.TrimSpace(a); a != "" {
			out = append(out, a)
		}
	}
	return out
}

// loadGroups は神社ごとのくくりを、くくりの並び順に読む
func loadGroups(ctx context.Context, db *sql.DB, shrines []Shrine, index map[int64]int) error {
	rows, err := db.QueryContext(ctx, `
		SELECT sg.shrine_id, g.slug, g.name FROM shrine_shrine_group sg JOIN shrine_groups g ON g.id = sg.shrine_group_id
		ORDER BY g.sort_order, g.id`)
	if isMissingTable(err) {
		log.Printf("catalog: くくりのテーブルがまだないので省く: %v", err)
		return nil
	}
	if err != nil {
		return err
	}
	return scanAll(rows, func() error {
		var id int64
		var g Option
		if err := rows.Scan(&id, &g.Slug, &g.Label); err != nil {
			return err
		}
		if i, ok := index[id]; ok {
			shrines[i].Groups = append(shrines[i].Groups, g)
		}
		return nil
	})
}

// isMissingTable はテーブルがないエラー（MySQL・TiDB のエラー番号 1146）か
func isMissingTable(err error) bool {
	var me *mysql.MySQLError
	return errors.As(err, &me) && me.Number == 1146
}

// isUnknownColumn は列がないエラー（MySQL・TiDB のエラー番号 1054）か
func isUnknownColumn(err error) bool {
	var me *mysql.MySQLError
	return errors.As(err, &me) && me.Number == 1054
}

// scanAll は rows を最後まで読み、each を1行ずつ呼ぶ
func scanAll(rows *sql.Rows, each func() error) error {
	defer rows.Close()
	for rows.Next() {
		if err := each(); err != nil {
			return err
		}
	}
	return rows.Err()
}

// featureQuery は公開中の特集を並び順に読む（%s は後から足した列）。lead は予約語なので囲む（MariaDB では予約語ではないので、テストでは気づけない）
const featureQuery = "SELECT id, slug, title, is_numbered, summary, `lead`, conditions, %s FROM features " +
	"WHERE is_published ORDER BY sort_order, id"

// loadFeatures は公開中の特集と、手で選ぶ特集（is_curated）に並べる神社を読む。
// 手で選ぶための列とテーブルは後から足したので、まだない DB（管理画面のマイグレーション前）では条件の特集だけで続ける
func loadFeatures(ctx context.Context, db *sql.DB, base string, photos map[int64][]Photo, shrineSlugs map[int64]string) ([]featureDef, error) {
	rows, err := db.QueryContext(ctx, fmt.Sprintf(featureQuery, "is_curated, COALESCE(closing, ''), COALESCE(meta_description, ''), is_article, content"))
	if isUnknownColumn(err) {
		log.Printf("catalog: 自由に書く特集の列がまだないので、それなしで読む: %v", err)
		rows, err = db.QueryContext(ctx, fmt.Sprintf(featureQuery, "is_curated, COALESCE(closing, ''), COALESCE(meta_description, ''), 0, NULL"))
	}
	if isUnknownColumn(err) {
		log.Printf("catalog: 手で選ぶ特集の列がまだないので、条件の特集だけを読む: %v", err)
		rows, err = db.QueryContext(ctx, fmt.Sprintf(featureQuery, "0, '', '', 0, NULL"))
	}
	if err != nil {
		return nil, err
	}
	defs := []featureDef{}
	index := map[int64]int{}
	if err := scanAll(rows, func() error {
		var id int64
		var d featureDef
		var cond, content []byte
		var closing string
		if err := rows.Scan(&id, &d.ID, &d.Title, &d.Numbered, &d.Summary, &d.Lead, &cond, &d.Curated, &closing, &d.MetaDescription, &d.IsArticle, &content); err != nil {
			return err
		}
		q, err := parseConditions(cond)
		if err != nil {
			return fmt.Errorf("feature %s: %w", d.ID, err)
		}
		d.Query = q
		if d.IsArticle {
			d.Curated = false
			if d.Article, err = parseArticle(content, base, shrineSlugs); err != nil {
				// 1つの記事のために全体の読み直しを失敗させない
				log.Printf("catalog: feature %s の本文が読めないので、本文なしで出す: %v", d.ID, err)
			}
		}
		d.Closing = splitParagraphs(closing)
		for _, p := range photos[id] {
			if p.Alt == "" {
				p.Alt = d.Title
			}
			d.Photos = append(d.Photos, p)
		}
		index[id] = len(defs)
		defs = append(defs, d)
		return nil
	}); err != nil {
		return nil, err
	}

	sectionRows, err := db.QueryContext(ctx, `
		SELECT feature_id, shrine_id, COALESCE(heading, ''), COALESCE(body, ''), COALESCE(difficulty, 0)
		FROM feature_shrine ORDER BY feature_id, sort_order, id`)
	if isMissingTable(err) {
		log.Printf("catalog: feature_shrine がまだないので、手で選ぶ特集なしで読む: %v", err)
		return defs, nil
	}
	if err != nil {
		return nil, fmt.Errorf("feature_shrine: %w", err)
	}
	if err := scanAll(sectionRows, func() error {
		var featureID, shrineID int64
		var s featureSection
		var body string
		if err := sectionRows.Scan(&featureID, &shrineID, &s.Heading, &body, &s.Difficulty); err != nil {
			return err
		}
		i, ok := index[featureID]
		slug, published := shrineSlugs[shrineID]
		if !ok || !published {
			return nil
		}
		s.Shrine = slug
		s.Body = splitParagraphs(body)
		defs[i].Sections = append(defs[i].Sections, s)
		return nil
	}); err != nil {
		return nil, fmt.Errorf("feature_shrine: %w", err)
	}
	return defs, nil
}

// parseConditions は features.conditions（worry・area・q は文字列、k は配列）を /api/shrines と同じ検索条件にする
func parseConditions(b []byte) (url.Values, error) {
	q := url.Values{}
	// PHP は空の条件を [] と書き出すことがある。1つの特集のために全体の読み直しを失敗させない
	if t := strings.TrimSpace(string(b)); t == "" || t == "[]" {
		return q, nil
	}
	var m map[string]any
	if err := json.Unmarshal(b, &m); err != nil {
		return nil, err
	}
	for k, v := range m {
		switch v := v.(type) {
		case string:
			if v != "" {
				q.Add(k, v)
			}
		case []any:
			for _, e := range v {
				if s, ok := e.(string); ok && s != "" {
					q.Add(k, s)
				}
			}
		}
	}
	return q, nil
}

// splitParagraphs は本文を空行で段落に分ける
func splitParagraphs(body string) []string {
	body = strings.ReplaceAll(body, "\r\n", "\n")
	out := []string{}
	for _, p := range strings.Split(body, "\n\n") {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}

// catalogStore は DB から読んだデータの読み直しと、API との同時アクセスを管理する
type catalogStore struct {
	db *sql.DB

	mu       sync.RWMutex // API が変数を読んでいる間は置き換えない
	refresh  sync.Mutex   // 読み直しは同時に1つだけ
	loadedAt time.Time    // 最後に読み直しを試した時刻
	ok       bool         // 一度でも読めたか
}

// handler は /api/ へのリクエストの前に、古ければ DB から読み直す。
// DB が設定されていなければ何もしない（data.go などの値のまま）
func (c *catalogStore) handler(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if c.db == nil || !strings.HasPrefix(r.URL.Path, "/api/") || r.URL.Path == "/api/health" {
			next.ServeHTTP(w, r)
			return
		}
		c.refreshIfStale(r.Context())
		c.mu.RLock()
		defer c.mu.RUnlock()
		if !c.ok {
			// 一度も読めていないのに data.go の仮のデータを返すと、本番に仮のデータが出てしまう
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "database unavailable"})
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (c *catalogStore) stale() bool {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return time.Since(c.loadedAt) >= catalogTTL
}

func (c *catalogStore) refreshIfStale(ctx context.Context) {
	if !c.stale() {
		return
	}
	c.refresh.Lock()
	defer c.refresh.Unlock()
	if !c.stale() { // 待っている間にほかのリクエストが読み直した
		return
	}
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 15*time.Second)
	defer cancel()
	cat, err := loadCatalog(ctx, c.db)

	c.mu.Lock()
	defer c.mu.Unlock()
	if err != nil {
		log.Printf("catalog: %v", err)
		// 失敗したら少し待ってから読み直す（前に読めたデータがあればそのまま使う）
		c.loadedAt = time.Now().Add(-catalogTTL + 10*time.Second)
		return
	}
	cat.apply()
	c.loadedAt = time.Now()
	c.ok = true
}

// withCatalog は main で使う。DB がなければ next をそのまま返す
func withCatalog(db *sql.DB, next http.Handler) http.Handler {
	if db == nil {
		return next
	}
	return (&catalogStore{db: db}).handler(next)
}
