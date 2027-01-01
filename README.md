# jinja-meshinomi
悩んだ日に行きたい神社と、参拝後のごはん・地酒が探せるサイト

## 構成

| ディレクトリ | 内容 |
| --- | --- |
| `frontend/` | React + TypeScript（Vite） |
| `backend/` | Go の API サーバー（標準ライブラリ＋MySQL ドライバ）。データは管理画面（[jinja-meshinomi-admin](https://github.com/takaharu-dev/jinja-meshinomi-admin)）と共有する DB から読む |

## 起動

```sh
make up     # Docker で起動 → http://localhost:8080（要 Docker Desktop）
make down   # Docker を停止

make dev    # 開発用：Go と Vite を同時に起動 → http://localhost:5173（Ctrl+C で停止）
```

- `make up` はフロントをビルドして、Go サーバーが画面と API をまとめて配信します。コードを変えたら `make up` をもう一度。
- `make dev` は保存するとすぐ画面に反映されます。初回は自動で `npm install` します（要 Go / Node.js）。

その他のコマンドは `make` で一覧が出ます。

## API

| メソッド | パス | 内容 |
| --- | --- | --- |
| GET | `/api/health` | 死活確認。`db` は DB の状態（`off`：設定なし / `ok` / `error`） |
| GET | `/api/top` | TOPページ用データ（悩み・人気の神社・特集・都道府県ごとのエリア・参拝記録） |
| GET | `/api/shrines` | 神社一覧。`worry` / `area` / `pref`（都道府県。`city` も付ければ市区町村）/ `k`（複数可）/ `q` / `station` / `sort=new\|popular\|near` / `id`（複数可）で絞り込み・並び替え。`limit` で返す件数を減らせる（`total` は全部の件数のまま）。各チップを押したときの件数も返す。都道府県で絞ると、その都道府県の地酒 `sakes` も返す（登録があるときだけ） |
| GET | `/api/sakes` | 都道府県ごとの地酒（登録のある都道府県だけ）と、その都道府県の神社の件数 |
| GET | `/api/areas` | 都道府県ごとのエリア（市区町村）と、都道府県・エリアごとの神社の件数 |
| GET | `/api/stations` | 最寄り駅（エリアごと。都道府県の名前 `pref` つき）と、駅ごとの神社の件数 |
| GET | `/api/deities` | 祭神の一覧（祀っている公開中の神社の多い順、件数つき）。slug のない祭神は出さない |
| GET | `/api/deities/{slug}` | 祭神ページ（紹介・別名・神話・ご利益・神様の画像・祀っている神社の写真・神社の一覧・一緒に祀られていることが多い祭神）。なければ 404 |
| GET | `/api/timeline/shrines` | 神社年表に出す神社（創建が入っている神社を古い順）。`year` は並べるための西暦で、神代・有史以前の神社にはない |
| GET | `/api/features` | 特集の一覧 |
| GET | `/api/features/{id}` | 特集の記事（導入文・対象の神社・ほかの特集）。手で選ぶ特集は、神社ごとの見出し・本文・きつさ `sections` と締めの文章 `closing` も返す。自由に書く特集は、本文を部品の並び `article` で返す。存在しなければ 404 |
| GET | `/api/logs` | 参拝記録の一覧（新しい順） |
| GET | `/api/logs/{id}` | 参拝記録の記事（本文・写真・参拝した神社・寄ったお店・ほかの記録）。存在しなければ 404 |
| GET | `/api/shrines/{id}` | 神社の詳細（情報・くくり・祭神・参拝後のお店・地酒・産地の地酒 `localSakes`（ゆかりのあるものが先）・アクセス・緯度経度 `location`（管理画面で入れた神社だけ）・関連する神社）。存在しなければ 404 |
| GET | `/api/sitemap.xml` | sitemap.xml（神社・祭神・特集・参拝記録のデータから自動生成。各データの `Unlisted: true` で除外。URL のドメインは環境変数 `SITE_URL`、未指定なら `https://jinja-meshinomi.com`）。公開サイトの `/sitemap.xml` はここへリライト |

## 画面

| パス | 内容 |
| --- | --- |
| `/` | TOP |
| `/shrines` | 一覧。最初は20件で、「もっと見る」で増やした件数は `n` に持つ（絞り込み条件は URL のクエリで持つ。例：`/shrines?worry=career&area=minato`） |
| `/shrines/:id` | 詳細（例：`/shrines/atago`） |
| `/areas` | エリアから探す（地方 > 都道府県 > 市区町村のアコーディオン） |
| `/stations` | 駅から探す（都道府県ごとのアコーディオン。駅のある地方が2つ以上になったら、地方 > 都道府県） |
| `/sakes` | 地酒から探す（神社とゆかりのある地酒と、地方ごとのアコーディオンに入れた地酒の一覧。そこから都道府県の一覧・ゆかりの神社へ行ける） |
| `/deities` | 神様から探す（よく祀られている神様と、五十音順の祭神の一覧。行 > 文字のアコーディオン。並べ方は `frontend/src/kana.ts`） |
| `/deities/:slug` | その神様を祀る神社（例：`/deities/sugawaranomichizanekou`） |
| `/timeline/deities` | 神様年表（時代ごとのアコーディオン。神話の流れと、神様として祀られた人。内容は `frontend/src/timeline/deityTimeline.ts`） |
| `/timeline/shrines` | 神社年表（時代ごとのアコーディオン。神社の創建と、神社の歴史。創建は管理画面の「創建」、歴史の出来事は `frontend/src/timeline/shrineHistory.ts`） |
| `/shindan` | 神社診断。3つの質問（悩み → 地方 → 都道府県）に答えると神社を3社出す。答えはクエリで持つ（例：`/shindan?worry=career&region=kanto&pref=tokyo`）。質問と選び方は `frontend/src/shindan.ts`。Instagram から来た人専用で、サイト内からはリンクしない。検索結果にも出さない（noindex, nofollow・sitemap に載せない）。GA4 には、結果が出たとき `shindan_complete`（悩み）、結果から神社を開いたとき `shindan_open_shrine`（神社の ID）を送る（`frontend/src/analytics.ts`） |
| `/lp/plan` | 参拝プラン作成（3,000円）の LP。Instagram と神社診断の結果から来る。申し込みは Square の決済リンクへ。検索結果には出さない（noindex）。受付の開始・終了、決済リンクは `frontend/src/plan.ts`。GA4 には、申し込みボタンを押したとき `plan_apply_click`（`top` / `price`）、診断の結果から開いたとき `shindan_open_plan`（悩み）を送る |
| `/features` | 特集の一覧 |
| `/features/:id` | 特集の記事（例：`/features/career`）。管理画面で「手で選ぶ」にした特集は、神社ごとの文章を並べた記事、「自由に書く」にした特集は、写真・神社カードなどを途中に差し込んだ記事（目次つき）になる |
| `/logs` | 参拝記録の一覧 |
| `/logs/:id` | 参拝記録の記事（例：`/logs/2026-10-24-hie`） |
| `/about` | このサイトについて |
| `/contact` | お問い合わせ（Instagram の DM へ案内） |
| `/privacy` | プライバシーポリシー |
| `/saved` | 保存リスト（ブラウザに保存した神社） |

## テスト

```sh
make test
```

DB を読む部分のテストは、MySQL 互換の DB を指定したときだけ動きます。`backend/testdata/schema.sql` に管理画面と同じ形のテーブルを作って確かめます（管理画面でテーブルを変えたら、ここも合わせます）。

```sh
cd backend && TEST_DB_DSN='root@tcp(127.0.0.1:3306)/' go test ./...
```

## DB

データは管理画面（[takaharu-dev/jinja-meshinomi-admin](https://github.com/takaharu-dev/jinja-meshinomi-admin)）が TiDB Cloud（MySQL 互換）に書き込み、この API は同じ DB を**読むだけ**です。テーブルの定義は管理画面のリポジトリが持っています。

接続情報は環境変数で渡します。`DB_HOST` が空なら DB は使わず、`backend/data.go` などに書いた値を返します（ローカル開発・テストはこのまま動きます）。

- DB を使うときは、公開中（`is_published`）のデータをまとめて読み、1分ごとに読み直します（`backend/catalog.go`）。管理画面で直した内容は、長くても1分で API に出ます
- API の正常な返事は Vercel の CDN に60秒キャッシュさせます（`Cache-Control: public, max-age=0, s-maxage=60, stale-while-revalidate=86400`）。60秒を過ぎても1日までは古い返事をすぐ返し、裏で取り直します。管理画面の変更は、1〜2分たってから最初に開いたときはまだ古いことがあり、もう一度開くと出ます。エラーと `/api/health` はキャッシュさせません
- backend の関数は東京（`hnd1`）で動かします（`backend/vercel.json`）。初期設定のアメリカだと、DB の読み直しに数秒かかります
- フロントの `/assets/` 配下（ファイル名にハッシュが入る JS・CSS）は、ブラウザに1年キャッシュさせます（`frontend/vercel.json`）
- DB に一度もつながらないうちは、仮のデータを出さないよう `/api/*` は 503 を返します。一度読めたあとに DB が落ちたときは、最後に読めたデータを返し続けます
- 神社の悩みは、管理画面で「メイン」にした1つを使います（悩みが複数あっても絞り込みはメインだけ）
- 祭神（`deities`）は管理画面で並べた順（先頭が主祭神）で、「神社の情報」の表に「ご祭神」として出します。くくり（`shrine_groups`。東京十社・神宮・大社など）は詳細ページのタイトルの上にタグで出します。どちらも、テーブルがまだない DB（管理画面のマイグレーション前）では出さずに動きます。祭神の `slug` があれば「ご祭神」から祭神ページ（`/deities/{slug}`）へリンクします。`deities.slug` の列がまだない DB では、祭神ページなしで動きます
- 祭神ページの紹介（`summary`・`aliases`・`description`・`myth`）・ご利益（`deity_worry`）・画像（`photos` の `deity`）は管理画面で入れたものを出し、空の項目は出しません。列やテーブルがまだない DB では出さずに動きます
- 写真の出典（`photos.credit`・`license`・`source_url`）があれば、写真の下に出します（Wikimedia Commons などのフリー素材は出典の表示が条件）。生成AIの画像は「イメージ画像（生成AIで作成）」と出します
- 写真は `photos.path` に `IMAGE_BASE_URL` を付けた URL で返します（神社・参拝記録の `images`、一覧・TOP の `image`）。写真がまだなければ、これまでどおり仮の枠を出します

| 環境変数 | 内容 |
| --- | --- |
| `DB_HOST` | DB のホスト。空なら DB を使わない |
| `DB_PORT` | ポート（既定 `4000`。TiDB Cloud の値） |
| `DB_USER` / `DB_PASSWORD` | 読み取り専用のユーザー（`SELECT` だけ許可） |
| `DB_NAME` | データベース名（既定 `jinja_meshinomi`） |
| `DB_TLS` | `false` で TLS を使わない（ローカルの MySQL 用）。TiDB Cloud は TLS 必須なので指定しない |
| `IMAGE_BASE_URL` | 写真を配信するドメイン（既定 `https://img.jinja-meshinomi.com`。Cloudflare R2） |

管理画面の Sail の MySQL につなぐ例：

```sh
cd backend && DB_HOST=127.0.0.1 DB_PORT=3306 DB_USER=sail DB_PASSWORD=password DB_TLS=false go run .
curl localhost:8080/api/health   # {"db":"ok", ...}
```

## ページの書き出し（プリレンダリング）

`npm run build` の最後に `frontend/scripts/prerender.mjs` が動き、API の `sitemap.xml` にある URL（＋ /contact・/privacy・/shindan）を HTML に書き出します（`dist/shrines/atago/index.html` など）。初期 HTML に本文が入るので、JavaScript を実行しない検索エンジンでも内容が読めます。ブラウザではその HTML を引き継いで（hydrate）今までどおり動きます。

- データは本番の API（`PRERENDER_API_URL` で変更可）から取得します。backend のデプロイは待たず、その時点で本番に出ている backend のデータで書き出します
- 書き出していないページ（保存リスト・クエリ付きの一覧・ビルド後に増えたページ）は `dist/spa.html` を返し、ブラウザで描画します
- データ（`backend/`）を変えて main に push すると、backend の本番デプロイが終わったあとに GitHub Actions（`.github/workflows/rebuild-frontend.yml`）が frontend の Deploy Hook を呼び、新しいデータで書き出し直します
- 管理画面（DB）で変えたデータは、毎日 4:17（日本時間）に GitHub Actions（`.github/workflows/rebuild-frontend-daily.yml`）が書き出し直します。すぐ反映したいときは、GitHub の Actions タブで「frontend を定期的に作り直す」を開き、Run workflow を押します

### Deploy Hook の設定（最初に1回）

1. Vercel の jinja-meshinomi（frontend）プロジェクトで Settings → Git → Deploy Hooks を開き、名前（例：`rebuild-after-backend`）とブランチ `main` で作成して URL をコピー
2. GitHub のリポジトリで Settings → Secrets and variables → Actions → New repository secret を開き、名前 `FRONTEND_DEPLOY_HOOK_URL`、値にコピーした URL を登録
- `SKIP_PRERENDER=1` で書き出しを省けます（Docker ではこれを指定）
