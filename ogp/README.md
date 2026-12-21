# OGP画像作成用ディレクトリ

プロジェクトルートで以下を実行すると、`public/ogp.png` を生成します。

```bash
docker compose -p monst-ogp --profile ogp up --build --abort-on-container-exit && docker compose -p monst-ogp --profile ogp rm -f
```
