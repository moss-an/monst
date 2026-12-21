# API・サーバーサイド処理用ディレクトリ

Cloudflare Workers を使った API 処理や静的アセットの配信を行うディレクトリです。

- `index.ts`: リクエストの振り分けと静的アセット（`dist/`）の配信を行うエントリポイントです。
- `routes/`: エンドポイントごとの処理を分割して配置するディレクトリです。

## GitHub Pages 運用時の注意

GitHub Pages などの静的ホスティング環境では Cloudflare Workers / D1 が動作しないため、API 機能は Cloudflare Workers 環境でのみ有効です。
