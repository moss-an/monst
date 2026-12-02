# Cloudflare Worker (`worker/`)

Cloudflare Workers のエントリポイントとサーバーサイド処理（API・DB 連携）を配置するディレクトリです。

静的アセット（`dist/`）の配信と API 処理を役割ごとに分離しやすい構成で管理します。

> ※ GitHub Pages などの静的ホスティング環境では Worker/D1 が実行されないため、API 機能は Cloudflare Workers 環境でのみ有効です。

## 役割分担と構成方針

エンドポイントが増えても肥大化しないよう、入口（ルーティング・静的アセットへのフォールバック）と機能ごとの処理・データアクセスを分けて管理します。

```text
monst/worker/
├── index.ts    # エントリポイント（リクエスト振り分け・静的アセット配信）
├── routes/     # エンドポイントごとのハンドラ（追加時にここへ分割）
└── README.md   # 本ドキュメント
```

## 開発・確認方法

ローカルで Worker を起動する場合は、プロジェクトルートで以下を実行します（`wrangler.jsonc` の設定・D1 バインディングを参照します）。

```bash
npm run dev:worker
```

型チェックは `tsconfig.worker.json` を含めて以下で確認できます。

```bash
npm run typecheck
```
