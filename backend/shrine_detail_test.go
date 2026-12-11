package main

import (
	"encoding/json"
	"net/http"
	"slices"
	"strings"
	"testing"
)

func TestShrineDetail(t *testing.T) {
	rec := serve(newMux(""), http.MethodGet, "/api/shrines/atago")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
	var d ShrineDetail
	if err := json.NewDecoder(rec.Body).Decode(&d); err != nil {
		t.Fatal(err)
	}
	if d.Name != "愛宕神社" || d.Worry.Slug != "career" || d.Area.Label != "港区" {
		t.Errorf("basic fields: %+v", d)
	}
	if want := []string{"仕事・出世", "御朱印あり", "駅から徒歩5分以内"}; !slices.Equal(d.Tags, want) {
		t.Errorf("tags = %v, want %v", d.Tags, want)
	}
	if len(d.Days) == 0 || len(d.Shops) != 2 || len(d.Thumbs) != 5 {
		t.Errorf("days=%d shops=%d thumbs=%d", len(d.Days), len(d.Shops), len(d.Thumbs))
	}
	if d.Location != nil {
		t.Errorf("緯度・経度がなければ location を省く: %+v", d.Location)
	}
	// 同じ悩み（仕事・出世）の神社が人気順で並ぶ
	var rel []string
	for _, r := range d.Related {
		rel = append(rel, r.ID)
	}
	if want := []string{"hie", "akagi", "kotohiragu"}; !slices.Equal(rel, want) {
		t.Errorf("related = %v, want %v", rel, want)
	}
}

func TestShrineDetailDefaults(t *testing.T) {
	// 見どころ・お店などが未入力なら、仮の文字で埋めずに出さない
	d := buildShrineDetail(shrineByID("koami"))
	if d.Shops == nil || len(d.Shops) != 0 {
		t.Errorf("お店が未入力なら空の配列（JSON で null にしない）: %#v", d.Shops)
	}
	if d.Sake == nil || len(d.Sake) != 0 {
		t.Errorf("地酒が未入力なら空の配列: %#v", d.Sake)
	}
	for _, row := range d.Info {
		if strings.Contains(row.Value, "公式サイトで確認") && row.Label != "御朱印" {
			t.Errorf("仮の行を出さない: %+v", row)
		}
		if row.Label == "参拝時間" {
			t.Errorf("参拝時間は未入力なので出さない: %+v", row)
		}
	}
	for _, row := range d.Info {
		if row.Label == "見どころ" {
			t.Errorf("見どころ should be omitted: %+v", row)
		}
	}
	if slices.Contains(d.Tags, "駅から徒歩5分以内") {
		t.Errorf("koami is 7 min walk: %v", d.Tags)
	}
	if len(d.Related) != 3 {
		t.Errorf("related should be filled up by popularity: %v", d.Related)
	}
	for _, r := range d.Related {
		if r.ID == "koami" {
			t.Error("related should not include itself")
		}
	}
}

func TestShrineDetailDeitiesAndGroups(t *testing.T) {
	atago := buildShrineDetail(shrineByID("atago"))
	if len(atago.Deities) != 1 || atago.Deities[0].Name != "火産霊命" {
		t.Errorf("deities = %+v", atago.Deities)
	}
	if want := (InfoRow{Label: "ご祭神", Value: "火産霊命（ほむすびのみこと）"}); atago.Info[1] != want {
		t.Errorf("ご祭神はご利益の下: %+v", atago.Info)
	}
	if atago.Groups == nil || len(atago.Groups) != 0 {
		t.Errorf("くくりがなければ空の配列（JSON で null にしない）: %#v", atago.Groups)
	}

	hie := buildShrineDetail(shrineByID("hie"))
	if len(hie.Groups) != 1 || hie.Groups[0].Label != "東京十社" {
		t.Errorf("groups = %+v", hie.Groups)
	}

	// 祭神が未入力なら「ご祭神」の行を出さず、空の配列を返す
	koami := buildShrineDetail(shrineByID("koami"))
	if koami.Deities == nil || len(koami.Deities) != 0 {
		t.Errorf("deities = %#v", koami.Deities)
	}
	for _, row := range koami.Info {
		if row.Label == "ご祭神" {
			t.Errorf("ご祭神 should be omitted: %+v", row)
		}
	}
}

func TestDeityNames(t *testing.T) {
	got := deityNames([]Deity{{Name: "天照皇大神", Kana: "あまてらすすめおおかみ"}, {Name: "豊受大神"}})
	if want := "天照皇大神（あまてらすすめおおかみ）・豊受大神"; got != want {
		t.Errorf("deityNames = %q, want %q", got, want)
	}
}

func TestShrineDetailNotFound(t *testing.T) {
	if rec := serve(newMux(""), http.MethodGet, "/api/shrines/nope"); rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want 404", rec.Code)
	}
}

// リールの URL を、開く URL と埋め込み用の URL にそろえる（#90）
func TestInstagramReel(t *testing.T) {
	for _, tc := range []struct{ in, page, embed string }{
		{"https://www.instagram.com/reel/DAbc123_-x/", "https://www.instagram.com/reel/DAbc123_-x/", "https://www.instagram.com/reel/DAbc123_-x/embed/"},
		{" https://www.instagram.com/reel/DAbc123/?igsh=MWx0dGJ6 ", "https://www.instagram.com/reel/DAbc123/", "https://www.instagram.com/reel/DAbc123/embed/"},
		{"https://instagram.com/reels/DAbc123", "https://www.instagram.com/reel/DAbc123/", "https://www.instagram.com/reel/DAbc123/embed/"},
		{"https://www.instagram.com/p/DAbc123/", "https://www.instagram.com/p/DAbc123/", "https://www.instagram.com/p/DAbc123/embed/"},
		{"", "", ""},
		{"https://www.instagram.com/jinja_meshinomi/", "", ""},
		{"http://www.instagram.com/reel/DAbc123/", "", ""},
		{"https://evil.example/reel/DAbc123/", "", ""},
		{"https://www.instagram.com/reel/DAbc123/embed/", "", ""},
		{"javascript:alert(1)", "", ""},
	} {
		page, embed := instagramReel(tc.in)
		if page != tc.page || embed != tc.embed {
			t.Errorf("instagramReel(%q) = %q, %q; want %q, %q", tc.in, page, embed, tc.page, tc.embed)
		}
	}
}

// リールがあればそのリールを開き、なければアカウントのページを開く（#90）
func TestShrineDetailInstagram(t *testing.T) {
	s := shrineByID("atago")
	d := buildShrineDetail(s)
	if d.InstagramURL != "https://www.instagram.com/jinja_meshinomi/" || d.InstagramEmbedURL != "" {
		t.Errorf("リールがなければアカウントのページ: %q %q", d.InstagramURL, d.InstagramEmbedURL)
	}
	s.InstagramURL = "https://www.instagram.com/reel/DAbc123/?igsh=x"
	d = buildShrineDetail(s)
	if d.InstagramURL != "https://www.instagram.com/reel/DAbc123/" || d.InstagramEmbedURL != "https://www.instagram.com/reel/DAbc123/embed/" {
		t.Errorf("リールがあればそのリール: %q %q", d.InstagramURL, d.InstagramEmbedURL)
	}
}
