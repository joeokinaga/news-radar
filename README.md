# News Radar

海外と日本のITニュースを集めて、日本でまだ見かけない話題を探すためのPWAです。

## 公開手順(最初の1回)
1. GitHubで空の**公開**リポジトリ `news-radar` を作る
2. このフォルダで次を実行する(`<ユーザー名>` は置き換える)
   ```bash
   git init -b main
   git add .
   git commit -m "first commit"
   git remote add origin https://github.com/<ユーザー名>/news-radar.git
   ```
3. リポジトリの **Settings → Pages → Source** を **GitHub Actions** にする
4. `git push -u origin main`
5. **Actions** タブが緑になったら `https://<ユーザー名>.github.io/news-radar/` を開く

## 開発
```bash
npm ci
npm run collect   # public/data.json を作る
npm run dev
npm test
npm run typecheck
```
Node.js 22 を使います。

## 仕組み
GitHub Actions(毎時) → `collector/`(取得・分類・照合) → `data.json` → `src/`(React) → GitHub Pages

- 型は `shared/types.ts`、データの形は `schema/news.schema.json`
- DBはなく、公開中の `data.json` を読み込んで7日分を引き継ぐ
- 保存した候補はブラウザの localStorage に残る
- 情報源の追加・削除は `collector/sources.ts`
- 本文は載せず、見出し・出典・リンクだけを表示する

## 判断と限界
| 判断 | 引き受けた弱点 |
|---|---|
| サーバー・DBなし | 端末間の同期ができない |
| TypeScriptのみ | 日本語解析のライブラリはPythonより少ない |
| 見出しの共通語で照合 | 「未確認」は推定。固有名詞が2つ未満だと一致しない |
| キーワードで分類 | たまに外れる |

- 定期実行は遅れることがある
- 公開リポジトリで60日間動きがないと、定期実行が自動で止まる(Actionsタブから再開する)
