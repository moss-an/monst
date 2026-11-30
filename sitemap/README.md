# サイトマップ生成用ディレクトリ

ビルド時に生成された `dist/` 内の `index.html` を走査し、`dist/` 下にサイトマップを出力します。

- `sitemap.xml`: 検索エンジンに公開ページや更新を伝えるための XML サイトマップです。

## 運用時の注意

`src/site-config.ts` の `siteUrl` を基準とした URL を出力します。

除外したいパスがある場合は `sitemap/generate-sitemap.cjs` の `EXCLUDE_PREFIXES` にプレフィックス（例: `"/draft/"`）を追加してください。
