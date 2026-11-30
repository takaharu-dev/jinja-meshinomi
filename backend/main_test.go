package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func serve(mux *http.ServeMux, method, target string) *httptest.ResponseRecorder {
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(method, target, nil))
	return rec
}

func TestTop(t *testing.T) {
	rec := serve(newMux(""), http.MethodGet, "/api/top")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	var got TopResponse
	if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if len(got.Worries) != 8 || len(got.Popular) != 4 || len(got.SubFeatures) != 3 {
		t.Errorf("unexpected counts: worries=%d popular=%d subFeatures=%d",
			len(got.Worries), len(got.Popular), len(got.SubFeatures))
	}
}

func TestTopRejectsPost(t *testing.T) {
	if rec := serve(newMux(""), http.MethodPost, "/api/top"); rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("status = %d, want 405", rec.Code)
	}
}

func TestStatic(t *testing.T) {
	dir := t.TempDir()
	mustWrite(t, filepath.Join(dir, "index.html"), "<p>index</p>")
	mustWrite(t, filepath.Join(dir, "assets", "app.js"), "console.log(1)")
	mux := newMux(dir)

	cases := []struct {
		target, wantBody string
		wantCode         int
	}{
		{"/", "index", http.StatusOK},
		{"/assets/app.js", "console.log", http.StatusOK},
		{"/shrines/atago", "index", http.StatusOK}, // React 側のパスは index.html
		{"/api/unknown", "", http.StatusNotFound},
	}
	for _, c := range cases {
		rec := serve(mux, http.MethodGet, c.target)
		if rec.Code != c.wantCode || !strings.Contains(rec.Body.String(), c.wantBody) {
			t.Errorf("%s: code=%d body=%q", c.target, rec.Code, rec.Body.String())
		}
	}
}

// ビルド時に書き出したページがあればそれを、なければ spa.html を返す
func TestStaticPrerendered(t *testing.T) {
	dir := t.TempDir()
	mustWrite(t, filepath.Join(dir, "index.html"), "<h1>top</h1>")
	mustWrite(t, filepath.Join(dir, "spa.html"), "<p>spa</p>")
	mustWrite(t, filepath.Join(dir, "shrines", "index.html"), "<h1>list</h1>")
	mustWrite(t, filepath.Join(dir, "shrines", "atago", "index.html"), "<h1>atago</h1>")
	mux := newMux(dir)

	cases := []struct{ target, wantBody string }{
		{"/", "top"},
		{"/shrines", "list"},
		{"/shrines/", "list"},
		{"/shrines/atago", "atago"},
		{"/shrines/new-shrine", "spa"}, // まだ書き出していないページ
		{"/saved", "spa"},
	}
	for _, c := range cases {
		rec := serve(mux, http.MethodGet, c.target)
		if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), c.wantBody) {
			t.Errorf("%s: code=%d body=%q", c.target, rec.Code, rec.Body.String())
		}
	}
}

func TestHealthCommit(t *testing.T) {
	t.Setenv("VERCEL_GIT_COMMIT_SHA", "abc123")
	rec := serve(newMux(""), http.MethodGet, "/api/health")
	var got map[string]string
	if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
		t.Fatal(err)
	}
	if got["status"] != "ok" || got["commit"] != "abc123" {
		t.Errorf("health = %v", got)
	}
}

func mustWrite(t *testing.T, name, body string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(name), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(name, []byte(body), 0o644); err != nil {
		t.Fatal(err)
	}
}

func TestAPICacheControl(t *testing.T) {
	mux := newMux("")
	cases := []struct {
		target string
		status int
		want   string
	}{
		{"/api/top", http.StatusOK, apiCacheControl},
		{"/api/shrines", http.StatusOK, apiCacheControl},
		// 見つからないときなどエラーはキャッシュさせない
		{"/api/shrines/no-such-shrine", http.StatusNotFound, ""},
		// 今の状態を見るものなのでキャッシュさせない
		{"/api/health", http.StatusOK, "no-store"},
		// サイトマップは自分で決めた指定のまま
		{"/api/sitemap.xml", http.StatusOK, "public, max-age=0, s-maxage=3600"},
	}
	for _, c := range cases {
		rec := serve(mux, http.MethodGet, c.target)
		if rec.Code != c.status {
			t.Errorf("%s: status = %d, want %d", c.target, rec.Code, c.status)
		}
		if got := rec.Header().Get("Cache-Control"); got != c.want {
			t.Errorf("%s: Cache-Control = %q, want %q", c.target, got, c.want)
		}
	}
}
