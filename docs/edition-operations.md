# JAN STUDIO — エディションの運営

## 現在の公開範囲

制作・配送条件を準備中の展示サイトです。紙・額装版は全作品とも全サイズ合計10部＋作家保存AP2部、#1–4は98,000円、#5–8は135,000円、#9–10は180,000円（税込・額装込み予定、送料別）。A4・A3・A3ノビで10部を共有します。組写真はセット全体で1エディション。同じ写真を含む単作品版との関係は個別ページに明記しています。

ConjureとA Brief Reignは別仕様版（メタルグラフ／アクリルグラフ）を各1部販売済み、記載番号は各1/5です。販売当時の限定数と番号を維持し、紙・額装版とは別枠で管理します。素材と作品の対応は推定しません。各作品の `priorEditionNote` を価格表付近に表示します。紙版の在庫から差し引かず、Stripeの売上や台帳のcollected行は作りません。更新前に本番のedition_catalog・editions・reservationsがいずれも0件と確認しました。過去の販売価格は非公開です。

Stripe、D1、非公開R2への接続がない状態では、決済・Wall Preview送信を無効にします。Product/OfferのInStockも生成しません。サインとCOA以外の紙・額・納期・交換保証、インボイス登録は未確認です。After the Riteは4章の名前だけを表示し、画像や決済枠を捏造しません。

## Macの管理アプリ

`build/JAN STUDIO 管理.app` または `npm run studio` を開きます。「受賞作」で写真・受賞歴・ステートメント・サイン・COAを、「販売設定」で共有限定数・AP・段階価格・制作配送条件を変更します。保存は公開用ファイルを作成する操作で、本番デプロイや決済開始とは別です。17枚の写真展示は `/photographs` に残しています。

段階価格は#1から最終番号まで空きなく設定します。用紙サイズは額装外寸とは別です。サインとCOAの両方が確認されていない作品は、共通設定をliveにしても受付を始めません。公開後の作品名・画像・限定数・仕様変更で台帳のfingerprintが変わったときは、自動的に販売数をリセットせず受付を止めます。

## Cloudflareへの接続

既存Pagesプロジェクト `janstudio-portfolio` を使います。2026-10-26、所有者の公開・接続権限追加の承認後、CLIにD1・Workersの権限を追加しました。専用D1 `janstudio-editions-production` と非公開R2 `janstudio-private-viewings-production` を作成し、Pagesへ接続しました。R2の公開URLは無効です。ほかのアプリのDB・画像バケットは使用しません。秘密情報をチャットや公開ファイルへ貼り付けないでください。

1. 本番用とpreview用を分けてD1を作り、`wrangler.jsonc` に `binding: EDITION_DB` と実際のdatabase_name / database_id / migrations_dir: migrationsを追加します。
2. `migrations/0001_editions.sql` を各DBへ適用します。Wranglerでは `wrangler d1 migrations apply <database_name> --remote`。初期枠は、受付可能な作品についてサーバーが初回に原子的に作成します。APは通常枠テーブルに入りません。
3. R2バケットを非公開で用意し `binding: VIEWING_IMAGES` を設定します。r2.devやカスタムドメインによる公開はしません。S3キーをブラウザーへ渡しません。
4. `env.preview` を使う場合、D1/R2/varsのような非継承設定はすべて明記します。本番DBをpreviewに接続しません。Pages deploy/devに `--env` は使わず、本番は `--branch main` です。
5. `workers/viewing-retention.js` を別Workerとして、同じD1と非公開R2に結び、日次Cronを設定します。実行と保存期限の削除を確認した後だけ `VIEWING_RETENTION_ENABLED=true` にします。

設定例は `docs/wrangler-bindings.example.jsonc`。例のIDは置き換えてから使います。例ファイルをそのままデプロイしても接続は完了しません。

## Stripeの準備と有効化

アカウント開設・本人確認・入金口座・利用条件への同意は所有者が行います。公式APIは `2026-09-30.endive`。ブラウザーからPaymentIntentや金額を直接作りません。古いPayment Links作成コマンドは停止しています。

