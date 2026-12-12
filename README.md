# JAN STUDIO — Private Gallery

写真作家・糴川 樹 / Itsuki Serikawaの、国際写真賞受賞作品と限定ファインアートプリントを展示するサイトです。公開先は https://janstudio.app 、既存のCloudflare Pagesプロジェクトは `janstudio-portfolio` です。

Node.jsによる静的生成とCloudflare Pages Functionsを使います。公開にPHPや外部CMSは必要ありません。運営の詳細・決済の有効化条件は [エディション運営ガイド](docs/edition-operations.md) を正本としてください。

## 作品と販売準備

- `content/collection.json`：作品、画像、公式受賞歴、ステートメント、サイン・COAの確認状況。
- `content/gallery.json`：写真展示の公開・非公開台帳。
- `content/shop.json`：販売状態、サイズ、通常版・AP、段階価格、制作・配送条件。
- 通常版は各作品の全サイズ合計5部＋作家保存AP2部。#1–2は98,000円、#3–4は135,000円、#5は180,000円。税込・額装込み予定、送料未確定。
- Conjureのサイン・作品証明書は確定。用紙・額装外寸・納期・破損対応・インボイス等は確認前に確定表示しません。
- 現在は販売開始前。決済と壁面画像アップロードは、接続と提供条件が整うまで無効です。作品の相談は受信可能な `contact@janstudio.app` へ。

2026-12-12、所有者の指示により、価格と購入欄の表示をやめ、全作品を個別相談にしました。作品ページ・Collecting・Craftsmanship・Legal・llms.txt・検索用の説明文に金額を出しません。`content/shop.json` の段階価格や決済まわりの設定・コードは残していますが、公開ページには表示されません。受賞作は14作品・受賞歴27件です。

2026-12-12、所有者の指示により Photographs ページ（`/photographs`）を削除し、`/works` へ301転送にしました。

## 多言語（2026-12-12 追加）

日本語ページが唯一の原本です。ビルド時に `content/i18n/<言語>.json` の辞書で全ページを翻訳し、`/<言語>/` 以下に出力します（現在は英語 `/en/`）。

- 言語を増やすときは `content/i18n/fr.json` のように辞書を1つ足すだけです。ヘッダーの切り替え、`hreflang`、サイトマップは自動で増えます。
- 辞書は `strings`（完全一致）、`patterns`（正規表現。`$1` はそのまま、`$t1` は翻訳して差し込み）、`script`（ブラウザ用スクリプトとサーバーメッセージ）の3つです。
- 日本語の文言を変えたり作品を足したりすると、未登録の文言は日本語のまま出力され、ビルドが件数を警告し、`npm test` が失敗します。`I18N_MISSING_DIR=<フォルダ> npm run build` で未登録の一覧を書き出せます。
- 作品画像の軽量版（WebP）は `node scripts/responsive-images.mjs` で `assets/responsive/` に作ります（要 `cwebp`）。作品画像を追加・差し替えたら実行してください。無い画像はJPEGだけで表示されます。

## 公開ページ

`/`、`/works`、各 `/works/{id}`、`/works/after-the-rite`、`/collecting`、`/craftsmanship`、`/for-business`、`/about`、`/private-viewing`、`/legal`。

作品一覧から各作品の独立URLへ進めます。`/collecting` は限定数・AP・用紙サイズ・サイン・COA・価格・配送条件を説明する常設ガイドです。JournalとSNSの運用を前提にしません。旧 `/awards/:slug` は `/works/:slug` へ301、旧Journalは `/works` へ302です。

2026-12-12、写真家としての活動に絞るため、Apps一覧・JAN Monitor・PULSEDECK Studioの紹介ページを公開対象から外しました。旧 `/apps` と `/apps/*` はホームへ301です。生成元・素材・テストは `archive/apps-removed-2026-12-12/` に退避してあり、ビルド・配信には含まれません。

## 編集・ビルド・公開

Node.js 22.13以降を使います。

```sh
npm run studio
npm run build
npm test
```

Mac管理アプリは `build/JAN STUDIO 管理.app`。保存すると公開用ファイルを生成します。管理アプリ起動中に生成コードを変更した場合、未保存の編集がないことを確かめてクリーン再起動し、古いモジュールによる再生成を防いでください。

共通ヘッダー／フッターは `scripts/render-gallery.mjs`、生成と配信素材の許可リストは `scripts/build-site.mjs` で管理します。生成済みのHTMLや `dist/` を直接編集せず、生成元を更新して `npm run build` を実行してください。

公開するのは生成された `dist` のみです。元画像・台帳・管理ツール・資格情報を含むリポジトリルートを公開しないでください。Functionsはルートの `functions/` からコンパイルします。

```sh
api-proxy/node_modules/.bin/wrangler pages deploy dist --project-name janstudio-portfolio --branch main --commit-dirty=true
```

公開は決済受付開始と別の操作です。Stripe・D1・非公開R2・保存期限Workerの手順は運営ガイドを参照してください。旧Payment Links作成コマンドは使いません。既存の `api-proxy/` と `uploader-app/` は別の旧機能として扱い、公開フォルダに混ぜません。

## SEO・検索

- 作品・作家・ブランドの識別子を共通JSON-LDで統一。SSG本文、固有title/description、canonical、公式受賞リンクを出します。
- 画像の作者・著作権情報と、公開プレビューのみの画像サイトマップを出します。未確定の画像ライセンスや販売Offerを追加しません。
- `/sitemap.xml` の静的版とFunction版は同じ生成XMLを使います。公開正規URLのみを掲載し、API・受取ページ・非公開写真は含めません。
- Google Search Consoleには `https://janstudio.app/sitemap.xml` を登録します。ホーム・Conjure・Works・Artistの登録状況を確認し、実測クエリと表示・クリックを見て改善します。検索コマンドの0件表示だけで未登録とは判定しません。
- `robots.txt` はGooglebot / Google-ExtendedにGeminiの参照・学習を許可。他の学習用クローラーの拒否とCloudflareのBot Preference Syncは維持します。Googleは同じクローラーのグループを統合し、同じパス長ではAllowを優先します。API・受取ページの長いDisallowは有効です。
- `llms.txt` は公開情報の案内で、Googleの順位を上げる専用設定ではありません。順位・引用・販売数・インデックス反映時期は保証しません。

販売前でも作品別のメール相談導線を用意します。メールリンクの操作では本文を用意するだけで、自動送信やエディション確保は行いません。オンラインフォームはAPIが受付可能と返したときだけ表示します。

## 検証

`tests/` はエディション台帳の競合、Stripe署名・入金・再送、非公開壁面画像、管理アプリの分離、構造化データ、画像サイトマップなどを検証します。画像は展示用縮小版のみ。右クリックやドラッグは抑止しますが、公開画像の保存・スクリーンショットを完全に防ぐものではありません。
