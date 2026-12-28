package main

import (
	"encoding/xml"
	"log"
	"net/http"
	"net/url"
	"os"
	"strings"
)

// sitemap.xml。神社・祭神・特集・参拝記録のデータから URL を作るので、データを増やせば自動で載る。
// 各データの Unlisted を true にすると、そのページだけ外せる。

// defaultSiteURL はフロントの公開 URL。SITE_URL で上書きできる（独自ドメインに移したときなど）。
const defaultSiteURL = "https://jinja-meshinomi.com"

// sitemap に載せる固定ページ（トップと一覧系）
var sitemapStaticPaths = []string{"/", "/shrines", "/areas", "/stations", "/deities", "/timeline/deities", "/timeline/shrines", "/features", "/logs", "/about"}

func siteURL() string {
	if v := os.Getenv("SITE_URL"); v != "" {
		return strings.TrimRight(v, "/")
	}
	return defaultSiteURL
}

func sitemapPaths() []string {
	paths := append([]string{}, sitemapStaticPaths...)
	// 地酒の一覧（登録があるときだけ）。#114
	if len(localSakeDefs) > 0 {
		paths = append(paths, "/sakes")
	}
	// 悩み別・エリア別の一覧ページ（神社が1件以上あるものだけ）。#68
	for _, w := range worries {
		if (listQuery{worry: w.Slug}).hasListed() {
			paths = append(paths, worryPath(w.Slug))
		}
	}
	for _, p := range prefectures() {
		if (listQuery{pref: p.Slug}).hasListed() {
			paths = append(paths, p.Path)
		}
	}
	for _, a := range areas {
		if (listQuery{area: a.Slug}).hasListed() {
			paths = append(paths, areaPath(a.Slug))
		}
	}
	for _, s := range shrines {
		if !s.Unlisted {
			paths = append(paths, s.Path())
		}
	}
	for _, d := range buildDeities() {
		paths = append(paths, "/deities/"+url.PathEscape(d.Slug))
	}
	for _, d := range featureDefs {
		if !d.Unlisted {
			paths = append(paths, "/features/"+url.PathEscape(d.ID))
		}
	}
	for _, d := range logDefs {
		if !d.Unlisted {
			paths = append(paths, "/logs/"+url.PathEscape(d.ID))
		}
	}
	return paths
}

// hasListed は、条件に合う神社のうち sitemap に載せるもの（Unlisted でないもの）が1件以上あるか
func (q listQuery) hasListed() bool {
	for _, s := range shrines {
		if !s.Unlisted && q.match(s) {
			return true
		}
	}
	return false
}

type sitemapURL struct {
	Loc string `xml:"loc"`
}

type sitemapURLSet struct {
	XMLName xml.Name     `xml:"urlset"`
	Xmlns   string       `xml:"xmlns,attr"`
	URLs    []sitemapURL `xml:"url"`
}

func handleSitemap(w http.ResponseWriter, r *http.Request) {
	base := siteURL()
	set := sitemapURLSet{Xmlns: "http://www.sitemaps.org/schemas/sitemap/0.9"}
	for _, p := range sitemapPaths() {
		set.URLs = append(set.URLs, sitemapURL{Loc: base + p})
	}
	w.Header().Set("Content-Type", "application/xml; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=0, s-maxage=3600")
	w.Write([]byte(xml.Header))
	enc := xml.NewEncoder(w)
	enc.Indent("", "  ")
	if err := enc.Encode(set); err != nil {
		log.Printf("write sitemap: %v", err)
	}
}