1. Stripeテスト環境のキーとWebhook secretをPagesのsecretsに保存します。`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RATE_LIMIT_SECRET`（ランダムな長い値）、管理接続時のみ `ADMIN_API_TOKEN`。公開JSONやGitに保存しません。
2. Webhookは `/api/stripe-webhook`。イベントは `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`。Endpointは同じAPI版を指定します。
3. Dashboardの事業情報・利用規約URL (`https://janstudio.app/legal`) を整え、カードを有効にします。Apple Pay / Google Pay / JCBはStripeアカウント・端末等の適格性に依存します。有効性を実機で確認してから案内します。
4. 国内銀行振込を利用可能にしたうえで `BANK_TRANSFER_ENABLED=true`。事前Customerを作成してからcustomer_balanceを使います。対応していないアカウントで「振込可」と表示しません。
5. 制作・配送・住所電話・返品交換・支払期限を管理アプリで確定します。適格請求書は登録番号を確認してから登録済みにします。StripeのPDF請求書が自動的に適格請求書となるわけではありません。入金後請求書の有料自動生成をデフォルトでは有効にしていません。
6. **preview専用**の環境で `STRIPE_MODE=test`, `ENVIRONMENT=preview`, `CHECKOUT_ENABLED=true`。本番では `STRIPE_MODE=live`, `ENVIRONMENT=production` と本番キーが必要です。設定の確認後 `content/shop.json` をliveにし、ビルド・デプロイします。決済APIの接続だけでは未確定の作品を受付可能にしません。
7. previewのテストカード、3Dセキュア失敗、銀行振込未入金→入金、Webhook再送、Session作成時の通信断をStripe側の実データで確認します。現状の自動テストはSQLiteとStripe APIのモックによる検証であり、実Stripeで決済した実績はありません。

Sessionの期限は1時間です。Customer作成と通信の時間を、Stripeの最短期限30分に上乗せしています。銀行振込の送信完了・未入金枠をローカル期限で再販しません。未完了Sessionの期限切れはStripeを再取得して確認し、未入金のcompleteはpendingのまま保持します。期限経過・状態不明のcreatingはreviewとして保持し、人が確認します。Stripeの入金確定時だけcollectedにします。重複・順不同通知は再取得した現在の状態で処理します。

本番キーでの動作確認で実際の支払い・返金を行う場合は、金額と対象を所有者が確認して実行してください。

## Wall Previewの受付

D1・非公開R2・保存期限Workerを接続し、`VIEWING_ENABLED=true`, `VIEWING_RETENTION_ENABLED=true` にすると送信可能です。フォームは同意を収集し、位置情報を除いた長辺1600px以下のWebPだけを保存します。名前・連絡先・本文はD1、画像はR2に分離します。リクエストには同一Origin確認と日次ではなく時間単位のIPハッシュによる送信制限があります。IP自体は台帳へ保存しません。

このMacにはGit対象外・所有者だけが読める `.studio-connection.env` を設定済みです。Mac管理アプリは起動時に自動で読み込みます。別環境では `STUDIO_REMOTE_ORIGIN=https://janstudio.app` と `STUDIO_ADMIN_API_TOKEN` を安全な環境変数で渡して起動します。「販売設定」の「受付状況を確認」から相談一覧・壁面写真を確認できます。トークンはサーバーだけが使います。相談への返信は作家がメールで行います。この実装は無断でメールを送信しません。フォームで選んだサイズ・用途・相談目的は相談本文の冒頭に保存され、既存の管理画面でも確認できます。販売開始の案内希望も同じ一覧で管理し、予約枠や自動配信にはしません。

期限は受付から90日です。Workerは期限切れ画像を消した後、対応するD1相談情報を削除します。進行中相談の延長は、本人と相談して期限を更新してください。台帳の販売記録はこの削除対象ではありません。

## 公開・検索

2026-10-26のSEO・ブランド更新は `https://8e17bb8a.janstudio-portfolio.pages.dev` から本番へ反映済みです。トップは「写真作家・糴川樹の受賞作品と限定ファインアートプリント」を軸にし、Conjure、作品一覧、常設の `/collecting`、法人導入、作家プロフィールへ役割を分けています。作品名付きのメール相談を常設し、受信先 `contact@janstudio.app` は所有者が受信可能と確認しています。メールの自動送信・決済・枠の確保はしません。画像アップロードフォームはAPIが受付可能と返すまで非表示です。

共通Person / Organization / WebSiteの識別子、作品画像の作者・著作権情報、公開プレビューだけの画像サイトマップを追加しています。公開17ページ・27画像ファイル、静的と動的サイトマップの一致、未公開情報の保護、draftで販売Offerを生成しないことを本番で確認しました。PC 1280×720、スマートフォン390×844で主要7ページ、FAQ・メニュー・相談先コピー・作品名の引き継ぎを検証しました。既存23件と追加SEO3件の計26テストが通過しています。

