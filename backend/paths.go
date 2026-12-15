package main

import (
	"net/http"
	"net/url"
	"strings"
)

// 神社のページの URL は /{都道府県}/{市区町村}/{神社ID}（例：/tokyo/minato/atago-jinja）。#67

// areaPref はエリア（市区町村）が属する都道府県と、URL に使う市区町村の slug
type areaPref struct {
	Pref      string // prefectures の slug（例：tokyo）
	PrefLabel string // 例：東京都
	City      string // URL に使う市区町村の slug（例：minato。kyoto-ukyo なら ukyo）
}

// areaPrefs は areas の slug → 都道府県と市区町村の slug。DB から読んだときは catalog.apply で置き換える
var areaPrefs = defaultAreaPrefs()

// defaultAreaPrefs は data.go の仮のエリア（すべて東京都）
func defaultAreaPrefs() map[string]areaPref {
	m := make(map[string]areaPref, len(areas))
	for _, a := range areas {
		m[a.Slug] = areaPref{Pref: "tokyo", PrefLabel: "東京都", City: a.Slug}
	}
	return m
}

// areaRef は buildAreaPrefs に渡すエリア1件
type areaRef struct {
	Slug, Pref, PrefLabel string
}

// buildAreaPrefs はエリアごとに URL の市区町村 slug を決める。
// slug の頭に「都道府県の slug-」が付いていれば外す（kyoto-ukyo → ukyo、osaka-kita → kita）。
// 外すと同じ都道府県の別のエリアと同じになるとき、残りが空や「city」（oita-city など）のときは、元の slug のまま使う。
func buildAreaPrefs(refs []areaRef) map[string]areaPref {
	taken := map[string]bool{} // "都道府県/市区町村" で使われているもの（元の slug）
	for _, r := range refs {
		taken[r.Pref+"/"+r.Slug] = true
	}
	m := make(map[string]areaPref, len(refs))
	for _, r := range refs {
		city := r.Slug
		if short, ok := strings.CutPrefix(r.Slug, r.Pref+"-"); ok && keepableCity(short) && !taken[r.Pref+"/"+short] {
			city = short
		}
		m[r.Slug] = areaPref{Pref: r.Pref, PrefLabel: r.PrefLabel, City: city}
	}
	return m
}

// keepableCity は、頭の「都道府県-」を外した残りを市区町村の slug に使ってよいか
func keepableCity(short string) bool {
	return short != "" && short != "city"
}

// prefOf はエリアの都道府県と市区町村。分からないエリアは東京都・エリアの slug にする
func prefOf(areaSlug string) areaPref {
	if p, ok := areaPrefs[areaSlug]; ok {
		return p
	}
	return areaPref{Pref: "tokyo", PrefLabel: "東京都", City: areaSlug}
}

// areaPath はエリアの一覧ページの URL（例：/tokyo/minato）
func areaPath(areaSlug string) string {
	p := prefOf(areaSlug)
	return "/" + url.PathEscape(p.Pref) + "/" + url.PathEscape(p.City)
}

// fillAreaPaths は areas の各エリアに一覧ページの URL（Path）を入れる。areas・areaPrefs を置き換えたら呼ぶ
func fillAreaPaths() {
	for i := range areas {
		areas[i].Path = areaPath(areas[i].Slug)
	}
}

// data.go の仮のデータで作った topData にも、エリアの URL を入れ直す
func init() {
	fillAreaPaths()
	topData = buildTopData()
}

// findAreaByPath は URL の都道府県・市区町村からエリアの slug を探す（例：tokyo, minato → minato）
func findAreaByPath(pref, city string) (string, bool) {
	if pref == "" || city == "" {
		return "", false
	}
	for _, a := range areas {
		if p := prefOf(a.Slug); p.Pref == pref && p.City == city {
			return a.Slug, true
		}
	}
	return "", false
}

// prefPath は都道府県の一覧ページの URL（例：/kyoto）
func prefPath(pref string) string {
	return "/" + url.PathEscape(pref)
}

// prefectures はエリアのある都道府県（エリアの並び順で最初に出てきた順）
func prefectures() []Option {
	var out []Option
	seen := map[string]bool{}
	for _, a := range areas {
		p := prefOf(a.Slug)
		if !seen[p.Pref] {
			seen[p.Pref] = true
			out = append(out, Option{Slug: p.Pref, Label: p.PrefLabel, Path: prefPath(p.Pref)})
		}
	}
	return out
}

// findPrefecture は slug から都道府県を探す（エリアのある都道府県だけ）
func findPrefecture(slug string) (Option, bool) {
	if slug == "" {
		return Option{}, false
	}
	for _, p := range prefectures() {
		if p.Slug == slug {
			return p, true
		}
	}
	return Option{}, false
}

// WorryPath は悩み別の一覧ページの URL（例：/worries/career）。#68
func worryPath(slug string) string {
	return "/worries/" + url.PathEscape(slug)
}

// Path は神社のページの URL（例：/tokyo/minato/atago-jinja）
func (s Shrine) Path() string {
	return areaPath(s.Area) + "/" + url.PathEscape(s.ID)
}

// GET /api/legacy/shrines/{id}
// 旧 URL（/shrines/{id}）を新しい URL へ 301 で移す。frontend/vercel.json の rewrite から呼ばれる
func handleLegacyShrine(w http.ResponseWriter, r *http.Request) {
	s, ok := findShrine(r.PathValue("id"))
	if !ok {
		// 素の「404 page not found」ではなく、サイトへ戻れる 404 ページを返す（検索結果には出さない）
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("X-Robots-Tag", "noindex")
		w.WriteHeader(http.StatusNotFound)
		_, _ = w.Write([]byte(legacyNotFoundHTML))
		return
	}
	w.Header().Set("Cache-Control", "public, max-age=3600")
	http.Redirect(w, r, s.Path(), http.StatusMovedPermanently)
}

const legacyNotFoundHTML = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>ページが見つかりません｜神社めし呑み</title></head>
<body style="font-family:sans-serif;text-align:center;padding:4em 1em">
<h1>ページが見つかりません</h1>
<p>お探しの神社のページは、移動したか削除された可能性があります。</p>
<p><a href="/shrines">神社の一覧へ</a>　<a href="/">トップへ</a></p>
</body></html>
`
