package main

import (
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strings"
)

// GET /api/shrines/{id}

type InfoRow struct {
	Label string `json:"label"`
	Value string `json:"value"`
}

type RelatedShrine struct {
	ID    string `json:"id"`
	Path  string `json:"path"` // 神社のページの URL（例：/tokyo/minato/atago-jinja）
	Name  string `json:"name"`
	Area  string `json:"area"`
	Image *Photo `json:"image,omitempty"`
}

type ShrineDetail struct {
	ID                   string          `json:"id"`
	Path                 string          `json:"path"`       // このページの URL（例：/tokyo/minato/atago-jinja）
	Prefecture           Option          `json:"prefecture"` // 都道府県（slug・label）
	Name                 string          `json:"name"`
	Kana                 string          `json:"kana"`
	Worry                Option          `json:"worry"`
	Groups               []Option        `json:"groups"`  // くくり（東京十社・神宮・大社 など）。なければ空
	Deities              []Deity         `json:"deities"` // 祀られている神様（先頭が主祭神）。なければ空
	Area                 Option          `json:"area"`
	Tags                 []string        `json:"tags"`
	Catch                string          `json:"catch"`
	Stations             string          `json:"stations"`
	Address              string          `json:"address"`
	OfficialURL          string          `json:"officialUrl,omitempty"` // 公式サイトの URL（http(s) のものだけ）。#78
	Location             *Location       `json:"location,omitempty"`    // 緯度・経度。なければ省き、地図の代わりに「Googleマップで開く」の枠を出す
	MainPhoto            string          `json:"mainPhoto"`
	Thumbs               []string        `json:"thumbs"`
	Images               []Photo         `json:"images"` // 写真（先頭がメイン写真）。写真がまだなければ空で、mainPhoto・thumbs の仮の枠を出す
	Days                 []string        `json:"days"`
	Info                 []InfoRow       `json:"info"`
	Shops                []Shop          `json:"shops"`
	Sake                 []InfoRow       `json:"sake"`
	LocalSakes           []LocalSake     `json:"localSakes"` // ゆかりのある地酒 → その都道府県の地酒の順。なければ空。#112
	Related              []RelatedShrine `json:"related"`
	InstagramURL         string          `json:"instagramUrl"`                   // 「リールで雰囲気を見る」の行き先（このサイトのアカウント）
	OfficialInstagramURL string          `json:"officialInstagramUrl,omitempty"` // 神社の公式 Instagram アカウントの URL。なければ省く。#92
	ReelURL              string          `json:"reelUrl,omitempty"`              // この神社のリールの URL。登録がなければ省き、リールの欄を出さない
}

func findShrine(id string) (Shrine, bool) {
	i := slices.IndexFunc(shrines, func(s Shrine) bool { return s.ID == id })
	if i < 0 {
		return Shrine{}, false
	}
	return shrines[i], true
}

// relatedShrines は同じ悩み → 同じエリア → それ以外の順に、人気の高いものから n 件選ぶ
func relatedShrines(s Shrine, n int) []RelatedShrine {
	score := func(o Shrine) int {
		switch {
		case o.Worry == s.Worry:
			return 2
		case o.Area == s.Area:
			return 1
		}
		return 0
	}
	cands := slices.DeleteFunc(slices.Clone(shrines), func(o Shrine) bool { return o.ID == s.ID })
	slices.SortStableFunc(cands, func(a, b Shrine) int {
		if d := score(b) - score(a); d != 0 {
			return d
		}
		return b.Popularity - a.Popularity
	})
	out := []RelatedShrine{}
	for _, o := range cands[:min(n, len(cands))] {
		out = append(out, RelatedShrine{ID: o.ID, Path: o.Path(), Name: o.Name, Area: label(areas, o.Area), Image: o.mainImage()})
	}
	return out
}