Search Consoleへ画像対応サイトマップを再送信し、「成功しました」「検出されたページ数17」を確認しました。検索パフォーマンスとインデックスの集計は処理中です。17件の検出は検索登録完了を意味しません。実測クエリ・表示回数・クリックが揃ったら、指名検索、作品名、限定プリントの検討、法人導入のどの意図から訪問されているかを確認し、対応するページを改善します。初期の成功指標は、主要URLの検索登録と、メールで届く具体的な作品相談です。相談の個人情報を公開リポジトリに記録しないでください。

Conjureの正規URL `/works/conjure` は、Googleインデックスの検査では「検出 - インデックス未登録」です。2026-10-26 11:12（日本時間）の公開URLライブテストでは、Google検査ツール（スマートフォン）が「クロールを許可：はい」「ページの取得：成功」「インデックス登録を許可：はい」と判定しました。パンくずと画像メタデータも有効です。画像ライセンスの未提供項目を満たすために、未確定のライセンス販売条件を追加しません。個別のインデックス登録リクエストは、GoogleのreCAPTCHAサービス接続エラーにより送信未完了です。サイトマップの受理と、Googleによる検索登録は別々に確認してください。

2026-10-26午後の再確認では、トップページ `/` はSearch Consoleで「URL は Google に登録されています」「ページはインデックスに登録済みです」。前回のクロールは同日06:14:15、スマートフォン用Googlebotによる取得成功・クロール許可・インデックス許可を確認しました。Conjureの未登録状態をサイト全体に一般化しないでください。

同日、GeminiのMacアプリとブラウザー版の一時チャットで、トップ・Conjure・`llms.txt` の取得失敗を再現しました。Geminiは「検索経由のみで直接HTTP取得はできず、検索結果が見つからない」と回答しましたが、トップの検索未登録という説明はSearch Consoleの実測と一致しません。Google公式クローラー説明ページは出典付きで参照できました。Geminiの自己申告をHTTP拒否や原因確定の証拠にしないでください。6種類のUser-Agentを使った手元からのトップ・Conjureの計12回の取得はすべてHTTP 200でしたが、これもGoogle実IPからのGemini取得を証明しません。

Cloudflareはアプリ内ブラウザーの既存ログインで確認できました。直近24時間のGooglebotは200が32件、404が3件で、トップ・Conjureの取得成功も表示されています。セキュリティイベントをUser-AgentにGoogleを含む条件で絞ると該当なしでした。サンプルログのため、これを全Google通信の遮断不存在の証明にはしません。Google Cloud由来の別イベントはReact RCE攻撃へのPOST遮断で、Geminiの通常取得と混同せずルールを維持します。Signals上のGoogle-CloudVertexBotの2件は、手元で行ったUser-Agent比較取得と一致するためGemini実アクセスの証拠にしません。

2026-10-26、所有者が「自動追記だけを停止する」変更を明示承認した後、Bot Preference Syncをオフに保存しました。SearchとAgentの許可、Trainingの拒否は変更していません。設定を開き直して4項目を確認し、AI Crawl ControlでもGooglebotの許可とGPTBot・ClaudeBot・Amazonbotなどの遮断設定が維持されていることを確認しました。サイト側robots.txtに他31種の拒否と非公開経路の除外を残し、Google-Extendedへの管理側Disallowの重複を除去しました。二重設定がGemini失敗の原因だったかは未確定です。

販売開始の前にはConjureの試し刷り、実際の紙・額・サイン・COAの撮影、外寸・重量・送料・納期・返品破損対応の確定を優先します。実物の資料が整ってから、その内容をCraftsmanshipと作品ページに載せ、Stripe接続の手順へ進みます。一般記事や未確認の受賞称号・導入実績を増やすことで代用しません。

Geminiの作品参照を許可するため、`robots.txt` のGooglebot / Google-Extendedは公開ページを許可し、`search=yes,ai-input=yes,ai-train=yes,use=full`を明示します。Google-ExtendedはGeminiの参照と学習を一緒に制御するため、どちらも許可する運用です。API・受取ページの除外は各グループで維持します。他の学習用クローラー31件は従来どおり拒否し、既存のCloudflare側の学習用通信遮断も維持します。

