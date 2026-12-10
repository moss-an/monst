# monst

モンスターストライク（モンスト）関連の各種ツールを管理するリポジトリです。

Cloudflare Workers 上で公開されている、マルチページ構成のWebアプリケーションです。

## 免責事項

本プロジェクトは非公式・非営利のファン活動として制作されたものであり、株式会社MIXIおよび『モンスターストライク』公式とは一切関係ありません。

掲載されている情報の正確性・完全性については保証いたしかねますので、あらかじめご了承ください。

## プロジェクト構成

主な構成は以下のようになっています。各種ツールの説明はそれぞれの `README.md` をご覧ください。

```text
monst/
├── index.html                      # トップページのエントリーポイント
├── rank-calc/                      # ランク上げ計算ツール
├── score-calc/                     # スコア計算ツール
├── status-calc/                    # ステータス計算ツール
├── shot-skill-search/              # ショットスキル検索ツール
├── assist-skill-search/            # アシストスキル検索ツール
├── worker/                         # Cloudflare Workers エントリ・API
├── public/
│   └── fonts/                      # 配信用Webフォント
├── src/
│   ├── common.ts                   # 全ページ共通の初期化エントリ
│   ├── components/                 # 汎用UIコンポーネント
│   ├── tools.ts                    # ツール一覧の定義
│   ├── site-config.ts              # サイト共通の基本情報定義
│   ├── head-config.ts              # 各ページのheadタグ定義
│   └── input.css                   # スタイル
├── Dockerfile                      # 開発環境用Dockerイメージ定義
├── docker-compose.yml              # 開発サーバー・単発タスク統合Docker Compose
├── vite.config.mts                 # Viteの設定ファイル（マルチページ対応）
└── package.json                    # 依存関係とスクリプト定義
```

## Docker 環境での開発・確認方法

Docker 環境で、コンテナを使った確認やビルドを行うことができます。

1. 開発サーバーを起動します。

   ```bash
   docker compose --profile dev up --build
   ```

2. ターミナルで表示されたローカルURL（例: `http://localhost:5173`）にアクセスします。

3. ビルドエラーが起こらないかの確認は、以下のコマンドで可能です。
   ```bash
   docker compose -p monst-build --profile build up --build --abort-on-container-exit && docker compose -p monst-build --profile build rm -f
   ```

### VS Code（Dev Containers）を使った開発

コンテナ内で直接エディタの補完や型チェックを完全に効かせて開発したい場合は、`.devcontainer/devcontainer.json` による Dev Containers を利用できます。

1. VS Code に拡張機能「Dev Containers」をインストールします。
2. プロジェクトを VS Code で開きます。
3. 画面左下のアイコン（またはコマンドパレット）から `Dev Containers: Reopen in Container` を実行します。
4. 自動的にコンテナがビルドされ、接続と同時に依存関係のインストールや開発サーバーの起動が行われます。

## フォントのサブセット化

Webフォントの軽量化のため、サイト内で使用している文字だけを抽出したサブセットフォントを `public/fonts/` に配置しています。

見出し文言やツール一覧（`src/tools.ts`）を追加・変更した際は、以下のコマンドでサブセットを再生成してください。

PR 作成時や `main` ブランチへの push 時には、GitHub Actions によって差分チェックが自動実行されます。

```bash
docker compose -p monst-font-subset --profile font-subset up --build --abort-on-container-exit && docker compose -p monst-font-subset --profile font-subset rm -f
```

## ツール一覧の仕組み

- **`src/tools.ts`**:

  ツール一覧情報を定義しています。ここを編集するだけで、他に自動反映されます。

- **`src/index-renderer.ts`**:

  `src/tools.ts` をもとに、トップページのツール一覧リンクを動的に生成します。

- **`src/components/hamburger.ts`**:

  `src/tools.ts` をもとに、ハンバーガーメニューのツリー構造を動的に生成します。

- **`src/components/tool-header.ts`**:

  `src/tools.ts` をもとに、各ツールページのヘッダーを動的に生成します。（`data-title` / `data-subtitle` 指定時はそちらを優先）

## `<head>` 要素の一元管理

各ページの `<head>` 要素は、一部を除き各 `index.html` には直書きせず一元管理しています。

- **`src/site-config.ts`**:

  サイト共通の基本情報を定義しています。

- **`src/head-config.ts`**:

  各ページごとの `<head>` タグを定義しています。

  新しいページを追加した際やメタ情報を変更したい場合は、このファイルを編集します。

- **`src/head-builder.ts`**:

  `vite.config.mts` から呼び出されるカスタム Vite プラグインです。

  開発時・ビルド時に各 `index.html` の `<head>` タグを自動注入します。

- **`src/common.ts`**:

  全ページ共通リソース・初期化エントリです。

  モジュールは `src/head-config.ts` に文字列で書かず、ここから `import` して Vite にバンドルさせます。

## Vite のマルチページ自動検出

`vite.config.mts` では `fast-glob` を使用して、リポジトリ内のすべての `index.html`（ルート直下および各サブディレクトリ内）を自動的に検出し、ビルドのエントリーポイント（`rollupOptions.input`）として登録する設定になっています。

新しいツールやサブページを追加する際は、新規ディレクトリを作成してその中に `index.html` を配置するだけで自動的にビルド対象に含まれるため、`vite.config.mts` を手動で書き換える必要はありません。

## ビルドフラグの設定

フロントエンドの動的機能は、Vite のビルド時環境変数 `ENABLE_DYNAMIC_FEATURES` によって制御されます。

- **`ENABLE_DYNAMIC_FEATURES="true"`**:

  動的機能を有効化してビルドします。

- **`ENABLE_DYNAMIC_FEATURES="false"`**:

  動的機能を無効化してビルドします。GitHub Pages などの静的配信環境向けです。

## CI/CD

- **`main` ブランチ push 時**:

  Cloudflare Workers に本番デプロイされます。

- **PR 作成・更新時**:

  Cloudflare Workers にプレビューデプロイされ、PR にプレビュー URL をコメントします。

`.github/workflows/deploy-github-pages.yml` は GitHub Pages におけるデプロイ用であり、配信基盤の移行に伴い無効化しています。

ビルド成果物（`dist/` 内のファイル群）は `.gitignore` で除外されており、リポジトリに手動で push する必要はありません。ローカルや Docker でのビルド・起動は、あくまで手元での確認・テスト用として行います。

## ライセンス

本プロジェクトのライセンスについては `LICENSE` ファイルをご確認ください。

また、本プロジェクトで使用しているWebフォント「Reggae One」には以下のライセンスが適用されています。（詳細は `public/fonts/OFL.txt` を参照）

```markdown
Copyright (c) The Reggae Project Authors
SIL Open Font License, Version 1.1
```
