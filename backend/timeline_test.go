package main

import (
	"encoding/json"
	"net/http"
	"slices"
	"testing"
)

func TestShrineTimeline(t *testing.T) {
	rec := serve(newMux(""), http.MethodGet, "/api/timeline/shrines")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
	var list []TimelineShrine
	if err := json.NewDecoder(rec.Body).Decode(&list); err != nil {
		t.Fatal(err)
	}
	// data.go で創建を入れてある2社だけ。古い順
	if len(list) != 2 || list[0].ID != "hie" || list[1].ID != "atago" {
		t.Fatalf("%+v", list)
	}
	if list[0].Path == "" || list[0].Label != "文明10年（1478年）" || *list[0].Year != 1478 {
		t.Errorf("%+v", list[0])
	}
}

func TestShrineTimelineOrder(t *testing.T) {
	orig := shrines
	t.Cleanup(func() { shrines = orig })
	shrines = slices.Clone(shrines)
	shrines[0].Founded = &Founded{Year: yearPtr(768), Label: "768年"}
	shrines[1].Founded = &Founded{Year: yearPtr(-91), Label: "崇神天皇7年（社伝）"}
	shrines[2].Founded = &Founded{Label: "神代"}
	shrines[3].Founded = &Founded{Year: yearPtr(1), Label: "載せない"}
	shrines[3].Unlisted = true
	shrines[4].Founded = &Founded{Label: "不詳"}

	got := []string{}
	for _, s := range buildShrineTimeline() {
		got = append(got, s.Label)
	}
	if want := []string{"神代", "不詳", "崇神天皇7年（社伝）", "768年"}; !slices.Equal(got, want) {
		t.Errorf("got %v, want %v", got, want)
	}
}
