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
}

type AreaGroup struct {
	Name  string   `json:"name"`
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

func areaOptions(slugs ...string) []Option {
	out := make([]Option, 0, len(slugs))
	for _, s := range slugs {
		if o, ok := findOption(areas, s); ok {
			out = append(out, o)
		}
	}
	return out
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

// areaGroupDef はエリアのまとまり（TOP とエリアから探すページで使う）
type areaGroupDef struct {
	Name  string
	Areas []string // areas の slug
}

var areaGroups = []areaGroupDef{
	{Name: "都心", Areas: []string{"chiyoda", "chuo", "minato"}},
	{Name: "副都心", Areas: []string{"shinjuku", "shibuya", "toshima"}},
	{Name: "下町", Areas: []string{"taito", "sumida", "koto"}},
	{Name: "西エリア", Areas: []string{"suginami", "setagaya", "musashino"}},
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
	for _, g := range areaGroups {
		if as := areaOptions(g.Areas...); len(as) > 0 {
			t.AreaGroups = append(t.AreaGroups, AreaGroup{Name: g.Name, Areas: as})
		}
	}
	return t
}

var topData = buildTopData()

func handleTop(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, topData)
}
