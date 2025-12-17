## 1. Core Functionality: What should users be able to do with this feature?
YouTubeチャンネルの主要指標と直近推移を一覧/詳細で可視化し、競合分析と企画リサーチを効率化するツール。
データは YouTube Data API v3 で取得可能な範囲に限定。

- Free（未ログイン含む）
  - 閲覧：ダッシュボード、チャンネル詳細、動画タブ / Shortsタブ
  - 検索：キーワード検索（部分一致）
  - ソート・ページング
  - お問い合わせ
- Free（ログインが必要）
  - チャンネル追加
  - お気に入り
  - 設定（メール/パスワード変更、ログアウト）
- Pro（有料）
  - フィルター検索（国/カテゴリ/範囲/開設日など）
  - ハッシュタグAND検索（複数タグをすべて含むチャンネル）

---

## 2. User Personas: Who will use this feature?
- ペルソナ：YouTubeクリエイター

---

## 3. Use Cases: What are the primary scenarios?
- 伸びている競合チャンネルを見つける
- 詳細で30日推移を確認する
- 気になるチャンネルをお気に入りして定点観測する

---

## 4. Data & Scope: What information should be displayed? and Search Capabilities: What search features are needed?
### 新規登録（/signup）
- 入力：メール、パスワード（8文字以上、数字+大文字+小文字を各1以上）
- 登録後：6桁認証コードをメール送信 → `/signup/verify`

### 認証コード入力（/signup/verify）
- 6桁コード入力・再送
- 成功：`email_verified_at` セット → ログイン状態へ

### ログイン（/login）
- メール + パスワード
- メール未認証はログイン不可（verify誘導）
- 連続失敗対策は不要

### ダッシュボード（/）
#### 表示項目（一覧テーブル形式）
- 国
- カテゴリ（代表カテゴリ）
- チャンネルアイコン（URL遷移可能）
- チャンネル名
- 開設日
- 登録者数
- 登録者数の30日伸び数・伸び率
- 動画数
- 動画数の30日伸び数・伸び率
- 総再生回数
- 総再生回数の30日伸び数・伸び率
- 30日推定合計収益
- データ最終更新日時

#### 機能
- Free：キーワード検索（チャンネル名 部分一致）、ソート、ページング
- Pro：フィルター検索 + ハッシュタグAND検索

#### チャンネル追加
- 入力：チャンネルURL（handle形式のみ）
  - 許容：`https://www.youtube.com/@handle`
- その他の形式は不許可
- 追加直後は「収集中」表示（次回日次更新で指標が埋まる）
- 追加されたチャンネルは、「全ユーザーが閲覧できる共有データセット」として扱う

### チャンネル詳細（/channel/{id}）
- 国/カテゴリ/名称/開設日
- 登録者数/動画数/総再生回数
- 30日推定合計収益
- 概要欄、ハッシュタグ一覧
- 推移（過去30日）：登録者数/動画数/再生回数/日次推定収益
- お気に入り追加/解除（ログイン必須）

### 動画・Shorts（チャンネル詳細配タブ切り替え）
#### タブ
- 動画タブ：`duration_sec > 180` の通常動画のみ
- Shortsタブ：`duration_sec <= 180` のみ

#### 表示項目（一覧テーブル形式）
- サムネ（URL遷移可能）
- タイトル
- 動画説明
- 公開日
- 動画時間
- 再生数
- いいね数
- コメント数

#### 機能
- ソート、ページング
- 動画お気に入りは不要

### お気に入り（/favorites）
- チャンネルのお気に入り一覧（ダッシュボードと同形式の表示）
- ソート、ページング
- Proはフィルター/ハッシュタグAND検索が利用可能

### 設定（/settings）
- メール変更（6桁コードで再確認）
- パスワード変更
- ログアウト
- アカウント削除は不要

### お問い合わせ（/contact）
- 入力：メール、件名、本文
- 送信：管理者宛メール送信（DB保存なし、ログには記録）

