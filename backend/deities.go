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
	Slug    string `json:"slug"`
	Name    string `json:"name"`
	Kana    string `json:"kana,omitempty"`
	Count   int    `json:"count"`
	Summary string `json:"summary,omitempty"` // ひとこと紹介
	Image   *Photo `json:"image,omitempty"`   // 神様の画像（なければ出さない）
}

// GalleryPhoto は祭神ページのギャラリーの1枚（その神様を祀る神社の写真）
type GalleryPhoto struct {
	Photo
	Shrine RelatedShrine `json:"shrine"`
}

type DeityDetail struct {
	Slug        string         `json:"slug"`
	Name        string         `json:"name"`
	Kana        string         `json:"kana,omitempty"`
	Summary     string         `json:"summary,omitempty"`
	Aliases     []string       `json:"aliases"`
	Description []string       `json:"description"` // どんな神様か（段落）
	Myth        []string       `json:"myth"`        // 神話・伝承（段落）
	Worries     []Option       `json:"worries"`     // ご利益（悩み）
	Images      []Photo        `json:"images"`      // 神様の画像
	Gallery     []GalleryPhoto `json:"gallery"`     // 祀っている神社の写真（神社ごとに最初の1枚、最大12枚）
	Items       []ShrineItem   `json:"items"`       // 祀っている神社（人気順）
	Others      []DeityCount   `json:"others"`      // 同じ神社に一緒に祀られている祭神（一緒に祀られている数の多い順）
}

// galleryLimit は祭神ページのギャラリーに出す写真の数
const galleryLimit = 12

// withProfile は一覧のカードに、ひとこと紹介と画像を付ける
func (d DeityCount) withProfile() DeityCount {
	p := deityProfiles[d.Slug]
	d.Summary = p.Summary
	if len(p.Photos) > 0 {
		img := p.Photos[0]
		d.Image = &img
	}
	return d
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
				out = append(out, DeityCount{Slug: d.Slug, Name: d.Name, Kana: d.Kana}.withProfile())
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
	gallery := []GalleryPhoto{}
	together := map[string]*DeityCount{}
	order := []string{}
	for _, s := range matched {
		items = append(items, s.item())
		if len(s.Photos) > 0 && len(gallery) < galleryLimit {
			gallery = append(gallery, GalleryPhoto{Photo: s.Photos[0], Shrine: RelatedShrine{ID: s.ID, Path: s.Path(), Name: s.Name, Area: label(areas, s.Area)}})
		}
		for _, d := range s.Deities {
			if d.Slug == "" || d.Slug == slug {
				continue
			}
			if together[d.Slug] == nil {
				c := DeityCount{Slug: d.Slug, Name: d.Name, Kana: d.Kana}.withProfile()
				together[d.Slug] = &c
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

	p := deityProfiles[slug]
	worryOpts := []Option{}
	for _, w := range p.Worries {
		if o, ok := findOption(worries, w); ok {
			worryOpts = append(worryOpts, Option{Slug: o.Slug, Label: o.Label})
		}
	}
	nonNil := func(v []string) []string {
		if v == nil {
			return []string{}
		}
		return v
	}
	images := p.Photos
	if images == nil {
		images = []Photo{}
	}

	return DeityDetail{
		Slug: slug, Name: self.Name, Kana: self.Kana,
		Summary: p.Summary, Aliases: nonNil(p.Aliases), Description: nonNil(p.Description), Myth: nonNil(p.Myth),
		Worries: worryOpts, Images: images, Gallery: gallery,
		Items: items, Others: others,
	}, true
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
