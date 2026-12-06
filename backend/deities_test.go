package main

import (
	"encoding/json"
	"net/http"
	"testing"
)

func TestDeities(t *testing.T) {
	rec := serve(newMux(""), http.MethodGet, "/api/deities")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
	var list []DeityCount
	if err := json.NewDecoder(rec.Body).Decode(&list); err != nil {
		t.Fatal(err)
	}
	if len(list) != 2 || list[0].Count != 1 {
		t.Fatalf("data.go の祭神（愛宕神社・日枝神社）: %+v", list)
	}
}

func TestDeityDetail(t *testing.T) {
	rec := serve(newMux(""), http.MethodGet, "/api/deities/ooyamakuinokami")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
	var d DeityDetail
	if err := json.NewDecoder(rec.Body).Decode(&d); err != nil {
		t.Fatal(err)
	}
	if d.Name != "大山咋神" || len(d.Items) != 1 || d.Items[0].ID != "hie" || d.Others == nil {
		t.Errorf("detail = %+v", d)
	}
	if rec := serve(newMux(""), http.MethodGet, "/api/deities/nope"); rec.Code != http.StatusNotFound {
		t.Errorf("ない祭神は 404: %d", rec.Code)
	}
}

func TestBuildDeitiesCountsAndOrder(t *testing.T) {
	orig := shrines
	t.Cleanup(func() { shrines = orig })
	a := Deity{Name: "天照大御神", Kana: "あまてらすおおみかみ", Slug: "amaterasu"}
	b := Deity{Name: "豊受大御神", Kana: "とようけのおおみかみ", Slug: "toyouke"}
	c := Deity{Name: "読みなし", Slug: ""}
	shrines = []Shrine{
		{ID: "x", Popularity: 1, Deities: []Deity{a, b, c}},
		{ID: "y", Popularity: 5, Deities: []Deity{a}},
	}
	list := buildDeities()
	if len(list) != 2 || list[0].Slug != "amaterasu" || list[0].Count != 2 || list[1].Count != 1 {
		t.Fatalf("多い順・slug のない祭神は除く: %+v", list)
	}
	d, ok := buildDeityDetail("amaterasu")
	if !ok || d.Items[0].ID != "y" || len(d.Others) != 1 || d.Others[0].Slug != "toyouke" {
		t.Errorf("人気順・一緒に祀られている祭神: %+v", d)
	}
}
