package main

import (
	"net/http"
	"net/url"
	"slices"
	"strconv"
	"strings"
)

// GET /api/shrines
//
//	worry=<slug>  悩み（1つ）
//	area=<slug>   エリア（1つ）
//	pref=<slug>   都道府県（city がなければ都道府県で絞る。/{都道府県} の一覧ページ）
//	k=<slug>      こだわり（複数可・すべて満たすもの）
//	q=<text>      キーワード（空白区切り・すべて含むもの）
//	sort=new|popular|near
//	station=<駅名> 最寄り駅（例：神谷町駅）
//	limit=<件数>   items に入れる件数（total は全部の件数のまま）。なければ全部
//	id=<id>       神社ID（複数可・保存リスト用。指定するとその神社だけに絞る）

type ShrineItem struct {
	ID         string `json:"id"`
	Path       string `json:"path"` // 神社のページの URL
	Name       string `json:"name"`
	Worry      Option `json:"worry"`
	Area       Option `json:"area"`
	Stations   string `json:"stations"`
	Access     string `json:"access"`
	Benefit    string `json:"benefit"`
	Catch      string `json:"catch"`
	AfterVisit string `json:"afterVisit"`
	Goshuin    bool   `json:"goshuin"`
	Image      *Photo `json:"image,omitempty"` // メイン写真（写真がなければ出さない）
}

// FilterOption の Count は「このチップを押したら何件になるか」
type FilterOption struct {
	Slug     string `json:"slug"`
	Label    string `json:"label"`
	Path     string `json:"path,omitempty"` // エリアだけ：エリアの一覧ページの URL
	Count    int    `json:"count"`
	Selected bool   `json:"selected"`
}

type Filters struct {
	Worry []FilterOption `json:"worry"`
	// 都道府県。都道府県・エリアで絞っていなければ神社のある都道府県すべて、絞っていればその都道府県だけ（#82）
	Prefecture []FilterOption `json:"prefecture"`
	// エリア（市区町村）。都道府県・エリアで絞っているときだけ、その都道府県の市区町村を出す（全国分は多すぎるため）
	Area     []FilterOption `json:"area"`
	Kodawari []FilterOption `json:"kodawari"`
}

type ShrineListResponse struct {
	Total int `json:"total"`
	// 都道府県（pref で絞ったとき・エリアを選んだときのその都道府県）。path は都道府県の一覧ページの URL
	Prefecture *Option      `json:"prefecture,omitempty"`
	Items      []ShrineItem `json:"items"`
	Filters    Filters      `json:"filters"`
	Q          string       `json:"q"`
	Station    string       `json:"station"`
	Sort       string       `json:"sort"`
	// その都道府県の地酒（都道府県で絞ったときだけ。登録がなければ省く）。#112
	Sakes []LocalSake `json:"sakes,omitempty"`
}

const (
	sortNew     = "new"
	sortPopular = "popular"
	sortNear    = "near"
)

type listQuery struct {
	worry    string
	area     string
	pref     string // 都道府県の slug。area がなければ都道府県で絞る
	station  string
	kodawari []string
	terms    []string
	sort     string
	byID     bool     // id が指定されたか（存在しない ID だけでも 0 件にするため）
	ids      []string // 存在する神社の ID だけ
	limit    int      // items に入れる件数。0 なら全部
}

// 保存リストで一度に指定できる ID の上限
const maxIDs = 100

// parseListQuery は不明な値を無視して検索条件を組み立てる
func parseListQuery(v url.Values) listQuery {
	var q listQuery
	if _, ok := findOption(worries, v.Get("worry")); ok {
		q.worry = v.Get("worry")
	}
	if _, ok := findOption(areas, v.Get("area")); ok {
		q.area = v.Get("area")
	}
	// エリアの一覧ページ（/{都道府県}/{市区町村}）からは pref・city で指定する。#68
	if slug, ok := findAreaByPath(v.Get("pref"), v.Get("city")); ok {
		q.area = slug
	} else if v.Get("city") == "" && q.area == "" {
		// 都道府県の一覧ページ（/{都道府県}）からは pref だけで指定する
		if _, ok := findPrefecture(v.Get("pref")); ok {
			q.pref = v.Get("pref")
		}
	}
	if st := v.Get("station"); st != "" && slices.ContainsFunc(shrines, func(s Shrine) bool { return slices.Contains(s.StationList(), st) }) {
		q.station = st
	}
	for _, k := range v["k"] {
		if _, ok := findOption(kodawaris, k); ok && !slices.Contains(q.kodawari, k) {
			q.kodawari = append(q.kodawari, k)
		}
	}
	q.terms = strings.Fields(strings.ToLower(v.Get("q")))
	if ids := v["id"]; len(ids) > 0 {
		q.byID = true
		for _, id := range ids[:min(len(ids), maxIDs)] {
			if _, ok := findShrine(id); ok && !slices.Contains(q.ids, id) {
				q.ids = append(q.ids, id)
			}
		}
	}
	switch s := v.Get("sort"); s {
	case sortPopular, sortNear:
		q.sort = s
	default:
		q.sort = sortNew
	}
	if n, err := strconv.Atoi(v.Get("limit")); err == nil && n > 0 {
		q.limit = n
	}
	return q
}

