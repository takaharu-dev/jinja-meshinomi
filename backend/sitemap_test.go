package main

import (
	"encoding/xml"
	"net/http"
	"slices"
	"strings"
	"testing"
)

func decodeSitemap(t *testing.T, mux *http.ServeMux, target string) []string {
	t.Helper()
	rec := serve(mux, http.MethodGet, target)
	if rec.Code != http.StatusOK {
		t.Fatalf("%s: status = %d", target, rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); !strings.HasPrefix(ct, "application/xml") {
		t.Errorf("%s: content-type = %q", target, ct)
	}
	var set sitemapURLSet
	if err := xml.NewDecoder(rec.Body).Decode(&set); err != nil {
		t.Fatalf("%s: decode: %v", target, err)
	}
	if set.Xmlns != "http://www.sitemaps.org/schemas/sitemap/0.9" {
		t.Errorf("xmlns = %q", set.Xmlns)
	}
	locs := make([]string, len(set.URLs))
	for i, u := range set.URLs {
		locs[i] = u.Loc
	}
	return locs
}

func TestSitemap(t *testing.T) {
	locs := decodeSitemap(t, newMux(""), "/api/sitemap.xml")

	want := []string{
		"https://jinja-meshinomi.com/",
		"https://jinja-meshinomi.com/shrines",
		"https://jinja-meshinomi.com/areas",
		"https://jinja-meshinomi.com/stations",
		"https://jinja-meshinomi.com/deities",
		"https://jinja-meshinomi.com/deities/ooyamakuinokami",
		"https://jinja-meshinomi.com/timeline/deities",
		"https://jinja-meshinomi.com/timeline/shrines",
		"https://jinja-meshinomi.com/shindan",
		"https://jinja-meshinomi.com/features",
		"https://jinja-meshinomi.com/logs",
		"https://jinja-meshinomi.com/about",
		"https://jinja-meshinomi.com/tokyo/minato/atago",
		"https://jinja-meshinomi.com/worries/career",
		"https://jinja-meshinomi.com/tokyo/minato",
		"https://jinja-meshinomi.com/tokyo",
		"https://jinja-meshinomi.com/features/career",
		"https://jinja-meshinomi.com/logs/2026-10-24-hie",
	}
	for _, w := range want {
		if !slices.Contains(locs, w) {
			t.Errorf("missing %s", w)
		}
	}
	// 今は全件載せる
	lists := 0 // 悩み別・都道府県別・エリア別の一覧ページ（神社があるものだけ）
	for _, p := range prefectures() {
		if (listQuery{pref: p.Slug}).count() > 0 {
			lists++
		}
	}
	for _, w := range worries {
		if (listQuery{worry: w.Slug}).count() > 0 {
			lists++
		}
	}
	for _, a := range areas {
		if (listQuery{area: a.Slug}).count() > 0 {
			lists++
		}
	}
	if n := len(sitemapStaticPaths) + lists + len(shrines) + len(buildDeities()) + len(featureDefs) + len(logDefs); len(locs) != n {
		t.Errorf("urls = %d, want %d", len(locs), n)
	}
	// 個人の保存リストは載せない
	if slices.Contains(locs, "https://jinja-meshinomi.com/saved") {
		t.Error("/saved が入っている")
	}
}

func TestSitemapUnlisted(t *testing.T) {
	origShrines, origFeatures, origLogs := shrines, featureDefs, logDefs
	t.Cleanup(func() { shrines, featureDefs, logDefs = origShrines, origFeatures, origLogs })

	shrines = slices.Clone(shrines)
	shrines[0].Unlisted = true
	featureDefs = slices.Clone(featureDefs)
	featureDefs[0].Unlisted = true
	logDefs = slices.Clone(logDefs)
	logDefs[0].Unlisted = true

	paths := sitemapPaths()
	for _, p := range []string{shrines[0].Path(), "/features/" + featureDefs[0].ID, "/logs/" + logDefs[0].ID} {
		if slices.Contains(paths, p) {
			t.Errorf("Unlisted の %s が入っている", p)
		}
	}
	if !slices.Contains(paths, shrines[1].Path()) {
		t.Errorf("Unlisted でない %s が入っていない", shrines[1].ID)
	}
}

func TestSitemapSiteURL(t *testing.T) {
	t.Setenv("SITE_URL", "https://example.com/")
	locs := decodeSitemap(t, newMux(""), "/api/sitemap.xml")
	if locs[0] != "https://example.com/" {
		t.Errorf("loc = %q", locs[0])
	}
}

// Go がフロントも配信するときは /sitemap.xml も index.html ではなく sitemap を返す
func TestSitemapWithStatic(t *testing.T) {
	dir := t.TempDir()
	mustWrite(t, dir+"/index.html", "<p>index</p>")
	if locs := decodeSitemap(t, newMux(dir), "/sitemap.xml"); len(locs) == 0 {
		t.Error("urls が空")
	}
}