Cloudflareの「AI Crawl Control → シグナル → Enable Bot Preference Sync」は**オフを維持**し、robots.txtはこのリポジトリで管理します。オンに戻すと、Google-Extendedの拒否文が自動で先頭に復活します。公開`https://janstudio.app/robots.txt`がソースと一致し、Google専用の許可、他31種の拒否、`/api/`・`/welcome-collector`の除外が残ることを確認してください。Google向けContent-Signalは専用グループで明示し、汎用グループの`use=reference`から分けます。CloudflareのSearch・Agent・Trainingの3設定や学習用ボットの通信遮断を同時に緩めないでください。GooglebotはContent-Signalを未対応ルールとして無視し、Allow / Disallowは解釈します。仕様: https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec 。検索・Geminiへの反映時期や実際の引用は保証しません。

現在の公開版は `https://aeb70706.janstudio-portfolio.pages.dev`。前版からアップロードされた静的ファイルの変更はrobots.txtの管理コメント1件だけで、許可・拒否ルール自体は同じです。公開robots.txtがソースと一致し、Cloudflare管理部分がないことを確認しました。ブラウザー・Googlebot・Google-Agent・Google-GeminiNotebookのUser-Agentを使ったトップとConjureの計8回の取得はHTTP 200でチャレンジなし。管理APIは401、ソースJSONは404、決済・オンライン相談は停止状態のままであることを確認しました。User-Agent比較はGoogle実IPからのGemini取得の証明にはしません。

Search Consoleのrobots.txt再クロールリクエストは送信成功。その後、同日13:57の「取得済み」、1,478バイトの新しいrobots.txtを確認し、Googleが保持する本文にもGoogle-Extendedの許可と管理側拒否文の除去が反映されていました。2件の警告はContent-Signalの未対応ルールに対するものです。この時点では、Google更新後のArgonの新規一時チャットでも本文取得は失敗し、変更直後の3.1 Proの取得も失敗しました。設定反映・Google再取得・Gemini実取得を区別して報告してください。Google側の再取得が完了したことだけを理由に、Geminiでも読み込み成功と扱わないでください。https://support.google.com/webmasters/answer/6062598?hl=en

同日18:47:31（日本時間）、Google Notebookへの公開URL取り込みに成功しました。Conjureの取り込み済み本文で限定数・段階価格・販売準備中・用紙と額装が未確定であることを確認し、Geminiの同じArgonモデルもそのソースを引用して回答しました。Pagesの一時的な実行ログでも、検証用URLと一致する `Google-NotebookLM` のGETにHTTP 200を確認しました。手元からUser-Agentだけを変えた比較試験とは異なる、実際のGoogle機能による取り込みです。ただしユーザー操作で起動する取り込みはrobots.txtの扱いが通常クローラーと異なるため、Google検索や通常チャットの状態まで正常と一般化しません。

同日19:08:02（日本時間）、所有者がGeminiタスク機能の初回同意を明示承認した後、指定した公開Conjureページだけをリモートブラウザーで読む検証に成功しました。初回試行はブラウザーの承認未成立（`USER_DENIED`）でページ取得前に停止しました。その後、同意と画面上の閲覧許可を完了し、Geminiのリモートブラウザーに実ページが表示されました。回答は「通常版5部（A4・A3共通）＋AP2部」「初期予定価格98,000円」「販売開始前」と一致し、Pagesのログにも同一検証URLへの `Google-Agent` のGET、HTTP 200、実行成功が残っています。ローカルChrome・ログイン・決済・問い合わせ送信は使っていません。この成功に際して、サイトの保護設定は追加で変更していません。

通常チャットの取得失敗は、このリモート閲覧成功と区別して扱います。通常チャットの比較試験では、検証用URLに一致するGET/HEADをPagesログで確認できず、Google内部の取得経路・検索情報・ツール選択のどこに原因があるかまでは確定できません。「現在Google-Extendedを拒否しているため」「24時間待てば必ず解決する」とは断定しません。所有者からはClaudeでも取得できたとの報告がありますが、こちらの独立検証とは分けて記録します。匿名化した通信の実測と判定は [検証記録](qa/gemini-fetch-verification-20261026.json) に保存しています。一時的な実行ログの接続は検証後に停止しました。IP・Cookie・認証ヘッダー・非公開URLは記録に含めていません。

Search Consoleでは、所有者が手動で行ったトップページの「インデックス登録をリクエスト済み」を確認しました。トップは登録済みです。Conjureの正規URLは19時台の再検査でも「検出 - インデックス未登録」であり、トップの再リクエストやGeminiの閲覧成功を、Conjureの検索登録完了とは扱いません。

