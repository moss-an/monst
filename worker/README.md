# Cloudflare Worker (`worker/`)

Cloudflare Workers のエントリポイントを配置するディレクトリです。静的アセット（`dist/`）の配信に加えて、サーバーサイドの API エンドポイントを提供します。

## ファイル構成

```text
monst/worker/
├── index.ts    # Worker エントリポイント（/api/monsters と静的アセット配信）
└── README.md   # 本ドキュメント
```

## エンドポイント・バインディング

- **`GET /api/monsters?q=<検索語>`**:
  Cloudflare D1（バインディング `monst_db`、データベース名 `monst-db`）の `monsters` テーブルから `name` または `sub_label` に部分一致するモンスターを最大 20 件検索し、JSON（`{ items }`）で返却します。検索語が空の場合は `{ items: [] }` を返します。
- **`/api/monsters` 以外のパス**:
  `env.ASSETS.fetch(request)` により `dist/` 配下の静的アセットへフォールバックします。

## 開発・確認方法

ローカルで Worker を起動する場合は、プロジェクトルートで以下を実行します（`wrangler.jsonc` の設定・D1 バインディングを参照します）。

```bash
npm run dev:worker
```

型チェックは `tsconfig.worker.json` を含めて以下で確認できます。

```bash
npm run typecheck
```