---

## 5. Words:
### 30日指標
- 伸び数：`today_value - value_30days_ago`
- 伸び率：`(伸び数 / value_30days_ago) * 100`
- 30日前値が欠損/0の場合：NULL → UIは「収集中」

### 推定収益
- `daily_revenue = max(0, daily_views) * rpm * (is_shorts_channel ? shorts_coef : 1.0)`
- `est_revenue_30d = SUM(daily_revenue)`（過去30日）
- rpm決定：`revenue_master`（カテゴリ×国、無ければALLへフォールバック）

### Shorts判定・Shorts主体
- Shorts判定：`duration_sec <= 180`
- Shorts主体：直近N本（例：30本）のShorts比率が 70%以上 → true

---

# 6. Technical Context:
## YouTube Data API v3 連携仕様
### 認証
- 読み取りのみ：APIキー利用（OAuth不要）
- 書き込み系は使用しない

### チャンネル追加（handle URL）
1. URLバリデーション
2. `@handle` 部分を抽出し、`channels.list(forHandle=handle, part=snippet,statistics,contentDetails)`
3. `channelId` と `uploads_playlist_id` を取得してDBにUpsert

### 日次更新（全チャンネル）
- channels.list（idを50件程度にまとめて）で最新統計を一括取得  
- uploads playlist から playlistItems.list（先頭1ページ=最大50件）を取得し videoId を列挙  
- videos.list（videoIdを塊にして）で詳細を取得し videos を更新  
- 日次差分・推定収益・30日集計を更新

### クォート積算（目安）
- `channels.list`：`ceil(C件/50)` リクエスト
- `playlistItems.list`：`C件` リクエスト（各チャンネル先頭1ページのみ）
- `videos.list`：`C件` リクエスト（先頭50件なら概ね1回/チャンネル想定）
- 合計：概ね `~ (2C件 + ceil(C件/50))` リクエスト/日  

---

## 技術スタック（MVP / 工数×運用コスト最小 / GCP統一）
| 領域 | 技術 | 理由 |
|---|---|---|
| Web（UI + API + Cron API） | Next.js（App Router）/ TypeScript | 1リポジトリで完結、開発が速い |
| 実行基盤 | Cloud Run（単一サービス） | 運用点最小、スケールも自動 |
| 定期実行 | Cloud Scheduler → Cloud Run（Cron API） | Jobs/別コンテナを増やさずMVP軽量 |
| DB | Cloud SQL（PostgreSQL） | RDBで正規化・検索要件に合う |
| ORM | Prisma | スキーマ管理・型安全 |
| Secret | Secret Manager | APIキー・メールAPIキー |
| ログ | Cloud Logging | 追跡と最低限の運用 |
| メール送信 | 外部メールAPI（SendGrid等） | 実装を軽く到達性を確保 |

---

## アーキテクチャ（MVP）
- Cloud Run（Next.js）で UI/API を提供
- Cloud Scheduler が Cron API を叩いて日次更新
- 将来、処理時間が延びたら Cloud Run Jobs / 分割実行（チャンネルIDレンジ）へ移行