その後、所有者から「刷新前はGeminiで読めており、最初のGeminiの助言後から読めなくなった」と追加情報を受け、過去の公開16版のrobots本文と、6版のトップ・作品URLを比較しました。古い版では `/awards/conjure` が正規URLで、後の版では `/works/conjure` への転送になっています。価格98,000円と新URLを含む `d18525c4`・`bee2a37d` のrobots本文にはルート全体を拒否するグループがなく、GoogleOtherを含む拒否一覧は、さらに後の `9749c968` の本文に現れました。最初の助言がどの公開版に対応するかは未確定です。拒否一覧が最初の不具合を起こしたと断定せず、URL移行も原因候補として扱います。過去版の本文取得だけでは、当時カスタムドメインに適用されたCloudflare管理設定を再現できません。[履歴比較](qa/gemini-regression-history-20261026.json) に観測事実と未確定事項を分けて保存しています。比較のためのサイト変更は行っていません。

同日19:54以降、所有者の明示的なGeminiアクセス許可を受け、最初の助言がある会話を確認しました。最初の「Janstudio.appで確認して」への回答にはリンクも引用元の表示もなく、その時点でサイト本文を実取得できていたかは確定できません。同じ会話の後続回答は `GOOGLE_EXTENDED_OPT_OUT` 等を報告していますが、これはモデルの説明文であり、独立して取得した内部エラーメタデータではありません。無関係な私的会話や添付資料は調査・記録の対象にしません。

新しい通常チャット（リモートブラウザーなし）では、変更前の公開版・変更後の公開版・現在のConjureページを本文の引用付きで読み取れました。続く通常チャットで、Conjureの全サイズ合計5部＋AP2部、初期予定価格98,000円、紙・額装の未確定状態を取得しています。検証パラメータに一致するPagesのGETに19:57:11、19:59:01のHTTP 200を確認し、19:59:01には正規URLのGETも200でした。User-Agentは匿名化時の分類で `other` だったため、Googleの公開IP帯まで検証したとは表現しません。

一方、通常チャットの裸のトップURL `https://janstudio.app/` は2回の新規チャットで取得失敗でした。同じチャットの対照試験では、検証パラメータ付きのトップURLが現在の日本語コピーを引用でき、後続の `https://janstudio.app/?view=gallery` でも作家名・コピーを取得できました。手元のHTTP比較ではトップのパラメータ有無でHTML自体が一致し、Conjureも本文のハッシュが一致しています。4回とも200で制限ヘッダー・チャレンジなしでした。URL単位の取得判定やキャッシュが影響する可能性はありますが、Google内部かCDNかという原因の確定まではできません。トップの通常URLの失敗は残存し、全面解決と報告しません。当面Geminiでトップ本文を参照させる際は、取得確認済みの `?view=gallery` 付きURLを利用できます。検索用canonical・サイト内リンク・保護設定は変更していません。結果と通信記録は [検証記録](qa/gemini-fetch-verification-20261026.json) の `followupNormalChat` に追記し、一時ログ接続は終了済みです。

`npm run build` → `npm test` → `wrangler pages deploy dist --project-name janstudio-portfolio --branch main --commit-dirty=true`。
旧 `/awards/:slug` は `/works/:slug` へ301、`/shop-info` は `/legal` へ301。サイトマップは公開正規URLのみ。個人用の `/welcome-collector` とAPIはnoindex/no-storeで、Session IDをURLから取り除きます。受取ページのHTML自体には個人情報を埋めません。

Search ConsoleのサイトマップURLは引き続き `https://janstudio.app/sitemap.xml`。Googleでの登録時期・表示順位は保証しません。作品画像は展示用縮小版で、元画像は公開しません。右クリックとドラッグを抑止しますが、表示画像の保存・スクリーンショットを完全に防ぐ技術ではありません。

## 画像

`assets/img/private-viewing-room.webp` は組み込みImageGenで制作した空のダークラウンジです（空いたチャコールの壁、低いソファ、柔らかな照明）。実際のConjureをHTML/CSSで重ね、作品そのものを生成・改変していません。合成の額装・縮尺は実物の仕様を示さず、その旨を画面に明記しています。

## 入金後の制作・発送

