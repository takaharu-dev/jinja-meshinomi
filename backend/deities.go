package main

import (
	"net/http"
	"slices"
	"strings"
)

// GET /api/deities      祭神の一覧（祀っている神社の多い順）
// GET /api/deities/{slug} その祭神を祀る神社の一覧
//
// slug のない祭神（管理画面で読みがなも slug も入っていないもの）と、公開中の神社がない祭神はページを作らない。

type DeityCount struct {
	Slug  string `json:"slug"`
	Name  string `json:"name"`
	Kana  string `json:"kana,omitempty"`
	Count int    `json:"count"`
}

type DeityDetail struct {
	Slug   string       `json:"slug"`
	Name   string       `json:"name"`
	Kana   string       `json:"kana,omitempty"`
	Items  []ShrineItem `json:"items"`  // 祀っている神社（人気順）
	Others []DeityCount `json:"others"` // 同じ神社に一緒に祀られている祭神（一緒に祀られている数の多い順）
}

// buildDeities は祭神ごとに、祀っている公開中の神社の数を数える
func buildDeities() []DeityCount {
	idx := map[string]int{}
	out := []DeityCount{}
	for _, s := range shrines {
		seen := map[string]bool{}
		for _, d := range s.Deities {
			if d.Slug == "" || seen[d.Slug] {
				continue
			}
			seen[d.Slug] = true
			i, ok := idx[d.Slug]
			if !ok {
				i = len(out)
				idx[d.Slug] = i
				out = append(out, DeityCount{Slug: d.Slug, Name: d.Name, Kana: d.Kana})
			}
			out[i].Count++
		}
	}
	slices.SortStableFunc(out, func(a, b DeityCount) int {
		if a.Count != b.Count {
			return b.Count - a.Count
		}
		return strings.Compare(a.Kana+a.Name, b.Kana+b.Name)
	})
	return out
}

func hasDeity(s Shrine, slug string) bool {
	return slices.ContainsFunc(s.Deities, func(d Deity) bool { return d.Slug == slug })
}

func buildDeityDetail(slug string) (DeityDetail, bool) {
	matched := []Shrine{}
	var self Deity
	for _, s := range shrines {
		for _, d := range s.Deities {
			if d.Slug == slug {
				self = d
				matched = append(matched, s)
				break
			}
		}
	}
	if len(matched) == 0 {
		return DeityDetail{}, false
	}
	slices.SortStableFunc(matched, func(a, b Shrine) int { return b.Popularity - a.Popularity })

	items := make([]ShrineItem, 0, len(matched))
	together := map[string]*DeityCount{}
	order := []string{}
	for _, s := range matched {
		items = append(items, s.item())
		for _, d := range s.Deities {
			if d.Slug == "" || d.Slug == slug {
				continue
			}
			if together[d.Slug] == nil {
				together[d.Slug] = &DeityCount{Slug: d.Slug, Name: d.Name, Kana: d.Kana}
				order = append(order, d.Slug)
			}
			together[d.Slug].Count++
		}
	}
	others := make([]DeityCount, 0, len(order))
	for _, k := range order {
		others = append(others, *together[k])
	}
	slices.SortStableFunc(others, func(a, b DeityCount) int { return b.Count - a.Count })
	if len(others) > 8 {
		others = others[:8]
	}

	return DeityDetail{Slug: slug, Name: self.Name, Kana: self.Kana, Items: items, Others: others}, true
}

func handleDeities(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, buildDeities())
}

func handleDeity(w http.ResponseWriter, r *http.Request) {
	d, ok := buildDeityDetail(r.PathValue("slug"))
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "not found"})
		return
	}
	writeJSON(w, http.StatusOK, d)
}
