package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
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
}
