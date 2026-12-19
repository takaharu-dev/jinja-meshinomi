package main

import (
	"cmp"
	"net/http"
	"slices"
)

// GET /api/timeline/shrines 神社年表（/timeline/shrines）に出す神社を、創建の古い順に返す。#102
//
// 創建は管理画面で入れたもの（shrines.founded_*）。入っていない神社は出さない。
// 神社の歴史の出来事（延喜式・神仏分離など）は frontend が持っている。

type TimelineShrine struct {
	RelatedShrine
	Year  *int   `json:"year,omitempty"` // 並べるための西暦（紀元前はマイナス）。神代・有史以前はない
	Label string `json:"label"`          // 創建年の表示
	Note  string `json:"note,omitempty"` // 創建のいきさつ
}

func buildShrineTimeline() []TimelineShrine {
	out := []TimelineShrine{}
	for _, s := range shrines {
		if s.Founded == nil || s.Unlisted {
			continue
		}
		out = append(out, TimelineShrine{
			RelatedShrine: RelatedShrine{ID: s.ID, Path: s.Path(), Name: s.Name, Area: label(areas, s.Area), Image: s.mainImage()},
			Year:          s.Founded.Year, Label: s.Founded.Label, Note: s.Founded.Note,
		})
	}
	// 西暦のない神社（神代・有史以前）が先頭。同じ年なら名前の順
	slices.SortStableFunc(out, func(a, b TimelineShrine) int {
		switch {
		case a.Year == nil && b.Year != nil:
			return -1
		case a.Year != nil && b.Year == nil:
			return 1
		case a.Year != nil && *a.Year != *b.Year:
			return cmp.Compare(*a.Year, *b.Year)
		}
		return cmp.Compare(a.Name, b.Name)
	})
	return out
}

func handleShrineTimeline(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, buildShrineTimeline())
}
