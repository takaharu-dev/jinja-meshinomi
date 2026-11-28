package main

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
)

func TestDBConfigFromEnvOff(t *testing.T) {
	t.Setenv("DB_HOST", "")
	if _, ok := dbConfigFromEnv(); ok {
		t.Fatal("DB_HOST が空なら DB は使わない")
	}
}

func TestDBConfigFromEnv(t *testing.T) {
	t.Setenv("DB_HOST", "gateway01.ap-northeast-1.prod.aws.tidbcloud.com")
	t.Setenv("DB_PORT", "")
	t.Setenv("DB_USER", "xxxx.reader")
	t.Setenv("DB_PASSWORD", "p@ss:word/")
	t.Setenv("DB_NAME", "")
	t.Setenv("DB_TLS", "")

	cfg, ok := dbConfigFromEnv()
	if !ok {
		t.Fatal("DB_HOST があれば DB を使う")
	}
	if cfg.Port != "4000" || cfg.Name != "jinja_meshinomi" || !cfg.TLS {
		t.Errorf("既定値が違う: %+v", cfg)
	}
	dsn := cfg.dsn()
	for _, want := range []string{
		"xxxx.reader:p@ss:word/@tcp(gateway01.ap-northeast-1.prod.aws.tidbcloud.com:4000)/jinja_meshinomi",
		"tls=true", "parseTime=true", "charset=utf8mb4",
	} {
		if !strings.Contains(dsn, want) {
			t.Errorf("dsn %q に %q が含まれない", dsn, want)
		}
	}
}

func TestDBConfigLocalWithoutTLS(t *testing.T) {
	t.Setenv("DB_HOST", "127.0.0.1")
	t.Setenv("DB_PORT", "3306")
	t.Setenv("DB_TLS", "false")
	cfg, _ := dbConfigFromEnv()
	if cfg.TLS || strings.Contains(cfg.dsn(), "tls=") {
		t.Errorf("DB_TLS=false なら TLS を使わない: %s", cfg.dsn())
	}
}

func TestHealthReportsDBOff(t *testing.T) {
	rec := serve(newMux(""), http.MethodGet, "/api/health")
	var got map[string]string
	if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if got["status"] != "ok" || got["db"] != "off" {
		t.Errorf("health = %v", got)
	}
}
