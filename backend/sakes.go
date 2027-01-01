package main

import (
	"context"
	"database/sql"
	"fmt"
	"log"
	"net/http"
)

// 産地（都道府県）ごとの地酒。管理画面の「地酒」（sakes）で登録する。#112
// 神社ごとの御神酒・おすすめ銘柄（ShrineSake）とは別のもの

// localSakeDef は sakes の1行
type localSakeDef struct {
	ID          int64
	Pref        string // 都道府県の slug
	PrefLabel   string
	Name        string
	Brewery     string
	City        string // 酒蔵のある市区町村（分からなければ空）
	Description []string
	Shrine      string // ゆかりの神社の slug（なければ・公開中でなければ空）
	ShrineNote  string // ゆかりの神社とのつながり
	Photo       *Photo // 酒蔵などの写真（最初の1枚）
}

// localSakeDefs は都道府県の並び順。DB を使わないときは空
var localSakeDefs = []localSakeDef{}

// LocalSake は神社・都道府県のページに出す地酒1本
type LocalSake struct {
	Name        string      `json:"name"`
	Brewery     string      `json:"brewery"`
	Place       string      `json:"place"` // 産地（例：宮城県塩竈市）
	Description []string    `json:"description"`
	Image       *Photo      `json:"image,omitempty"`
	Shrine      *SakeShrine `json:"shrine,omitempty"` // ゆかりの神社（公開中のときだけ）
}

// SakeShrine は地酒のゆかりの神社と、そのつながり
type SakeShrine struct {
	ID   string `json:"id"`
	Path string `json:"path"`
	Name string `json:"name"`
	Note string `json:"note,omitempty"`
}

func (d localSakeDef) view() LocalSake {
	v := LocalSake{Name: d.Name, Brewery: d.Brewery, Place: d.PrefLabel + d.City, Description: d.Description, Image: d.Photo}
	if v.Description == nil {
		v.Description = []string{}
	}
	if s, ok := findShrine(d.Shrine); ok && d.Shrine != "" {
		v.Shrine = &SakeShrine{ID: s.ID, Path: s.Path(), Name: s.Name, Note: d.ShrineNote}
	}
	return v
}

// findLocalSake は sakes の id から地酒を引く（特集の地酒カードに使う）
func findLocalSake(id int64) (LocalSake, bool) {
	for _, d := range localSakeDefs {
		if d.ID == id {
			return d.view(), true
		}
	}
	return LocalSake{}, false
}

// sakesOfPrefecture はその都道府県の地酒
func sakesOfPrefecture(pref string) []LocalSake {
	out := []LocalSake{}
	for _, d := range localSakeDefs {
		if d.Pref == pref {
			out = append(out, d.view())
		}
	}
	return out
}

// GET /api/sakes

// SakePrefecture は地酒の一覧ページの都道府県1つ分（地酒が登録されている都道府県だけ）
type SakePrefecture struct {
	Name  string      `json:"name"`
	Path  string      `json:"path,omitempty"` // 都道府県の一覧ページの URL。公開中の神社がなければ空
	Count int         `json:"count"`          // その都道府県の神社の数
	Sakes []LocalSake `json:"sakes"`
}

// buildSakes は地酒の一覧ページのデータ（#114）。都道府県の並び順
func buildSakes() []SakePrefecture {
	out := []SakePrefecture{}
	index := map[string]int{}
	for _, d := range localSakeDefs {
		i, ok := index[d.Pref]
		if !ok {
			p := SakePrefecture{Name: d.PrefLabel, Count: listQuery{pref: d.Pref}.count()}
			if p.Count > 0 {
				p.Path = prefPath(d.Pref)
			}
			i = len(out)
			index[d.Pref] = i
			out = append(out, p)
		}
		out[i].Sakes = append(out[i].Sakes, d.view())
	}
	return out
}

func handleSakes(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, buildSakes())
}

// sakesOfShrine は神社のページに出す地酒。ゆかりのある地酒（ほかの都道府県のこともある）を先に、続けて神社のある都道府県の地酒
func sakesOfShrine(s Shrine) []LocalSake {
	out := []LocalSake{}
	pref := prefOf(s.Area).Pref
	for _, d := range localSakeDefs {
		if d.Shrine == s.ID {
			out = append(out, d.view())
		}
	}
	for _, d := range localSakeDefs {
		if d.Pref == pref && d.Shrine != s.ID {
			out = append(out, d.view())
		}
	}
	return out
}

// loadLocalSakes は地酒を都道府県コードの順に読む。shrineSlugs は公開中の神社の id → slug。
// 管理画面のマイグレーションより先にデプロイしても落ちないよう、テーブルがまだなければ地酒なしで続ける
func loadLocalSakes(ctx context.Context, db *sql.DB, photos map[int64][]Photo, shrineSlugs map[int64]string) ([]localSakeDef, error) {
	out := []localSakeDef{}
	rows, err := db.QueryContext(ctx, `
		SELECT k.id, p.slug, p.label, k.name, k.brewery, COALESCE(k.municipality, ''), COALESCE(k.description, ''),
		       COALESCE(k.shrine_id, 0), COALESCE(k.shrine_note, '')
		FROM sakes k JOIN prefectures p ON p.id = k.prefecture_id
		ORDER BY p.code IS NULL, p.code, p.id, k.id`)
	if isMissingTable(err) || isUnknownColumn(err) {
		log.Printf("catalog: sakes がまだないので、産地の地酒なしで読む: %v", err)
		return out, nil
	}
	if err != nil {
		return nil, err
	}
	err = scanAll(rows, func() error {
		var id, shrineID int64
		var description string
		var d localSakeDef
		if err := rows.Scan(&id, &d.Pref, &d.PrefLabel, &d.Name, &d.Brewery, &d.City, &description, &shrineID, &d.ShrineNote); err != nil {
			return fmt.Errorf("scan: %w", err)
		}
		d.ID = id
		d.Description = splitParagraphs(description)
		d.Shrine = shrineSlugs[shrineID]
		if ps := photos[id]; len(ps) > 0 {
			ph := ps[0]
			if ph.Alt == "" {
				ph.Alt = d.Name
			}
			d.Photo = &ph
		}
		out = append(out, d)
		return nil
	})
	return out, err
}
