package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestBuildAreaPrefs(t *testing.T) {
	m := buildAreaPrefs([]areaRef{
		{Slug: "minato", Pref: "tokyo", PrefLabel: "東京都"},
		{Slug: "kyoto-ukyo", Pref: "kyoto", PrefLabel: "京都府"},
		{Slug: "sapporo-chuo", Pref: "hokkaido", PrefLabel: "北海道"},
		{Slug: "ichinomiya-chiba", Pref: "chiba", PrefLabel: "千葉県"},
		// 頭の「osaka-」を外すと、同じ大阪府の kita と重なるので外さない
		{Slug: "osaka-kita", Pref: "osaka", PrefLabel: "大阪府"},
		{Slug: "kita", Pref: "osaka", PrefLabel: "大阪府"},
		// 「kyoto-」だけの slug は空になるので外さない
		{Slug: "kyoto-", Pref: "kyoto", PrefLabel: "京都府"},
		// 「oita-」を外すと city だけになるので外さない（#73）
		{Slug: "oita-city", Pref: "oita", PrefLabel: "大分県"},
	})
	want := map[string]string{
		"minato":           "tokyo/minato",
		"kyoto-ukyo":       "kyoto/ukyo",
		"sapporo-chuo":     "hokkaido/sapporo-chuo",
		"ichinomiya-chiba": "chiba/ichinomiya-chiba",
		"osaka-kita":       "osaka/osaka-kita",
		"kita":             "osaka/kita",
		"kyoto-":           "kyoto/kyoto-",
		"oita-city":        "oita/oita-city",
	}
	for slug, w := range want {
		p := m[slug]
		if got := p.Pref + "/" + p.City; got != w {
			t.Errorf("%s: got %s, want %s", slug, got, w)
		}
	}
	if m["kyoto-ukyo"].PrefLabel != "京都府" {
		t.Errorf("PrefLabel = %q", m["kyoto-ukyo"].PrefLabel)
	}
}

func TestShrinePath(t *testing.T) {
	s, _ := findShrine("atago")
	if got := s.Path(); got != "/tokyo/minato/atago" {
		t.Errorf("Path = %s", got)
	}
	// 都道府県が分からないエリアは東京都として扱う
	if got := (Shrine{ID: "x", Area: "unknown-area"}).Path(); got != "/tokyo/unknown-area/x" {
		t.Errorf("Path = %s", got)
	}
}

func TestShrinePathInAPI(t *testing.T) {
	mux := newMux("")
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest("GET", "/api/shrines/atago", nil))
	var d ShrineDetail
	if err := json.Unmarshal(rec.Body.Bytes(), &d); err != nil {
		t.Fatal(err)
	}
	if d.Path != "/tokyo/minato/atago" {
		t.Errorf("path = %s", d.Path)
	}
	if d.Prefecture != (Option{Slug: "tokyo", Label: "東京都"}) {
		t.Errorf("prefecture = %+v", d.Prefecture)
	}
	for _, r := range d.Related {
		if r.Path == "" {
			t.Errorf("related %s に path がない", r.ID)
		}
	}
}

func TestLegacyShrineRedirect(t *testing.T) {
	mux := newMux("")
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest("GET", "/api/legacy/shrines/atago", nil))
	if rec.Code != http.StatusMovedPermanently {
		t.Fatalf("status = %d", rec.Code)
	}
	if loc := rec.Header().Get("Location"); loc != "/tokyo/minato/atago" {
		t.Errorf("Location = %s", loc)
	}

	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest("GET", "/api/legacy/shrines/no-such-shrine", nil))
	if rec.Code != http.StatusNotFound {
		t.Errorf("存在しない神社: status = %d", rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); !strings.HasPrefix(ct, "text/html") {
		t.Errorf("存在しない神社: Content-Type = %s", ct)
	}
	if body := rec.Body.String(); !strings.Contains(body, `content="noindex"`) || !strings.Contains(body, `href="/shrines"`) {
		t.Errorf("存在しない神社: サイトへ戻れる noindex の 404 ページになっていない: %s", body)
	}
}

func TestAreaListPaths(t *testing.T) {
	if a, _ := findOption(areas, "minato"); a.Path != "/tokyo/minato" {
		t.Errorf("areas の Path = %q", a.Path)
	}
	if slug, ok := findAreaByPath("tokyo", "minato"); !ok || slug != "minato" {
		t.Errorf("findAreaByPath = %q, %v", slug, ok)
	}
	if _, ok := findAreaByPath("kyoto", "minato"); ok {
		t.Error("都道府県が違うのに見つかった")
	}
	if worryPath("career") != "/worries/career" {
		t.Error(worryPath("career"))
	}
}

func TestShrineListByAreaPath(t *testing.T) {
	mux := newMux("")
	var res ShrineListResponse
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest("GET", "/api/shrines?pref=tokyo&city=minato", nil))
	if err := json.Unmarshal(rec.Body.Bytes(), &res); err != nil {
		t.Fatal(err)
	}
	if res.Total == 0 {
		t.Fatal("港区の神社が0件")
	}
	for _, it := range res.Items {
		if it.Area.Slug != "minato" {
			t.Errorf("%s のエリアが %s", it.ID, it.Area.Slug)
		}
	}
	var selected []FilterOption
	for _, o := range res.Filters.Area {
		if o.Selected {
			selected = append(selected, o)
		}
		if o.Path == "" {
			t.Errorf("エリアのチップ %s に path がない", o.Slug)
		}
	}
	if len(selected) != 1 || selected[0].Slug != "minato" || selected[0].Path != "/tokyo/minato" {
		t.Errorf("選択中のエリア = %+v", selected)
	}

	var top TopResponse
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest("GET", "/api/top", nil))
	if err := json.Unmarshal(rec.Body.Bytes(), &top); err != nil {
		t.Fatal(err)
	}
	if len(top.AreaGroups) == 0 || top.AreaGroups[0].Areas[0].Path == "" {
		t.Errorf("TOP のエリアに path がない: %+v", top.AreaGroups)
	}
}

func TestPhotoSrcset(t *testing.T) {
	cases := []struct {
		url   string
		width int
		want  string
	}{
		{"https://img.example/p/a.webp", 1600, "https://img.example/p/a-w480.webp 480w, https://img.example/p/a-w960.webp 960w, https://img.example/p/a.webp 1600w"},
		{"https://img.example/p/a.webp", 800, "https://img.example/p/a-w480.webp 480w, https://img.example/p/a.webp 800w"},
		{"https://img.example/p/a.webp", 480, ""}, // 縮めた写真がない
		{"https://img.example/p/a.webp", 0, ""},   // 幅が分からない（まだ作っていない）
		{"https://img.example/p/a.jpg", 1600, ""}, // WebP でない写真は縮めた写真を作っていない
	}
	for _, c := range cases {
		if got := photoSrcset(c.url, c.width); got != c.want {
			t.Errorf("photoSrcset(%s, %d) = %q, want %q", c.url, c.width, got, c.want)
		}
	}
}

func TestSafeHTTPURL(t *testing.T) {
	cases := map[string]string{
		"https://www.atago-jinja.com/": "https://www.atago-jinja.com/",
		" http://example.jp/a?b=1 ":    "http://example.jp/a?b=1",
		"javascript:alert(1)":          "",
		"ftp://example.jp/":            "",
		"www.atago-jinja.com":          "",
		"":                             "",
	}
	for in, want := range cases {
		if got := safeHTTPURL(in); got != want {
			t.Errorf("safeHTTPURL(%q) = %q, want %q", in, got, want)
		}
	}
}