```mermaid
graph TD
  User((User)) -->|HTTPS| CR[Cloud Run: Next.js (UI + API)]
  CR --> SQL[(Cloud SQL: PostgreSQL)]

  Scheduler[Cloud Scheduler] -->|OIDC/認証| CronAPI[Cloud Run: /api/internal/cron/daily]
  CronAPI --> YT[YouTube Data API v3]
  CronAPI --> SQL

  CR --> SM[Secret Manager]
  CronAPI --> SM

---

## データベース論理設計（派生キャッシュあり）
- 形式：論理名 / 物理名 / 型 / 制約・備考 / 取得方法  

### チャンネル（channels）※静的メタ
| 論理名 | 物理名 | 型 | 制約・備考 | 取得方法 |
|---|---|---|---|---|
| チャンネルID | id | VARCHAR(50) | PK（YouTube channelId） | `channels.list` 結果 |
| ハンドル（正規） | handle | VARCHAR(100) | NOT NULL（`handle`のみ。@無し） | 追加URLから抽出 |
| ハンドル（正規化） | handle_norm | VARCHAR(100) | NOT NULL（lowercase）/ UNIQUE | サーバで正規化 |
| チャンネル名 | title | VARCHAR(255) | NOT NULL | `channels.list(part=snippet)` |
| サムネイルURL | thumbnail_url | VARCHAR(500) | NULL可 | `channels.list(part=snippet.thumbnails)` |
| 国コード | country_code | VARCHAR(5) | NULL可（ISO 3166-1 alpha-2） | `channels.list(part=snippet.country)`（無い場合あり） |
| 開設日 | published_at | TIMESTAMP | NULL可 | `channels.list(part=snippet.publishedAt)` |
| 概要欄 | description | TEXT | NULL可 | `channels.list(part=snippet.description)` |
| uploadsプレイリストID | uploads_playlist_id | VARCHAR(50) | NULL可 | `channels.list(part=contentDetails.relatedPlaylists.uploads)` |
| 追加者ユーザーID | added_by_user_id | UUID | NULL可 | 追加時セット |
| 作成日時 | created_at | TIMESTAMP | default now() | システム |
| 更新日時 | updated_at | TIMESTAMP | default now() | システム |

Index推奨
- `UNIQUE(handle_norm)`
- `INDEX(country_code)`
- `INDEX(published_at)`

---

### チャンネル指標（channel_metrics）※30日集計 + 特徴量（派生キャッシュ）
| 論理名 | 物理名 | 型 | 制約・備考 | 取得方法 |
|---|---|---|---|---|
| チャンネルID | channel_id | VARCHAR(50) | PK, FK(channels.id) | channels.id |
| 登録者数（最新） | subscriber_count | BIGINT | NULL可（丸め/非表示あり） | `channels.list(part=statistics)` |
| 総再生回数（最新） | view_count | BIGINT | NULL可 | 同上 |
| 動画数（最新） | video_count | INT | NULL可 | 同上 |
| 30日登録者増減 | diff_subscribers_30d | BIGINT | NULL可 | daily_statsから算出 |
| 30日登録者成長率 | rate_subscribers_30d | DOUBLE | NULL可 | daily_statsから算出 |
| 30日再生数増減 | diff_views_30d | BIGINT | NULL可 | daily_statsから算出 |
| 30日再生数成長率 | rate_views_30d | DOUBLE | NULL可 | daily_statsから算出 |
| 30日動画数増減 | diff_videos_30d | INT | NULL可 | daily_statsから算出 |
| 30日動画数成長率 | rate_videos_30d | DOUBLE | NULL可 | daily_statsから算出 |
| 30日推定収益 | est_revenue_30d | BIGINT | NULL可（円） | daily_revenue合計 |
| 代表カテゴリID | primary_category_id | INT | NULL可（FK） | 直近N本の最頻カテゴリ |
| Shorts主体 | is_shorts_channel | BOOLEAN | default false | 直近N本Shorts比率 |
| Shorts比率（直近） | shorts_ratio_recent | DOUBLE | 0〜1, NULL可 | 直近N本のis_short比率 |
| 取得日時 | fetched_at | TIMESTAMP | NOT NULL | 日次更新でセット |
| 算出日時 | calculated_at | TIMESTAMP | NOT NULL | 日次更新でセット |

Index推奨
- `INDEX(subscriber_count)`
- `INDEX(view_count)`
- `INDEX(video_count)`
- `INDEX(diff_subscribers_30d)`
- `INDEX(diff_views_30d)`
- `INDEX(est_revenue_30d)`
- `INDEX(primary_category_id)`

---

### チャンネル日次統計（channel_daily_stats）※時系列
| 論理名 | 物理名 | 型 | 制約・備考 | 取得方法 |
|---|---|---|---|---|
| ID | id | BIGSERIAL | PK | システム |
| チャンネルID | channel_id | VARCHAR(50) | FK(channels.id), UNIQUE(channel_id, date) | channels.id |
| 記録日 | date | DATE | NOT NULL | cron実行日 |
| 登録者数（累積） | subscriber_count | BIGINT | NULL可 | `channels.list` 統計 |
| 総再生回数（累積） | view_count | BIGINT | NULL可 | 同上 |
| 動画数（累積） | video_count | INT | NULL可 | 同上 |
| 日次再生数 | daily_views | BIGINT | NULL可 | 当日-前日（負なら0） |
| 日次推定収益 | daily_revenue | BIGINT | NULL可（円） | daily_views × rpm |
| 取得日時 | fetched_at | TIMESTAMP | NOT NULL | cron実行時 |

Index推奨
- `INDEX(channel_id, date DESC)`

---

### 動画（videos）※直近N件キャッシュ
| 論理名 | 物理名 | 型 | 制約・備考 | 取得方法 |
|---|---|---|---|---|
| 動画ID | id | VARCHAR(50) | PK（YouTube videoId） | `playlistItems.list` → videoId |
| チャンネルID | channel_id | VARCHAR(50) | FK(channels.id) | `videos.list(part=snippet)` |
| タイトル | title | VARCHAR(255) | NULL可 | `videos.list(part=snippet)` |
| 説明欄 | description | TEXT | NULL可 | `videos.list(part=snippet)` |
| 公開日時 | published_at | TIMESTAMP | INDEX推奨 | `videos.list(part=snippet.publishedAt)` |
| サムネイルURL | thumbnail_url | VARCHAR(500) | NULL可 | `videos.list(part=snippet.thumbnails)` |
| カテゴリID | category_id | INT | NULL可 | `videos.list(part=snippet.categoryId)` |
| 動画時間(秒) | duration_sec | INT | NULL可 | `videos.list(part=contentDetails.duration)` を秒変換 |
| Shorts判定 | is_short | BOOLEAN | default false | `duration_sec <= 180` |
| 再生数 | view_count | BIGINT | NULL可 | `videos.list(part=statistics.viewCount)` |
| いいね数 | like_count | BIGINT | NULL可 | `videos.list(part=statistics.likeCount)`（無い場合あり） |
| コメント数 | comment_count | BIGINT | NULL可 | `videos.list(part=statistics.commentCount)`（無い場合あり） |
| 取得日時 | fetched_at | TIMESTAMP | NOT NULL | cron実行時 |
| 更新日時 | updated_at | TIMESTAMP | default now() | システム |

Index推奨
- `INDEX(channel_id, published_at DESC)`
- `INDEX(channel_id, is_short, published_at DESC)`
- `INDEX(channel_id, category_id)`

---

### カテゴリマスタ（categories）
| 論理名 | 物理名 | 型 | 制約・備考 | 取得方法 |
|---|---|---|---|---|
| カテゴリID | id | INT | PK | `videoCategories.list`（初期投入） |
| カテゴリ名 | name | VARCHAR(255) | NOT NULL | `videoCategories.list(part=snippet.title)` |
| 作成日時 | created_at | TIMESTAMP | default now() | システム |

- 「カテゴリ名」は初期投入で十分（頻繁更新不要）

---

### ハッシュタグマスタ（hashtags）
| 論理名 | 物理名 | 型 | 制約・備考 | 取得方法 |
|---|---|---|---|---|
| ハッシュタグID | id | BIGSERIAL | PK | システム |
| タグ文字列 | tag | VARCHAR(100) | UNIQUE, NOT NULL（`#`なし、lowercase推奨） | descriptionから抽出→正規化 |
| 作成日時 | created_at | TIMESTAMP | default now() | システム |

