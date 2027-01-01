package main

import (
	"fmt"
	"net/http"
	"net/url"
	"slices"
)

// 特集。書き方は3つ。
//   - 条件で自動：条件（Query）に当てはまる神社を並べる
//   - 手で選ぶ（Curated）：管理画面で選んだ神社（Sections）を、神社ごとの文章と一緒に並べる
//   - 自由に書く（IsArticle）：管理画面のエディタで書いた本文（Article）を出す。article.go
// 下の featureDefs は DB を使わないとき（ローカル・テスト）の仮置き。

type featureDef struct {
	ID       string
	Title    string // Numbered のときは %d に件数が入る
	Numbered bool
	Summary  string
	Lead     string
	Query    url.Values // /api/shrines と同じ条件
	Unlisted bool       // true にすると sitemap.xml に載せない（未完成のページ用）

	Curated         bool // 手で選ぶ特集
	Sections        []featureSection
	Closing         []string // 締めの文章（段落ごと）
	IsArticle       bool     // 自由に書く特集
	Article         []articleBlockDef
	MetaDescription string  // 検索結果に出す説明文。空なら導入文を使う
	Photos          []Photo // 先頭がメイン写真
}

// featureSection は手で選んだ神社1社と、その文章
type featureSection struct {
	Shrine     string // 神社の ID
	Heading    string
	Body       []string
	Difficulty int // きつさ（1〜3）。0 なら出さない
}

var featureDefs = []featureDef{
	{
		ID: "career", Title: "仕事でモヤモヤした日に行きたい神社%d選", Numbered: true,
		Summary: "参拝のあとに寄りたい蕎麦屋と酒場も",
		Lead:    "上司のこと、評価のこと、この先のこと。仕事でモヤモヤが続く日は、気持ちを切り替えに神社へ。仕事運や出世を願う神社と、参拝のあとに寄りたいお店をまとめました。",
		Query:   url.Values{"worry": {"career"}},
	},
	{
		ID: "kagurazaka-night", Title: "縁結び神社と、神楽坂の夜",
		Summary: "良縁祈願のあとは小料理屋で日本酒",
		Lead:    "神楽坂の近くにある神社にお参りしたら、そのまま神楽坂の路地へ。小料理屋や和食店で日本酒をゆっくり楽しむ、夜の過ごし方をまとめました。",
		Query:   url.Values{"q": {"神楽坂"}},
	},
	{
		ID: "yakuyoke-kanpai", Title: "厄を祓って、酒場で乾杯",
		Summary: "厄除け神社と、帰りに寄れる居酒屋",
		Lead:    "悪いことが続いた日や、厄年で落ち着かないときは、厄除けの神社へ。お参りで気持ちを切り替えたら、帰りに酒場で乾杯しましょう。",
		Query:   url.Values{"q": {"厄除け"}},
	},
	{
		ID: "solo", Title: "一人で行ける神社と一杯",
		Summary: "カウンターで気軽に飲めるお店",
		Lead:    "一人で神社に行って、一人で一杯。一人でも入りやすいお店が近くにある神社を集めました。",
		Query:   url.Values{"k": {"solo"}},
	},
}

func (d featureDef) items() []ShrineItem {
	if d.IsArticle {
		return d.articleShrines()
	}
	if d.Curated {
		out := make([]ShrineItem, 0, len(d.Sections))
		for _, s := range d.sections() {
			out = append(out, s.Shrine)
		}
		return out
	}
	return buildShrineList(parseListQuery(d.Query)).Items
}

// sections は手で選んだ神社のうち、公開中のものを並べた順に返す
func (d featureDef) sections() []FeatureSection {
	out := []FeatureSection{}
	for _, s := range d.Sections {
		shrine, ok := findShrine(s.Shrine)
		if !ok {
			continue
		}
		body := s.Body
		if body == nil {
			body = []string{}
		}
		out = append(out, FeatureSection{Shrine: shrine.item(), Heading: s.Heading, Body: body, Difficulty: s.Difficulty})
	}
	return out
}

func (d featureDef) summary() Feature {
	title := d.Title
	if d.Numbered {
		title = fmt.Sprintf(d.Title, len(d.items()))
	}
	f := Feature{ID: d.ID, Title: title, Summary: d.Summary}
	if len(d.Photos) > 0 {
		f.Image = &d.Photos[0]
	} else if d.IsArticle {
		f.Image = d.articleImage()
	} else if sections := d.sections(); len(sections) > 0 {
		// 特集の写真がなければ、先頭の神社の写真を使う
		f.Image = sections[0].Shrine.Image
	}
	return f
}

func featureSummaries(defs []featureDef) []Feature {
	out := make([]Feature, 0, len(defs))
	for _, d := range defs {
		out = append(out, d.summary())
	}
	return out
}

// FeatureSection は手で選ぶ特集の、神社1社分
type FeatureSection struct {
	Shrine     ShrineItem `json:"shrine"`
	Heading    string     `json:"heading,omitempty"`
	Body       []string   `json:"body"`
	Difficulty int        `json:"difficulty,omitempty"` // きつさ（1〜3）
}

type FeatureDetail struct {
	Feature
	Lead      string       `json:"lead"`
	ListQuery string       `json:"listQuery"` // 一覧ページで同じ条件を開くためのクエリ
	Items     []ShrineItem `json:"items"`
	Others    []Feature    `json:"others"`

	// 手で選ぶ特集だけ
	Sections        []FeatureSection `json:"sections,omitempty"`
	Closing         []string         `json:"closing,omitempty"`
	MetaDescription string           `json:"metaDescription,omitempty"`

	// 自由に書く特集だけ
	Article []ArticleBlock `json:"article,omitempty"`
}

func handleFeatures(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, featureSummaries(featureDefs))
}

func handleFeature(w http.ResponseWriter, r *http.Request) {
	i := slices.IndexFunc(featureDefs, func(d featureDef) bool { return d.ID == r.PathValue("id") })
	if i < 0 {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "not found"})
		return
	}
	d := featureDefs[i]
	others := slices.Delete(slices.Clone(featureDefs), i, i+1)
	detail := FeatureDetail{
		Feature:   d.summary(),
		Lead:      d.Lead,
		ListQuery: d.Query.Encode(),
		Items:     d.items(),
		Others:    featureSummaries(others),

		MetaDescription: d.MetaDescription,
	}
	if d.IsArticle {
		detail.ListQuery = ""
		detail.Lead = "" // 導入文も本文に書く。書き方を変える前の導入文が残っていても出さない
		detail.Article = d.article()
	} else if d.Curated {
		detail.ListQuery = "" // 条件で選んでいないので、同じ条件の一覧はない
		detail.Sections = d.sections()
		detail.Closing = d.Closing
	}
	writeJSON(w, http.StatusOK, detail)
}
