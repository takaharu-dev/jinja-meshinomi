package main

import (
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
)

// 自由に書く特集の本文。管理画面のエディタ（TipTap）が保存した JSON を、画面に出す部品の並びに直す。#130
// HTML は受け取らず、知っている部品だけを通す（知らない部品は飛ばす）。

// ArticleBlock は本文の部品1つ。Type で使う項目が決まる
type ArticleBlock struct {
	Type    string          `json:"type"` // heading・paragraph・list・quote・rule・photo・shrine・sake・levels
	Level   int             `json:"level,omitempty"`
	Ordered bool            `json:"ordered,omitempty"`
	Text    []ArticleText   `json:"text,omitempty"`  // heading・paragraph
	Items   [][]ArticleText `json:"items,omitempty"` // list・quote（1行・1段落ごと）
	Photo   *Photo          `json:"photo,omitempty"`
	Shrine  *ShrineItem     `json:"shrine,omitempty"`
	Sake    *LocalSake      `json:"sake,omitempty"`
	Levels  []ArticleLevel  `json:"levels,omitempty"`
}

// ArticleText は同じ飾りが続く文字。改行は "\n"
type ArticleText struct {
	Text string `json:"text"`
	Bold bool   `json:"bold,omitempty"`
	Href string `json:"href,omitempty"`
}

// ArticleLevel は「きつさの表」の1行
type ArticleLevel struct {
	Shrine     ShrineItem `json:"shrine"`
	Difficulty int        `json:"difficulty"`
}

// articleBlockDef は読んだ本文の部品。神社・地酒は、返すときにそのときのデータから引く
type articleBlockDef struct {
	ArticleBlock
	shrine string
	sake   int64
	levels []articleLevelDef
}

type articleLevelDef struct {
	shrine     string
	difficulty int
}

// articleNode は TipTap の JSON の1つ
type articleNode struct {
	Type    string          `json:"type"`
	Text    string          `json:"text"`
	Content []articleNode   `json:"content"`
	Attrs   json.RawMessage `json:"attrs"`
	Marks   []struct {
		Type  string          `json:"type"`
		Attrs json.RawMessage `json:"attrs"`
	} `json:"marks"`
}

// flexID は数字でも文字列（"12"）でも読める ID・数（管理画面の選択肢はどちらでも入る）
type flexID int64

func (f *flexID) UnmarshalJSON(b []byte) error {
	s := strings.Trim(string(b), `"`)
	if s == "" || s == "null" {
		*f = 0
		return nil
	}
	n, err := strconv.ParseInt(s, 10, 64)
	if err != nil {
		return err
	}
	*f = flexID(n)
	return nil
}

// parseArticle は features.content を部品の並びにする。shrineSlugs は公開中の神社だけ
func parseArticle(content []byte, base string, shrineSlugs map[int64]string) ([]articleBlockDef, error) {
	if len(content) == 0 {
		return nil, nil
	}
	var doc articleNode
	if err := json.Unmarshal(content, &doc); err != nil {
		return nil, fmt.Errorf("content: %w", err)
	}
	out := []articleBlockDef{}
	add := func(b ArticleBlock) { out = append(out, articleBlockDef{ArticleBlock: b}) }
	for _, n := range doc.Content {
		switch n.Type {
		case "heading":
			if text := articleInline(n.Content); len(text) > 0 {
				var a struct {
					Level int `json:"level"`
				}
				_ = json.Unmarshal(n.Attrs, &a)
				// h1 は記事のタイトルに使う
				add(ArticleBlock{Type: "heading", Level: min(max(a.Level, 2), 3), Text: text})
			}
		case "paragraph":
			if text := articleInline(n.Content); len(text) > 0 {
				add(ArticleBlock{Type: "paragraph", Text: text})
			}
		case "bulletList", "orderedList":
			if items := articleItems(n.Content); len(items) > 0 {
				add(ArticleBlock{Type: "list", Ordered: n.Type == "orderedList", Items: items})
			}
		case "blockquote":
			if items := articleItems(n.Content); len(items) > 0 {
				add(ArticleBlock{Type: "quote", Items: items})
			}
		case "horizontalRule":
			add(ArticleBlock{Type: "rule"})
		case "customBlock":
			if b, ok := parseCustomBlock(n.Attrs, base, shrineSlugs); ok {
				out = append(out, b)
			}
		}
	}
	return out, nil
}