---

### チャンネル×ハッシュタグ（channel_hashtags）
| 論理名 | 物理名 | 型 | 制約・備考 | 取得方法 |
|---|---|---|---|---|
| チャンネルID | channel_id | VARCHAR(50) | FK(channels.id) | channels.id |
| ハッシュタグID | hashtag_id | BIGINT | FK(hashtags.id) | hashtags.id |
| 付与元 | source | VARCHAR(30) | `description` 固定 | cron |
| 作成日時 | created_at | TIMESTAMP | default now() | システム |
| 一意制約 | (channel_id, hashtag_id) | UNIQUE | 重複防止 | DB制約 |

Index推奨
- `INDEX(hashtag_id, channel_id)`
- `INDEX(channel_id, hashtag_id)`

---

### 収益推定マスタ（revenue_master）
| 論理名 | 物理名 | 型 | 制約・備考 | 取得方法 |
|---|---|---|---|---|
| ID | id | SERIAL | PK | システム |
| カテゴリID | category_id | INT | 0=ALL（全カテゴリ） | 管理者入力 |
| 国コード | country_code | VARCHAR(5) | `JP`,`US`,`ALL` 等 | 管理者入力 |
| 推定RPM | rpm | DOUBLE | 円/再生 | 管理者入力 |
| Shorts補正係数 | shorts_coef | DOUBLE | 0〜1 | 管理者入力 |
| 一意制約 | (category_id, country_code) | UNIQUE | | DB制約 |

