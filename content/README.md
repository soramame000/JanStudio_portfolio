# ローカル作品台帳

`gallery.json` は既存サイトで公開されていた写真21枚の表示用コピーをまとめた台帳です。`collection.json` は受賞作14作品の作品名・説明・受賞歴と限定プリント販売の設定です。管理画面 `npm run studio` から編集できます。

2026-10-22に既存Aboutの受賞歴と照合し、写真は次の主催者の公式掲載から取り込みました。取得したのは展示用の縮小画像で、撮影元データではありません。説明は掲載の作家ステートメントを踏まえた日本語の要約です。

- [Conjure / London Photography Awards](https://londonphotographyawards.com/winner-info.php?id=9760)
- [Abdication / European Photography Awards](https://europeanphotoawards.com/winner-info.php?id=8007)
- [Coronation / European Photography Awards](https://europeanphotoawards.com/winner-info.php?id=8006)
- [A Brief Reign / European Photography Awards](https://europeanphotoawards.com/winner-info.php?id=8008)：2枚組
- [Two Ways of Being Home / Fine Art Pets](https://europeanphotoawards.com/winner-info.php?id=8035)、[Black & White Pets](https://europeanphotoawards.com/winner-info.php?id=8036)

Conjureのその他の受賞歴5件は、既存の `about.html` と `content_fact_inventory.md` の確認済み記載を引き継いでいます。公式リンクは以下の2026-10-26確認分に更新しています。

2026-10-26、本人提供のGPA管理画面のうち、緑のPrint・Buyボタンがある行だけを対象に、次のSilver受賞5件を公式の公開ページと照合して追加しました。これにより受賞歴は合計16件です。

- [Safekeeping / Architecture Photography — Historic](https://globalphotographyawards.com/winner-info.php?id=3551)
- [Attendance / Fine Art Photography — Conceptual](https://globalphotographyawards.com/winner-info.php?id=3517)
- Conjure：[Minimalist Photography — Fine Art](https://globalphotographyawards.com/winner-info.php?id=2762)、[Fine Art Photography — Silhouettes](https://globalphotographyawards.com/winner-info.php?id=2764)、[Fine Art Photography — Conceptual](https://globalphotographyawards.com/winner-info.php?id=2765)

緑のボタンのない5行は受賞歴として追加していません。Conjureは既存の写真を維持。SafekeepingとAttendanceは公式掲載の表示用画像を取得し、管理画面の取り込み機能で長辺1600pxのWebPに縮小しました。構図を切り取らず、元データは公開用フォルダーに含めていません。説明は公式掲載の作家ステートメントの日本語要約です。

- Safekeepingの画像出典：`https://globalphotographyawards.com/upload/entry/files/GPAE205052/small/40541790147753.jpeg` → `/assets/previews/p-97a5b6be14807113294c287d.webp`（1066 × 1600px）
- Attendanceの画像出典：`https://globalphotographyawards.com/upload/entry/files/GPAE205026/small/46881790043495.jpeg` → `/assets/previews/p-7bec0007a1fcce627f1e65ae.webp`（1280 × 1600px）

## 公式掲載リンク（2026-10-26確認）

受賞作の各受賞歴とAboutに主催者のリンクを表示します。複数の掲載先がある作品は、作品ページ末尾にも一覧を表示し、同一URLはまとめます。管理画面の受賞歴には「リンクの種類」を追加しました。

- `sourceType: work`（省略時も同じ）：作品の個別掲載ページ。
- `sourceType: gallery`：主催者の受賞一覧。EPAとLondonのHonorable Mentionには個別ページのリンクが用意されていないため、氏名・会社名で絞り込んだ一覧を使用します。
- `sourceType: site`：主催者の公式サイト。個別作品の掲載ページと区別して表示します。

追加照合したConjureの掲載先：

- [European Photography Awards / JAN STUDIO・2026](https://europeanphotoawards.com/winner.php?search=JAN+STUDIO&competition_id=5)：Honorable Mention 2件。同ページの正式部門名に合わせ「Minimalist Photography — Conceptual Art」を補完しました。
- [London Photography Awards / JAN STUDIO・2026](https://londonphotographyawards.com/winner.php?search=JAN+STUDIO&competition_id=5)：GoldとMinimalismのHonorable Mentionを表示。
- [1839 Awards / Conjure](https://1839awards.com/entry/conjure)：2026 Color Photography Contest・Minimalism・Nominee。公開検索ではNon-Professional区分に掲載。
- [IPA公式サイト](https://www.photoawards.com/)：Official Selectionの通知を照合しましたが、公開作品検索ではConjureの個別ページを確認できていません。作品掲載ページへのリンクと偽らず、主催者公式サイトとして案内しています。共有用の公開URLが確認できたら差し替えます。ログイン画面・通知メール・認証情報・追跡リンクは公開しません。

販売条件は `shop.json` で一元管理します。現在の紙・額装版は各作品・全サイズ合計10部＋作家保存用AP2部。A4・A3・A3ノビは同一価格で、#1–4は98,000円、#5–8は135,000円、#9–10は180,000円（税込・額装込み予定、送料別）です。2枚組はセット全体で1エディションです。旧サイズ別価格と `sale.prices` / `sale.editionLimits` は使用しません。

ConjureとA Brief Reignは、メタルグラフ／アクリルグラフで制作した別仕様版を各1部販売済み（本人確認、記載番号は各1/5）。どちらの作品がどの素材か、素材別に枠を共有するかは未確認のため推定しません。販売時の限定数5部と番号を維持し、紙・額装版10部の販売数には含めません。公開用の説明は各作品の `priorEditionNote` に保存します。過去の価格・購入者情報は掲載せず、紙版の決済台帳には架空の売上を作りません。

管理画面の「販売設定」で紙・額装版の限定数・AP・段階価格を編集できます。現在は `draft` で、制作配送条件の確定と決済接続の検証前のため購入はできません。作品相談フォームは稼働中です。詳細は `docs/edition-operations.md` を参照してください。

`assets/previews/` 以外の画像URLは台帳に指定できません。未公開作品・管理画面・台帳ファイルは公開用 `dist/` に出力しません。

## Conjureの販売ページ・検索情報（2026-10-26）

Conjureは作家サインと作品証明書（COA）付きで確定しています。`sale.signed`・`sale.certificate` に保存します。限定数と段階価格は上記の紙・額装版の共通設定を使用します。用紙、額・マット・表面材、外寸、送料、発送目安は未定です。

`story` の日英ステートメントは[GPAの作家原文](https://globalphotographyawards.com/winner-info.php?id=2765)から再構成し、440字の日本語背景は同原文の露出・補助光の説明と[Londonの作家解説](https://londonphotographyawards.com/winner-info.php?id=9760)をもとにしています。公開ページには原文のリンクと再構成した旨を明記します。管理画面の「作品のステートメント・背景・画像説明」で編集できます。Conjureの展示イメージは実写真をCSSで配置した用紙サイズの比較図です。作品を加工・生成せず、未確定の額装仕様や実寸を示す画像として扱いません。

作品別URLは `/works/{id}` とし、旧 `/awards/{id}` から転送します。静的HTMLに説明・価格・パンくず・VisualArtworkとWebPageの構造化データを出力します。未接続のStripeや未確定の販売条件を、購入可能なOffer・在庫ありとして構造化データに出しません。

`page-updates.json` は公開ページの内容ハッシュと更新日時を保持する非公開ファイルです。初回は不明な過去の日付を埋めず、以後は内容が変わったページだけ日時を更新します。同一内容の再ビルドやGoogle所有権タグだけの変更で更新日時を進めません。静的・動的サイトマップは同じ生成データを使用し、旧CMSの停止時も公開作品のURLを返します。

同日、本人のGoogleアカウントでSearch ConsoleのURLプレフィックス `https://janstudio.app/` を追加し、トップのHTMLタグで所有権を確認しました。確認タグは `index.html` に保持します。`sitemap.xml` を送信し、Search Consoleで「正常に処理されました」「検出されたページ数14」を確認済みです。URL検査ではトップは既にインデックス登録済み、Conjureは「検出 - インデックス未登録」でした。「サイト全体が0ページ登録」という外部の断定は採用しません。個別登録リクエストではreCAPTCHAの接続エラーが発生しているため、送信済み・登録済みとして報告しません。

Conjureの公開URLのライブテストは「URLはGoogleに登録できます」で成功。パンくず1件と画像メタデータ1件が有効と検出されました。画像のライセンス情報には任意項目の警告があり、架空の利用許諾URLや権利の販売条件は設定していません。ライブテストの成功は、インデックス登録の完了を意味しません。

GPAの外部プロフィールのWebsite欄は、本人から保存の明示的な許可を得た後、`https://janstudio.app/` を保存し、更新完了メッセージを確認しました。他のプロフィール項目は変更していません。GPA個別作品ページへのリンク反映は確認できていないため、被リンク獲得済みとは扱いません。EPAのJAN STUDIO受賞一覧では既存の当サイトへのリンクを確認しています。

## New York Photography Awards・TIFAの追加（2026-12-12）

本人提供の受賞歴一覧（合計27件・14作品）に合わせて追加しました。Silver受賞の5作品は[NYPA公式受賞一覧](https://newyorkphotographyawards.com/winner.php?search=JAN+STUDIO&competition_id=6)と各掲載ページで照合し、公式掲載の表示用画像を長辺1600pxのJPEGに縮小して取り込みました。説明は公式掲載の作家ステートメントの日本語要約です。

- Holding the Line（id=15795 / 15796、2枚組）、She Is Still Here（id=15793、5枚組）、Six Seconds in the Third Division（id=15798、2枚組）、The One-Handed Selector（id=15797、6枚組）、Box Seats（id=15799）
- NYPAのHonorable Mention（Conjure、Addressed×2、Her Own Timing）とTIFAのHonorable Mention（She Is Still Here）は本人提供の一覧に基づきます。公式の個別掲載ページは未確認のため、リンクは主催者公式サイトです。
- AddressedとHer Own Timingは公式掲載画像がないため、2026-12-12に本人がチャットで提供した画像3点を長辺1600pxのJPEGに縮小して登録・公開しました。割り当て（Addressed＝古墳で手を合わせる1枚、Her Own Timing＝夜の街の2枚組）と説明文は画像からの推定で、本人確認待ちです。
