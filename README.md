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
- 本文は載せず、見出し・出典・リンクと AI要約だけを表示する

## AI要約
`collector/summarize.ts`(Gemini API、既定は `gemini-3.5-flash-lite`。`GEMINI_MODEL` で変更可)

- 話題順の上位から海外と日本を交互に、1回10件・1日100件まで要約する(日付は Gemini の上限と同じ太平洋時間)
- 無料枠の上限は RPD 500 / RPM 15 / TPM 250k(2026-12-08 時点、AI Studio で確認)。上限はプロジェクト単位なので、手元で試した分も同じ枠を使う
- 本文は robots.txt を確認してから取得する(`news-radar` または `*` 宛ての指示に従う)
- Gemini の無料枠では、送った本文が Google の製品改善に使われうる。`Google-Extended` で AI 利用を断っているサイトの記事も要約対象にしている
- 本文を取れない記事は「要約なし(理由)」と表示し、見出しから推測しない。本文は保存も公開もしない
- 出力は JSON で受け取って形を検証し、原文の長い文字列を写した要約は捨てる
- 要約と同じ呼び出しで「AI利用者への影響」「動画ネタとしての価値」を0〜3で判定し、2以上を画面のグループに入れる(動画ネタには冒頭の一言の案も付け、台本プロンプトに含める)。判定は要約済みの記事だけが対象
- 要約済みと1日の件数は前回の `data.json` から引き継ぐ
- キーがない・上限に当たった・エラーのときは要約を省くだけで、サイトの更新は続ける

### APIキーの登録
1. https://aistudio.google.com/apikey で APIキーを作る
2. `gh secret set GEMINI_API_KEY` を実行し、表示された入力欄にキーを貼る(キーはコマンドの引数やファイルに書かない)
3. ローカルで試すときは `read -s GEMINI_API_KEY && export GEMINI_API_KEY && npm run collect`

## 判断と限界
| 判断 | 引き受けた弱点 |
|---|---|
| サーバー・DBなし | 端末間の同期ができない |
| TypeScriptのみ | 日本語解析のライブラリはPythonより少ない |
| 見出しの共通語で照合 | 「未確認」は推定。固有名詞が2つ未満だと一致しない |
| キーワードで分類 | たまに外れる |
| AI要約は無料枠・1日100件 | 上位の記事だけ。要約に誤りがありうる |

- 定期実行は遅れることがある
- 公開リポジトリで60日間動きがないと、定期実行が自動で止まる(Actionsタブから再開する)