---

### ユーザー（users）
| 論理名 | 物理名 | 型 | 制約・備考 | 取得方法 |
|---|---|---|---|---|
| ユーザーID | id | UUID | PK | システム |
| メール | email | VARCHAR(255) | UNIQUE, NOT NULL | ユーザー入力 |
| パスワードハッシュ | password_hash | VARCHAR | NOT NULL | 入力→ハッシュ |
| メール確認日時 | email_verified_at | TIMESTAMP | NULL可 | verify成功でセット |
| プラン | plan_type | VARCHAR(10) | `free`,`pro` | 初期free |
| 認証コードハッシュ | email_verification_code_hash | VARCHAR | NULL可 | 6桁→ハッシュ |
| 認証コード期限 | email_verification_expires_at | TIMESTAMP | NULL可 | 例：10分 |
| 変更予定メール | pending_email | VARCHAR(255) | NULL可 | メール変更フロー |
| 作成日時 | created_at | TIMESTAMP | default now() | システム |
| 更新日時 | updated_at | TIMESTAMP | default now() | システム |

---

### お気に入り（favorites）
| 論理名 | 物理名 | 型 | 制約・備考 | 取得方法 |
|---|---|---|---|---|
| ID | id | BIGSERIAL | PK | システム |
| ユーザーID | user_id | UUID | FK(users.id) | ログインユーザー |
| チャンネルID | channel_id | VARCHAR(50) | FK(channels.id) | 操作対象 |
| 作成日時 | created_at | TIMESTAMP | default now() | システム |
| 一意制約 | (user_id, channel_id) | UNIQUE | 重複防止 | DB制約 |

---

## REST API一覧

### 公開API（ログイン不要）
#### GET /api/channels（一覧）
- Freeで許可：`q, sort, order, page, per_page`
- Proで追加許可：`country, category, published_from, published_to, min_sub, max_sub, min_videos, max_videos, tags`

レスポンス（概要）
{
  "data": [
    {
      "channel": {
        "id": "UCxxxx",
        "handle": "examplehandle",
        "title": "Example Channel",
        "country_code": "JP",
        "published_at": "2020-01-01T00:00:00Z"
      },
      "metrics": {
        "subscriber_count": 12345,
        "view_count": 999999,
        "video_count": 123,
        "diff_subscribers_30d": 120,
        "rate_subscribers_30d": 0.98,
        "diff_views_30d": 50000,
        "rate_views_30d": 5.2,
        "est_revenue_30d": 15000,
        "primary_category_id": 10,
        "is_shorts_channel": false,
        "shorts_ratio_recent": 0.2
      },
      "updated_at": "2025-12-17T00:00:00Z"
    }
  ],
  "meta": { "page": 1, "per_page": 50, "total": 1234 }
}