func (q listQuery) match(s Shrine) bool {
	if q.byID && !slices.Contains(q.ids, s.ID) {
		return false
	}
	if q.worry != "" && s.Worry != q.worry {
		return false
	}
	if q.area != "" && s.Area != q.area {
		return false
	}
	if q.pref != "" && prefOf(s.Area).Pref != q.pref {
		return false
	}
	if q.station != "" && !slices.Contains(s.StationList(), q.station) {
		return false
	}
	for _, k := range q.kodawari {
		if !s.Has(k) {
			return false
		}
	}
	if len(q.terms) > 0 {
		text := strings.ToLower(strings.Join([]string{
			s.Name, label(worries, s.Worry), label(areas, s.Area), s.Stations,
			s.Catch, s.Benefit, s.AfterVisit,
		}, " "))
		for _, t := range q.terms {
			if !strings.Contains(text, t) {
				return false
			}
		}
	}
	return true
}

func (q listQuery) count() int {
	n := 0
	for _, s := range shrines {
		if q.match(s) {
			n++
		}
	}
	return n
}

// singleOptions は悩み・エリアのような「1つだけ選ぶ」チップを作る。
// 神社が1件もない選択肢は、選択中でない限り出さない。
func singleOptions(opts []Option, selected string, hasAny func(slug string) bool, with func(slug string) listQuery) []FilterOption {
	out := []FilterOption{}
	for _, o := range opts {
		on := o.Slug == selected
		if !on && !hasAny(o.Slug) {
			continue
		}
		next := o.Slug
		if on {
			next = ""
		}
		out = append(out, FilterOption{Slug: o.Slug, Label: o.Label, Path: o.Path, Count: with(next).count(), Selected: on})
	}
	return out
}

// item は一覧に出す1件分
func (s Shrine) item() ShrineItem {
	w, _ := findOption(worries, s.Worry)
	a, _ := findOption(areas, s.Area)
	return ShrineItem{
		ID: s.ID, Path: s.Path(), Name: s.Name, Worry: Option{Slug: w.Slug, Label: w.Label}, Area: a,
		Stations: s.Stations, Access: s.Access(), Benefit: s.Benefit, Catch: s.Catch,
		AfterVisit: s.AfterVisit, Goshuin: s.Has("goshuin"), Image: s.mainImage(),
	}
}

func buildShrineList(q listQuery) ShrineListResponse {
	matched := []Shrine{}
	for _, s := range shrines {
		if q.match(s) {
			matched = append(matched, s)
		}
	}
	switch q.sort {
	case sortPopular:
		slices.SortStableFunc(matched, func(a, b Shrine) int { return b.Popularity - a.Popularity })
	case sortNear:
		// 徒歩分数が分からない神社は最後
		walk := func(s Shrine) int {
			if s.WalkMin < 0 {
				return 1 << 30
			}
			return s.WalkMin
		}
		slices.SortStableFunc(matched, func(a, b Shrine) int { return walk(a) - walk(b) })
	}

	total := len(matched)
	if q.limit > 0 {
		matched = matched[:min(q.limit, total)]
	}
	items := make([]ShrineItem, 0, len(matched))
	for _, s := range matched {
		items = append(items, s.item())
	}

	var f Filters
	f.Worry = singleOptions(worries, q.worry,
		func(slug string) bool {
			return slices.ContainsFunc(shrines, func(s Shrine) bool { return s.Worry == slug })
		},
		func(slug string) listQuery { n := q; n.worry = slug; return n })
	// 都道府県・エリアのチップ。全国の市区町村を一度に並べると多すぎるので、
	// 都道府県が決まっていなければ都道府県だけ、決まっていればその都道府県と市区町村を出す（#82）
	ctxPref := q.pref
	if q.area != "" {
		ctxPref = prefOf(q.area).Pref
	}
	areaOpts := []Option{}
	if ctxPref == "" {
		f.Prefecture = singleOptions(prefectures(), "",
			func(slug string) bool {
				return slices.ContainsFunc(shrines, func(s Shrine) bool { return prefOf(s.Area).Pref == slug })
			},
			func(slug string) listQuery { n := q; n.pref = slug; return n })
	} else {
		p, _ := findPrefecture(ctxPref)
		cleared := q
		cleared.pref, cleared.area = "", ""
		f.Prefecture = []FilterOption{{Slug: p.Slug, Label: p.Label, Path: p.Path, Count: cleared.count(), Selected: true}}
		areaOpts = slices.DeleteFunc(slices.Clone(areas), func(a Option) bool { return prefOf(a.Slug).Pref != ctxPref })
	}
	f.Area = singleOptions(areaOpts, q.area,
		func(slug string) bool {
			return slices.ContainsFunc(shrines, func(s Shrine) bool { return s.Area == slug })
		},
		func(slug string) listQuery { n := q; n.area = slug; return n })
	for _, o := range kodawaris {
		on := slices.Contains(q.kodawari, o.Slug)
		n := q
		if on {
			n.kodawari = slices.DeleteFunc(slices.Clone(q.kodawari), func(k string) bool { return k == o.Slug })
		} else {
			n.kodawari = append(slices.Clone(q.kodawari), o.Slug)
		}
		f.Kodawari = append(f.Kodawari, FilterOption{Slug: o.Slug, Label: o.Label, Count: n.count(), Selected: on})
	}

	var pref *Option
	switch {
	case q.area != "":
		p := prefOf(q.area)
		pref = &Option{Slug: p.Pref, Label: p.PrefLabel, Path: prefPath(p.Pref)}
	case q.pref != "":
		o, _ := findPrefecture(q.pref)
		pref = &o
	}

	var sakes []LocalSake
	if q.pref != "" {
		sakes = sakesOfPrefecture(q.pref)
	}

	return ShrineListResponse{
		Prefecture: pref,
		Total:      total,
		Items:      items,
		Filters:    f,
		Q:          strings.Join(q.terms, " "),
		Station:    q.station,
		Sort:       q.sort,
		Sakes:      sakes,
	}
}

func handleShrines(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, buildShrineList(parseListQuery(r.URL.Query())))
}
