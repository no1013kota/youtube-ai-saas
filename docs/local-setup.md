# ローカル環境セットアップ手順

## 前提条件

- Node.js v20.14.0 以上
- PostgreSQL 14 以上
- npm v10 以上

## 1. リポジトリのクローン

```bash
git clone https://github.com/no1013kota/youtube-ai-saas.git
cd youtube-ai-saas
```

## 2. 依存関係のインストール

```bash
npm install
```

## 3. 環境変数の設定

`.env.local` ファイルを作成:

```bash
cp .env.example .env.local
```

`.env.local` を編集して、以下の値を設定:

```env
# Database Configuration (local PostgreSQL)
DATABASE_URL="postgresql://postgres:password@localhost:5432/youtube_analytics_dev"

# NextAuth Configuration
NEXTAUTH_SECRET="ランダムな文字列を生成" # openssl rand -base64 32
NEXTAUTH_URL="http://localhost:3000"
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# YouTube Data API Key
YOUTUBE_API_KEY="あなたのYouTube API Key"

# SendGrid Email Service
SENDGRID_API_KEY="あなたのSendGrid API Key"
SENDGRID_FROM_EMAIL="your_email@example.com"

# Environment
NODE_ENV="development"
```

## 4. データベースのセットアップ

### PostgreSQLの起動確認

```bash
# PostgreSQLが起動しているか確認
pg_isready -h localhost -p 5432
```

### データベースの作成

```bash
# PostgreSQLに接続
psql -U postgres

# データベース作成
CREATE DATABASE youtube_analytics_dev;

# 接続確認
\c youtube_analytics_dev

# 終了
\q
```

## 5. Prismaのセットアップ

```bash
# Prisma Clientの生成
npm run db:generate

# マイグレーションの実行
npm run db:migrate
```

## 6. 開発サーバーの起動

```bash
npm run dev
```

ブラウザで http://localhost:3000 にアクセス

## トラブルシューティング

### CSSが反映されない場合

```bash
# Next.jsのキャッシュをクリア
rm -rf .next

# 開発サーバーを再起動
npm run dev
```

ブラウザのキャッシュもクリア: `Cmd+Shift+R` (Mac) または `Ctrl+Shift+R` (Windows/Linux)

### Prismaエラーが発生する場合

```bash
# Prisma Clientを再生成
npm run db:generate

# マイグレーションをリセット（注意: データが削除されます）
npx prisma migrate reset
```

### ポート3000が使用中の場合

```bash
# 使用中のプロセスを確認
lsof -i :3000

# プロセスを終了
kill -9 <PID>
```

または、別のポートで起動:

```bash
PORT=3001 npm run dev
```

### Node.jsのバージョンが古い場合

```bash
# nvmを使用している場合
nvm install 20.14.0
nvm use 20.14.0
```

## 利用可能なコマンド

```bash
# 開発サーバー起動
npm run dev

# プロダクションビルド
npm run build

# プロダクションサーバー起動
npm run start

# Lintチェック
npm run lint

# コードフォーマット
npm run format

# テスト実行
npm test

# Prisma Client生成
npm run db:generate

# マイグレーション実行
npm run db:migrate
```

## 初回セットアップ後の起動手順（2回目以降）

```bash
# 1. 最新コードを取得
git pull origin main

# 2. 依存関係を更新（package.jsonが変更された場合）
npm install

# 3. マイグレーションを実行（スキーマが変更された場合）
npm run db:migrate

# 4. 開発サーバー起動
npm run dev
```

## API Keyの取得方法

### YouTube Data API Key

1. [Google Cloud Console](https://console.cloud.google.com/) にアクセス
2. 新しいプロジェクトを作成
3. 「APIとサービス」→「ライブラリ」から「YouTube Data API v3」を有効化
4. 「認証情報」からAPIキーを作成

### SendGrid API Key

1. [SendGrid](https://app.sendgrid.com/) にサインアップ
2. 「Settings」→「API Keys」から新しいキーを作成
3. 権限は「Full Access」または「Mail Send」を選択
