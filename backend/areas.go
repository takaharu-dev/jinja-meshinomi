package main

import "net/http"

// GET /api/areas

type AreaCount struct {
	Slug  string `json:"slug"`
	Label string `json:"label"`
	Path  string `json:"path"` // エリアの一覧ページの URL（例：/tokyo/minato）
	Count int    `json:"count"`
}

// AreaGroupCount は都道府県1つ分（登録されている市区町村すべて。神社がなければ count 0）
type AreaGroupCount struct {
	Name  string      `json:"name"`
	Path  string      `json:"path"`  // 都道府県の一覧ページの URL（例：/kyoto）
	Count int         `json:"count"` // その都道府県の神社の数
	Areas []AreaCount `json:"areas"`
}

// buildAreas は「エリアから探す」ページのデータ。都道府県 → 市区町村の順（#82）
func buildAreas() []AreaGroupCount {
	out := []AreaGroupCount{}
	for _, p := range prefectures() {
		gc := AreaGroupCount{Name: p.Label, Path: p.Path, Count: listQuery{pref: p.Slug}.count(), Areas: []AreaCount{}}
		for _, a := range areas {
			if prefOf(a.Slug).Pref == p.Slug {
				gc.Areas = append(gc.Areas, AreaCount{Slug: a.Slug, Label: a.Label, Path: a.Path, Count: listQuery{area: a.Slug}.count()})
			}
		}
		out = append(out, gc)
	}
	return out
}

func handleAreas(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, buildAreas())
}
