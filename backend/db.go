package main

import (
	"context"
	"database/sql"
	"fmt"
	"os"
	"strings"
	"time"

	"github.com/go-sql-driver/mysql"
)

// 本番のデータは管理画面（takaharu-dev/jinja-meshinomi-admin）が TiDB Cloud に書き込む。
// Go API は同じ DB を読むだけ（書き込みの経路は管理画面の1つにする）。
//
// 接続情報は環境変数から読む。DB_HOST が空なら DB は使わず、data.go などの値を返す
// （ローカル開発・テスト・DB の設定前の本番がこれまでどおり動くように）。

// dbConfig は DB の接続情報
type dbConfig struct {
	Host     string
	Port     string
	User     string
	Password string
	Name     string
	TLS      bool // TiDB Cloud は TLS 必須。ローカルの MySQL（Sail）なら DB_TLS=false
}

// dbConfigFromEnv は環境変数から接続情報を読む。DB_HOST が空なら ok=false
func dbConfigFromEnv() (cfg dbConfig, ok bool) {
	cfg = dbConfig{
		Host:     os.Getenv("DB_HOST"),
		Port:     envOr("DB_PORT", "4000"),
		User:     os.Getenv("DB_USER"),
		Password: os.Getenv("DB_PASSWORD"),
		Name:     envOr("DB_NAME", "jinja_meshinomi"),
		TLS:      !strings.EqualFold(os.Getenv("DB_TLS"), "false"),
	}
	return cfg, cfg.Host != ""
}

func envOr(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

// dsn は go-sql-driver/mysql の接続文字列を作る
func (c dbConfig) dsn() string {
	mc := mysql.NewConfig()
	mc.Net = "tcp"
	mc.Addr = c.Host + ":" + c.Port
	mc.User = c.User
	mc.Passwd = c.Password
	mc.DBName = c.Name
	mc.ParseTime = true
	mc.Loc = time.UTC
	mc.Timeout = 5 * time.Second
	mc.ReadTimeout = 10 * time.Second
	mc.Params = map[string]string{"charset": "utf8mb4"}
	if c.TLS {
		// システムの CA 証明書で検証する（TiDB Cloud の証明書は公的な CA が発行）
		mc.TLSConfig = "true"
	}
	return mc.FormatDSN()
}

// openDB は DB に接続する。設定がなければ nil を返す。
// サーバーレス（Vercel）では同時に動くインスタンスが増えるので、1インスタンスあたりの接続は少なくする。
func openDB(cfg dbConfig) (*sql.DB, error) {
	db, err := sql.Open("mysql", cfg.dsn())
	if err != nil {
		return nil, fmt.Errorf("open db: %w", err)
	}
	db.SetMaxOpenConns(3)
	db.SetMaxIdleConns(3)
	db.SetConnMaxLifetime(5 * time.Minute)
	db.SetConnMaxIdleTime(time.Minute)
	return db, nil
}

// dbStatus は /api/health に出す DB の状態（off：設定なし / ok：つながる / error：つながらない）
func dbStatus(ctx context.Context, db *sql.DB) string {
	if db == nil {
		return "off"
	}
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	if err := db.PingContext(ctx); err != nil {
		return "error"
	}
	return "ok"
}