func buildShrineDetail(s Shrine) ShrineDetail {
	w, _ := findOption(worries, s.Worry)
	a, _ := findOption(areas, s.Area)

	tags := []string{w.Label}
	for _, k := range []string{"goshuin", kodawariNearStation} {
		if s.Has(k) {
			tags = append(tags, label(kodawaris, k))
		}
	}

	// データが入っていない行やブロックは出さない（仮の文字を表示しない）
	info := []InfoRow{}
	if s.Benefit != "" {
		info = append(info, InfoRow{Label: "ご利益", Value: s.Benefit})
	}
	if len(s.Deities) > 0 {
		info = append(info, InfoRow{Label: "ご祭神", Value: deityNames(s.Deities)})
	}
	if s.Highlight != "" {
		info = append(info, InfoRow{Label: "見どころ", Value: s.Highlight})
	}
	if s.Has("goshuin") {
		info = append(info, InfoRow{Label: "御朱印", Value: "あり（受付時間は公式サイトで確認）"})
	}

	shops := s.Shops
	if shops == nil {
		shops = []Shop{}
	}

	mainPhoto := "メイン写真"
	if s.MainPhoto != "" {
		mainPhoto = "メイン写真（" + s.MainPhoto + "）"
	}

	sake := []InfoRow{}
	if s.Sake != nil {
		if s.Sake.HasOmiki {
			sake = append(sake, InfoRow{Label: "御神酒", Value: "あり"})
		}
		if s.Sake.Brand != "" {
			sake = append(sake, InfoRow{Label: "おすすめ", Value: s.Sake.Brand})
		}
	}
	if len(sake) > 0 && s.AfterVisit != "" {
		sake = append(sake, InfoRow{Label: "飲めるお店", Value: s.AfterVisit})
	}

	images := s.Photos
	if images == nil {
		images = []Photo{}
	}

	groups := s.Groups
	if groups == nil {
		groups = []Option{}
	}
	deities := s.Deities
	if deities == nil {
		deities = []Deity{}
	}

	days := worryDays[s.Worry]
	if days == nil {
		days = []string{}
	}

	pref := prefOf(s.Area)
	d := ShrineDetail{
		ID: s.ID, Path: s.Path(), Prefecture: Option{Slug: pref.Pref, Label: pref.PrefLabel}, Name: s.Name, Kana: s.Kana,
		Worry: Option{Slug: w.Slug, Label: w.Label}, Area: a, Groups: groups, Deities: deities,
		Tags: tags, Catch: s.Catch, Stations: s.Stations, Address: s.Address, OfficialURL: safeHTTPURL(s.OfficialURL), Location: s.Location,
		MainPhoto: mainPhoto, Thumbs: galleryThumbs, Images: images, Days: days, Info: info, Shops: shops,
		Sake:         sake,
		LocalSakes:   sakesOfShrine(s),
		Related:      relatedShrines(s, 3),
		InstagramURL: "https://www.instagram.com/" + instagramUser + "/",
	}
	d.OfficialInstagramURL = instagramAccount(s.InstagramURL)
	d.ReelURL = instagramPostURL(s.ReelURL)
	return d
}

// instagramAccount は Instagram のアカウントの URL（https://www.instagram.com/atagojinja/?igsh=… など）を
// https://www.instagram.com/アカウント名/ にそろえる。共有リンクに付く ?igsh= などは落とす。
// アカウントの URL でなければ（リール・投稿・ほかのサイトなど）空を返す
func instagramAccount(raw string) string {
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil || u.Scheme != "https" || (u.Host != "www.instagram.com" && u.Host != "instagram.com") {
		return ""
	}
	name := strings.Trim(u.Path, "/")
	if !instagramName.MatchString(name) || instagramReserved[name] {
		return ""
	}
	return "https://www.instagram.com/" + name + "/"
}

// Instagram のアカウント名に使える文字（英数字・ピリオド・アンダースコア、30文字まで）
var instagramName = regexp.MustCompile(`^[A-Za-z0-9._]{1,30}$`)

// instagramPostURL は Instagram の投稿・リールの URL（https://www.instagram.com/reel/XXXX/?igsh=… など）を
// https://www.instagram.com/reel/XXXX/ にそろえる。投稿・リールの URL でなければ空を返す
func instagramPostURL(raw string) string {
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") {
		return ""
	}
	if h := strings.ToLower(u.Host); h != "instagram.com" && h != "www.instagram.com" {
		return ""
	}
	parts := strings.Split(strings.Trim(u.Path, "/"), "/")
	// /reel/XXXX・/p/XXXX のほか、/アカウント名/reel/XXXX の形もある
	if len(parts) == 3 {
		parts = parts[1:]
	}
	if len(parts) != 2 || (parts[0] != "reel" && parts[0] != "reels" && parts[0] != "p") || !instagramCode.MatchString(parts[1]) {
		return ""
	}
	kind := parts[0]
	if kind == "reels" {
		kind = "reel"
	}
	return "https://www.instagram.com/" + kind + "/" + parts[1] + "/"
}

var instagramCode = regexp.MustCompile(`^[A-Za-z0-9_-]{5,64}$`)

// アカウント名ではない、Instagram のページのパス
var instagramReserved = map[string]bool{"explore": true, "accounts": true, "reels": true, "direct": true, "stories": true}

// deityNames は「火産霊命（ほむすびのみこと）・◯◯」のように、読みがなをかっこで添えてつなぐ
func deityNames(ds []Deity) string {
	names := make([]string, 0, len(ds))
	for _, d := range ds {
		if d.Kana != "" {
			names = append(names, d.Name+"（"+d.Kana+"）")
		} else {
			names = append(names, d.Name)
		}
	}
	return strings.Join(names, "・")
}

func handleShrineDetail(w http.ResponseWriter, r *http.Request) {
	s, ok := findShrine(r.PathValue("id"))
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "not found"})
		return
	}
	writeJSON(w, http.StatusOK, buildShrineDetail(s))
}

// safeHTTPURL は http(s) の URL ならそのまま、そうでなければ空を返す（javascript: などをリンクにしないため）
func safeHTTPURL(raw string) string {
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return ""
	}
	return u.String()
}