#### GET /api/channels/{id}（詳細）
- channels + channel_metrics + hashtags を返す（概要欄も含む）

#### GET /api/channels/{id}/stats（推移）
- query：metrics=subscriber|view|video|revenue（複数指定可）
- period：30日固定

レスポンス（概要）
{
  "channel_id": "UCxxxx",
  "period": "30d",
  "history": {
    "view": [{ "date": "2025-12-01", "value": 1000 }],
    "subscriber": [{ "date": "2025-12-01", "value": 10 }],
    "video": [{ "date": "2025-12-01", "value": 1 }],
    "revenue": [{ "date": "2025-12-01", "value": 100 }]
  }
}

#### GET /api/channels/{id}/videos（動画/Shorts統合）
- query：type=video|short, sort, order, page, per_page
- type=video → is_short=false
- type=short → is_short=true

レスポンス（概要）
{
  "channel_id": "UCxxxx",
  "type": "short",
  "data": [
    {
      "id": "dQw4w9WgXcQ",
      "title": "Example",
      "published_at": "2025-12-01T00:00:00Z",
      "duration_sec": 58,
      "is_short": true,
      "view_count": 100000,
      "like_count": 5000,
      "comment_count": 200,
      "thumbnail_url": "https://..."
    }
  ],
  "meta": { "page": 1, "per_page": 20, "total": 200 }
}

#### POST /api/contact（お問い合わせ）
- body：email, subject, body
- 動作：メール送信（DB保存なし、ログに記録）

---

### Pro課金判定（必ずサーバで強制）
- GET /api/channels に以下が1つでも含まれる場合 Pro必須：
　- country, category, published_from, published_to, min_sub, max_sub, min_videos, max_videos, tags
- Free/未ログイン：403 PRO_REQUIRED

共通エラー（推奨）
{
  "error": {
    "code": "PRO_REQUIRED",
    "message": "This feature is available for Pro plan.",
    "details": { "required": "pro" }
  }
}

---

### 認証・ユーザー（ログイン必要）
| 機能 | Method | URL | Body / Query | 備考 |
|---|---|---|---|---|
| 新規登録 | POST | /api/auth/signup | body: `{ email, password }` | users作成＋6桁コード送信（未認証状態） |
| 認証コード確認 | POST | /api/auth/verify | body: `{ email, code }` | code hash検証→`email_verified_at`更新→ログイン状態へ |
| ログイン | POST | /api/auth/login | body: `{ email, password }` | `email_verified_at`があるユーザーのみ許可 |
| ログアウト | POST | /api/auth/logout | - | セッション/JWT失効（実装方式に依存） |
| チャンネル追加 | POST | /api/channels/add | body: `{ channel_url }` | `https://www.youtube.com/@handle` のみ許容（ログイン済みのみ） |
| お気に入り追加 | POST | /api/favorites | body: `{ channel_id }` | `favorites`へINSERT（重複は409推奨） |
| お気に入り削除 | DELETE | /api/favorites/{id} | - | `favorites`からDELETE（user_id所有チェック必須） |
| お気に入り一覧 | GET | /api/favorites | query: `page, per_page, sort, order` | 一覧は `channels + channel_metrics` とJOINして返す |

#### 共通レスポンス（推奨）
- 成功時：`{ data: ... }`
- 失敗時：`{ error: { code, message, details? } }`

---

### 内部Cron（運用）
| 機能 | Method | URL | 備考 |
|---|---|---|---|
| 日次更新 | POST | /api/internal/cron/daily | Cloud Scheduler（OIDC）からのみ実行可。外部からの直叩きは不可 |

- 将来、処理時間が延びた場合は `?shard=0&total=10` のように分割実行できる設計に拡張する。

---

## 日次更新（Cron）