Stripe Dashboardで入金状態と配送先・連絡先を確認し、マスタープリント、検品、サイン・COA、額装、発送を進めます。台帳のpaid / collectedは入金と限定枠の確定を表し、制作完了や発送完了を自動的に意味しません。作家による制作工程や追跡番号の通知は別途行います。銀行振込pendingの段階では制作を始めません。

Checkout作成時は送料が未選択の場合も想定し、未入金のopen / expiredでは小計を確認します。入金確定時には送料を含む総額の完全一致を必須にします。[Stripe Sessionの金額フィールド](https://docs.stripe.com/api/checkout/sessions/object)、[配送設定](https://docs.stripe.com/payments/during-payment/charge-shipping)を参照しています。


## 相談フォームの稼働（2026-10-26）

所有者の承認後、`https://20af8822.janstudio-portfolio.pages.dev` を本番へ公開しました。`VIEWING_ENABLED` と `VIEWING_RETENTION_ENABLED` は本番のみtrue、決済・銀行振込はfalseです。preview環境には本番D1/R2を継承させず、フォームと決済を停止しています。

相談フォームは作品、サイズ、個人／法人の用途、相談／販売開始案内／壁面合成を受け付けます。作品ページのサイズ選択はフォームとメールの文面に引き継ぎます。相談内容は本文冒頭に保存され、従来の管理画面で確認できます。管理アプリの「販売設定」→「受付状況を確認」で読み込み、作家が返信します。自動メール通知や一斉配信はありません。

保存先は専用D1と非公開R2です。管理APIは認証なしで401、ローカル接続ファイルと台帳JSONは公開URLで404を確認しました。ローカル鍵は `.studio-connection.env`（600、Git対象外）で保持し、公開ファイルには含めません。管理アプリを起動し直すと接続設定を読み込みます。

保存期限Workerは `workers/wrangler.jsonc` で管理します。`workers_dev` とpreview URLは無効。日次03:17 JST（18:17 UTC）に90日を過ぎた相談と写真を削除します。受付開始前の専用DBが試験データ1件のみであることを確認して、一時的な毎分Cronで実行を検証。D1の試験行とR2の試験写真が実際に削除された後、日次へ戻しました。

本番ブラウザーでA3の選択引継ぎ→相談送信→受付番号の表示を確認し、写真付きの本番API送信と管理画面での読取も成功。検証用2件と試験写真は対象IDを限定して削除しました。27件の自動テストが通過しています。未確定の制作仕様・実物写真・送料・納期・適格請求書は確約していません。

## A3ノビ対応

2026-10-26の本人指定でA3ノビ・額装を追加しました。用紙329 × 483 mm（エプソン公式のA3ノビ寸法を参照）、額装外寸は未確定です。3サイズで限定枠と段階価格を共有し、サイズ別の追加料金は設けていません。作品ページ・相談フォーム・縮尺図・APIは共通のvariantsを参照します。用紙銘柄や額の仕様を確定したことは意味しません。

## PULSEDECK Studioの商品紹介公開（2026-11-08）

所有者の公開指示後、既存Pagesプロジェクト `janstudio-portfolio` のmainブランチへ `dist` をデプロイしました。公開デプロイは `https://e6ddf3c7.janstudio-portfolio.pages.dev`、商品URLは `https://janstudio.app/apps/pulsedeck` です。直前のProductionデプロイは `4fe2c9ec-77d9-4a5c-8a0c-c5fe141e6966` です。

ビルドと28件のテストが成功。本番でホームのApps導線、固有canonical、ShazamKitの説明と利用条件、画像3点とWebM、動画の手動再生・停止、FAQのキーボード操作、390px幅のメニューと表示を確認しました。18件の正規ページを含む本番サイトマップは生成版と一致し、既存ConjureページはHTTP 200、決済受付はfalseを維持しています。コンソールエラー・失敗レスポンスはありませんでした。

これは商品紹介ページの公開です。PULSEDECK Studio本体の配布・販売開始やMac App Storeでの公開を実施したものではなく、商品ページの状態は「公開準備中」です。

## アプリ紹介ページの掲載終了（2026-12-12）

サイトを写真家としての内容に絞るため、`/apps`、`/apps/jan-monitor`、`/apps/pulsedeck` をビルド・ナビゲーション・サイトマップ・llms.txtから外し、旧URLはホームへ301としました。生成元と素材は `archive/apps-removed-2026-12-12/` に退避しています。上記のPULSEDECK Studio公開記録は当時の履歴です。本番への反映には別途デプロイが必要です。
