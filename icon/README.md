# アイコン画像作成用ディレクトリ

プロジェクトルートで以下を実行すると、`public/` 下に次のアイコン画像を生成します。

- `favicon.ico`: 検索エンジンでの検索結果で表示されるアイコンです。
- `apple-touch-icon.png`: iOS Safari のお気に入りやホーム画面追加時に表示されるアイコンです。

```bash
docker compose -p monst-icon --profile icon up --build --abort-on-container-exit && docker compose -p monst-icon --profile icon rm -f
```

## GitHub Pages によるサブディレクトリ運用時の注意

検索エンジンの仕様上、`favicon.ico` は基本的にドメイン単位で1つのみ扱われます。

GitHub Pages 構成では、ドメイン全体の代表アイコンとして認識させる目的で、別途 `username.github.io` リポジトリ（ドメイン直下）側に `favicon.ico` をコピー配置する前提としています。

他ホスティングサービスやカスタムドメイン等でドメイン直下運用にする場合は、この別リポジトリへのコピー配置は不要になります。