### チャンネル追加（/api/channels/add）
1. `channel_url` を 厳格にバリデーション  
   - 許可：`https://www.youtube.com/@handle`  
   - 不許可：`/channel/` `/c/` `/user/`、`youtube.com` ドメイン違い、パス付き（`/videos`等）
2. handle抽出  
   - `@` を除去し、`handle_norm = lower(handle)` を生成
3. YouTube APIで解決  
   - `channels.list(forHandle=handle, part=snippet,statistics,contentDetails)`  
   - `channelId` と `uploads_playlist_id` を取得
4. DBへUpsert  
   - `channels`（静的メタ）更新
   - `channel_metrics`（最新/集計/特徴量キャッシュ）は初期値で作成（NULL/0）
5. 画面は「収集中」を表示（次回Cronで指標が埋まる）

---

### 日次Cron（/api/internal/cron/daily）
#### 目的
- チャンネル最新統計・日次統計・30日集計・動画キャッシュ・タグ抽出を更新する

#### 手順
1. DBから `channels` 全件を取得（id, uploads_playlist_id, country_code等）
2. チャンネル最新統計の更新（Bulk）  
   - `channels.list` を channelId をまとめて（例：50件単位）実行  
   - 取得：`snippet,statistics,contentDetails`  
   - `channels`（title/description/thumbnail/country/published_at/uploads_playlist_id）更新  
   - `channel_metrics`（subscriber_count/view_count/video_count/fetched_at）更新
3. 日次統計の保存（Upsert）  
   - `channel_daily_stats` を当日分Upsert  
   - `daily_views = today_view_count - yesterday_view_count`（負の場合0）  
   - 前日レコードが無い場合は `daily_views = NULL or 0`（UIは収集中）
4. 推定収益の計算  
   - rpm決定：`revenue_master`（category×country → 無ければALL）  
   - `daily_revenue = daily_views * rpm * (is_shorts_channel ? shorts_coef : 1.0)`
5. 30日集計（channel_metrics更新）  
   - `diff = today - 30daysAgo`  
   - `rate = diff / 30daysAgo * 100`（30日前が0/欠損はNULL）  
   - `est_revenue_30d = SUM(daily_revenue) over last 30 days`  
   - `calculated_at` 更新
6. 動画キャッシュ更新（各チャンネル、先頭1ページのみ）  
   - `playlistItems.list(playlistId=uploads_playlist_id, maxResults=50)` → videoIds  
   - `videos.list(id=videoIds, part=snippet,contentDetails,statistics)` → videos Upsert  
   - `duration_sec` をISO8601から秒に変換  
   - `is_short = duration_sec <= 180`（MVP近似）
7. 代表カテゴリ更新（channel_metrics.primary_category_id）  
   - 直近N本（例：30本）の `videos.category_id` の最頻値
8. Shorts主体更新（channel_metrics.is_shorts_channel / shorts_ratio_recent）  
   - 直近N本の `is_short` 比率
9. ハッシュタグ抽出（正規化）  
   - `channels.description` からタグ抽出  
   - `hashtags` にUpsert（#除去、英数lower）  
   - `channel_hashtags` をUpsert

---

# 7. Constraints:
## 非機能要件
- 性能：一覧/詳細/動画 p95 < 2秒目標（Index前提）
- 運用：Cron成功/失敗はCloud Loggingで追跡、失敗通知は最小（メール1本でも可）
- セキュリティ：
  - パスワード/認証コードの平文保存禁止
  - Cron APIはCloud Scheduler（OIDC）からのみ許可
  - お問い合わせは簡易レート制限（IPベース等）を検討

## 受入一覧
- [ ] 公開で一覧/詳細/動画/Shortsが閲覧できる
- [ ] Freeはフィルター/タグANDがUIロック＋API403になる
- [ ] サインアップ→6桁認証→ログインできる
- [ ] ログイン後、handle URLのみでチャンネル追加できる
- [ ] お気に入り追加/解除・一覧が使える
- [ ] 日次Cronで指標/推移/動画キャッシュが更新され、同日再実行でも重複しない（Upsert）
