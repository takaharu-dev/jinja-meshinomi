package main

import (
	"net/http"
	"slices"
)

type ShrineCard struct {
	ID         string `json:"id"`
	Path       string `json:"path"` // 神社のページの URL
	Name       string `json:"name"`
	Worry      string `json:"worry"`
	Area       string `json:"area"`
	Access     string `json:"access"`
	AfterVisit string `json:"afterVisit"`
	Image      *Photo `json:"image,omitempty"` // メイン写真（写真がなければ出さない）
}

type Feature struct {
	ID      string `json:"id"`
	Title   string `json:"title"`
	Summary string `json:"summary"`
	Image   *Photo `json:"image,omitempty"` // メイン写真（写真がなければ出さない）
}

// AreaGroup は TOP の「エリアから探す」の都道府県1つ分（神社のある市区町村だけ）
type AreaGroup struct {
	Name  string   `json:"name"`
	Path  string   `json:"path"`  // 都道府県の一覧ページの URL（例：/kyoto）
	Count int      `json:"count"` // その都道府県の神社の数
	Areas []Option `json:"areas"`
}

type TopResponse struct {
	Worries       []Option     `json:"worries"`
	Popular       []ShrineCard `json:"popular"`
	MainFeature   Feature      `json:"mainFeature"`
	SubFeatures   []Feature    `json:"subFeatures"`
	AreaGroups    []AreaGroup  `json:"areaGroups"`
	RecentLogs    []VisitLog   `json:"recentLogs"`
	InstagramUser string       `json:"instagramUser"`
}

// popularShrines は人気順の上位 n 件を返す
func popularShrines(n int) []ShrineCard {
	sorted := slices.Clone(shrines)
	slices.SortStableFunc(sorted, func(a, b Shrine) int { return b.Popularity - a.Popularity })
	out := make([]ShrineCard, 0, n)
	for _, s := range sorted[:min(n, len(sorted))] {
		out = append(out, ShrineCard{
			ID: s.ID, Path: s.Path(), Name: s.Name, Worry: label(worries, s.Worry), Area: label(areas, s.Area),
			Access: s.Access(), AfterVisit: s.AfterVisit, Image: s.mainImage(),
		})
	}
	return out
}

const instagramUser = "jinja_meshinomi"

// buildTopData は TOP のデータを組み立てる。DB から読み直したあとにも呼ぶ
func buildTopData() TopResponse {
	t := TopResponse{
		Worries:       worries,
		Popular:       popularShrines(4),
		SubFeatures:   []Feature{},
		AreaGroups:    []AreaGroup{},
		RecentLogs:    recentLogs(3),
		InstagramUser: instagramUser,
	}
	if len(featureDefs) > 0 {
		t.MainFeature = featureDefs[0].summary()
		t.SubFeatures = featureSummaries(featureDefs[1:])
	}
	// 都道府県ごと（神社のある都道府県・市区町村だけ）
	for _, p := range prefectures() {
		n := listQuery{pref: p.Slug}.count()
		if n == 0 {
			continue
		}
		as := []Option{}
		for _, a := range areas {
			if prefOf(a.Slug).Pref == p.Slug && (listQuery{area: a.Slug}).count() > 0 {
				as = append(as, a)
			}
		}
		t.AreaGroups = append(t.AreaGroups, AreaGroup{Name: p.Label, Path: p.Path, Count: n, Areas: as})
	}
	return t
}

var topData = buildTopData()

func handleTop(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, topData)
}