func parseCustomBlock(attrs []byte, base string, shrineSlugs map[int64]string) (articleBlockDef, bool) {
	var a struct {
		ID     string          `json:"id"`
		Config json.RawMessage `json:"config"`
	}
	var c struct {
		ShrineID  flexID `json:"shrine_id"`
		SakeID    flexID `json:"sake_id"`
		Path      string `json:"path"`
		Caption   string `json:"caption"`
		Credit    string `json:"credit"`
		License   string `json:"license"`
		SourceURL string `json:"source_url"`
		Width     int    `json:"width"`
		Height    int    `json:"height"`
		Items     []struct {
			ShrineID   flexID `json:"shrine_id"`
			Difficulty flexID `json:"difficulty"`
		} `json:"items"`
	}
	b := articleBlockDef{}
	// 1つの部品が読めなくても、記事（とサイト全体の読み直し）は止めない
	if json.Unmarshal(attrs, &a) != nil || json.Unmarshal(a.Config, &c) != nil {
		return b, false
	}
	b.Type = a.ID
	switch a.ID {
	case "shrine":
		b.shrine = shrineSlugs[int64(c.ShrineID)]
		return b, b.shrine != ""
	case "sake":
		b.sake = int64(c.SakeID)
		return b, b.sake > 0
	case "photo":
		if c.Path == "" {
			return b, false
		}
		u := photoURL(base, c.Path)
		b.Photo = &Photo{URL: u, Alt: c.Caption, Credit: c.Credit, License: c.License, SourceURL: safeHref(c.SourceURL),
			Width: c.Width, Height: c.Height, Srcset: photoSrcset(u, c.Width)}
		return b, true
	case "levels":
		for _, it := range c.Items {
			if slug := shrineSlugs[int64(it.ShrineID)]; slug != "" && it.Difficulty >= 1 && it.Difficulty <= 3 {
				b.levels = append(b.levels, articleLevelDef{slug, int(it.Difficulty)})
			}
		}
		return b, len(b.levels) > 0
	}
	return b, false
}

// articleItems は箇条書きの項目（引用なら段落）ごとの文字。入れ子の項目は、続けて並べる
func articleItems(nodes []articleNode) [][]ArticleText {
	var out [][]ArticleText
	for _, n := range nodes {
		switch n.Type {
		case "listItem", "bulletList", "orderedList", "blockquote":
			out = append(out, articleItems(n.Content)...)
		default:
			if text := articleInline(n.Content); len(text) > 0 {
				out = append(out, text)
			}
		}
	}
	return out
}

func articleInline(nodes []articleNode) []ArticleText {
	var out []ArticleText
	for _, n := range nodes {
		t := ArticleText{Text: n.Text}
		if n.Type == "hardBreak" {
			t.Text = "\n"
		}
		if t.Text == "" {
			continue
		}
		for _, m := range n.Marks {
			switch m.Type {
			case "bold":
				t.Bold = true
			case "link":
				var a struct {
					Href string `json:"href"`
				}
				_ = json.Unmarshal(m.Attrs, &a)
				t.Href = safeHref(a.Href)
			}
		}
		if last := len(out) - 1; last >= 0 && out[last].Bold == t.Bold && out[last].Href == t.Href {
			out[last].Text += t.Text
			continue
		}
		out = append(out, t)
	}
	// 空白だけの段落は出さない
	for _, t := range out {
		if strings.TrimSpace(t.Text) != "" {
			return out
		}
	}
	return nil
}

// safeHref は http(s) のページとサイト内のパスだけを通す（javascript: などを出さない）
func safeHref(href string) string {
	href = strings.TrimSpace(href)
	if strings.HasPrefix(href, "https://") || strings.HasPrefix(href, "http://") || (strings.HasPrefix(href, "/") && !strings.HasPrefix(href, "//")) {
		return href
	}
	return ""
}

// article は画面に出す本文。非公開になった神社・消した地酒の部品は飛ばす
func (d featureDef) article() []ArticleBlock {
	out := []ArticleBlock{}
	for _, def := range d.Article {
		b := def.ArticleBlock
		switch b.Type {
		case "shrine":
			s, ok := findShrine(def.shrine)
			if !ok {
				continue
			}
			item := s.item()
			b.Shrine = &item
		case "sake":
			s, ok := findLocalSake(def.sake)
			if !ok {
				continue
			}
			b.Sake = &s
		case "levels":
			for _, l := range def.levels {
				if s, ok := findShrine(l.shrine); ok {
					b.Levels = append(b.Levels, ArticleLevel{Shrine: s.item(), Difficulty: l.difficulty})
				}
			}
			if len(b.Levels) == 0 {
				continue
			}
		}
		out = append(out, b)
	}
	return out
}

// articleShrines は記事に神社カードを置いた神社（置いた順。同じ神社は1回だけ）
func (d featureDef) articleShrines() []ShrineItem {
	out := []ShrineItem{}
	seen := map[string]bool{}
	for _, b := range d.article() {
		if b.Shrine != nil && !seen[b.Shrine.ID] {
			seen[b.Shrine.ID] = true
			out = append(out, *b.Shrine)
		}
	}
	return out
}

// articleImage は特集の写真がないときに使う、記事の中で最初の写真（なければ最初の神社カードの写真）
func (d featureDef) articleImage() *Photo {
	var shrine *Photo
	for _, b := range d.article() {
		if b.Photo != nil {
			return b.Photo
		}
		if shrine == nil && b.Shrine != nil {
			shrine = b.Shrine.Image
		}
	}
	return shrine
}
