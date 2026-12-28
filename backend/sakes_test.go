package main

import (
	"context"
	"net/http"
	"testing"
)

func TestLocalSakesFromDB(t *testing.T) {
	t.Setenv("IMAGE_BASE_URL", "https://img.example.test")
	useCatalog(t, openTestDB(t))

	// 愛宕神社（東京都）：ゆかりのある京都の地酒が先、そのあと東京都の地酒
	var atago ShrineDetail
	getJSON(t, newMux(""), "/api/shrines/atago", &atago)
	if len(atago.LocalSakes) != 3 || atago.LocalSakes[0].Name != "月桂冠" || atago.LocalSakes[1].Name != "澤乃井" {
		t.Fatalf("地酒の順: %+v", atago.LocalSakes)
	}
	if k := atago.LocalSakes[0]; k.Place != "京都府京都市伏見区" || k.Image != nil || k.Shrine == nil ||
		*k.Shrine != (SakeShrine{ID: "atago", Path: "/tokyo/minato/atago", Name: "愛宕神社", Note: "御神酒の蔵元"}) {
		t.Errorf("ゆかりのある地酒: %+v %+v", k, k.Shrine)
	}
	if k := atago.LocalSakes[1]; k.Image == nil || k.Image.Alt != "澤乃井" || k.Image.License != "CC BY-SA 4.0" || len(k.Description) != 2 || k.Shrine != nil {
		t.Errorf("写真（説明がなければお酒の名前）・出典・紹介: %+v %+v", k, k.Image)
	}
	if k := atago.LocalSakes[2]; k.Shrine != nil || k.Place != "東京都" {
		t.Errorf("非公開の神社は出さない・市区町村がなければ都道府県だけ: %+v", k)
	}

	// ほかの神社には、別の都道府県の地酒は出ない
	var hie ShrineDetail
	getJSON(t, newMux(""), "/api/shrines/hie", &hie)
	if len(hie.LocalSakes) != 2 {
		t.Errorf("日枝神社: %+v", hie.LocalSakes)
	}
}

func TestLocalSakesInList(t *testing.T) {
	useCatalog(t, openTestDB(t))
	mux := newMux("")
	for target, want := range map[string]int{
		"/api/shrines?pref=tokyo":             2,
		"/api/shrines?pref=kyoto":             1,
		"/api/shrines":                        0,
		"/api/shrines?pref=tokyo&city=minato": 0,
	} {
		var r ShrineListResponse
		if code := getJSON(t, mux, target, &r); code != http.StatusOK || len(r.Sakes) != want {
			t.Errorf("%s: %d件（%d）、want %d件", target, len(r.Sakes), code, want)
		}
	}
}

// 管理画面のマイグレーション前の DB でも読める
func TestLoadCatalogWithoutSakes(t *testing.T) {
	db := openTestDB(t)
	if _, err := db.ExecContext(context.Background(), "DROP TABLE sakes"); err != nil {
		t.Fatal(err)
	}
	if c := useCatalog(t, db); len(c.localSakes) != 0 || len(c.shrines) != 2 {
		t.Errorf("地酒なしで読む: %+v", c.localSakes)
	}
}

// DB を使わないときは空の配列（null にしない）
func TestLocalSakesWithoutDB(t *testing.T) {
	var d ShrineDetail
	getJSON(t, newMux(""), "/api/shrines/"+shrines[0].ID, &d)
	if d.LocalSakes == nil || len(d.LocalSakes) != 0 {
		t.Errorf("localSakes = %v", d.LocalSakes)
	}
}
