# JAN STUDIO ギャラリー実装・確認記録

2026-10-26 JST。公開先は https://janstudio.app 。制作条件・Stripe・D1/R2接続前の展示準備版として公開。

## デザイン照合

組み込みImageGenで7セクションのコンセプトを作成後に実装。CUA BrowserのIABで公開画面を撮影し、`view_image`でコンセプトと各セクションの最新画像を比較した。写真そのものは既存のプレビューを使用し、生成画像へ置換していない。

主な参照コンセプト：

- [Hero](/Users/itsuki/.codex/generated_images/01a160eb-7980-7272-bcb3-b3479a1384eb/exec-101539d5-65bd-4df8-8518-acd067512781.png)
- [Statement](/Users/itsuki/.codex/generated_images/01a160eb-7980-7272-bcb3-b3479a1384eb/exec-755c3980-f7e3-4939-883d-b2af54a51204.png)
- [Craftsmanship](/Users/itsuki/.codex/generated_images/01a160eb-7980-7272-bcb3-b3479a1384eb/exec-cb382a07-d4b0-44bc-a897-538196c466df.png)
- [Spatial guide](/Users/itsuki/.codex/generated_images/01a160eb-7980-7272-bcb3-b3479a1384eb/exec-3be1b396-754f-4efd-aa8b-581a84deafc3.png)
- [Corporate](/Users/itsuki/.codex/generated_images/01a160eb-7980-7272-bcb3-b3479a1384eb/exec-19401a28-f22e-4cf6-8bbc-486124a4dd3b.png)
- [Wall Preview](/Users/itsuki/.codex/generated_images/01a160eb-7980-7272-bcb3-b3479a1384eb/exec-44b6317e-bd8e-4d0a-9c5b-ef502c2b726f.png)
- [Provenance](/Users/itsuki/.codex/generated_images/01a160eb-7980-7272-bcb3-b3479a1384eb/exec-ecdef0b3-31a1-4276-bcde-a02b9d4cd5c3.png)

| 確認点 | 参照・表示の比較と最終判断 |
|---|---|
| 配色 | #07090Eの背景、#F2F4F8の文字、#94A3B8の補足、#C5A880の細い罫線、コバルトブルーの主要導線を照合。作品の色は変更なし。 |
| 書体 | 作品名にCormorant Garamond、和文にShippori Mincho、操作・数値にInter / Noto Sans JP。名刺に通じるサンセリフのJAN STUDIOを保持。 |
| 構成 | 額装参考像＋取得パネルの2列、日英ステートメント、制作仕様、空間案内、法人案内、相談、来歴の順序を確認。スマホは一列。 |
| 画像 | 既存のConjureをそのまま使用。参考額装は簡素な黒枠とマット。実物未確定のため完成品の接写は作らず、合成である旨を明示。 |
| 余白と境界 | カードの乱立を避け、余白と細い罫線で区切る。公式掲載リストのスタイル未適用を修正し、各掲載先を罫線・賞名・区分に分けた。 |
| コピー | コンセプト内に生成された誤った大会名、未確認の制作年、追加の詩は採用せず、確認済み受賞歴とユーザー指定の英文に置換。用紙・額装・発送・交換保証は準備中。 |
| サイズ比較 | コンセプトの人・ソファ・用紙の比率は寸法と一致しなかったため、170cm=340単位、180cm=360単位、A4=42×59.4、A3=59.4×84のSVGへ修正。額装外寸を含めない。 |
| 状態と操作 | 画像3表示切替、A3選択、メニュー開閉/Escape、写真のSportsフィルター（17→5枚）、拡大と閉じるをCUAで操作。準備中の決済・フォームは無効。 |
| レスポンシブ | Chromeの実測390×844で主要ページを確認。全ページで横はみ出しなし。IAB実画面1280×720と、ページ全体の領域撮影を照合。 |

Above-the-fold copy diff：大会名・賞・エディション数・価格・A4/A3・Acquire this Edition・Wall Previewを実装と照合。生成案の架空コピーは原文と確定事実へ置換した意図的差分。Selected Works / Editionsは指示書の許容語を使用。SNS・シェア・一般的なEC表現は公開ページに配置していない。

ネイティブ寸法の確認：ChromeのCSS viewportは1536×1024で横はみ出しなし。ただしChromeのスクリーンショットが1536×851の部分キャプチャとして返り、右側に空白を含んだため、完全なネイティブ比較画像としては不採用。実表示の比較はIABの1280px幅の撮影で行った。390×844のスクリーンショットは指定寸法で取得できている。画面幅の一時設定は解除済み。

残る意図的差分は、正しい作品・受賞情報、未確定事項の準備中表示、実寸比率、元画像を守るための参考画像の分離。これらを反映した実装とコンセプトの配色・書体・余白・画像・操作を照合した。画像の未読込状態を完成画像と取り違えないよう、実際にスクロールして遅延読込を確認してから撮影し直した。

## 検証結果

- `npm test`：23件通過。実SQLiteを使う台帳の同時確保、段階価格、共有5部、AP除外、再送、通信断復旧、Webhook署名・重複・順不同、未入金銀行振込、送料未選択と入金後総額の照合、Stripeの最短期限に通信時間を加えた保持、非公開画像・期限削除、管理アプリのCSRF・プレビュー分離を確認。
- Stripe APIはモックを使用。Stripe実アカウントでのカード・銀行振込の実決済は未実施。
- 公開URL16件が200 / 正規canonical / h1が1件 / SNSなし。準備中のOffer・InStockなし。サイトマップ16件。
- 旧awards・shop-info・contact・servicesの301、journalの302を確認。
- Collectorはnoindex / no-store / no-referrer。管理APIは401、content/shop.jsonは404。
- 写真17枚 / 全21枚の台帳のSHA-256は変更なし。元画像・台帳・秘密情報はdistに含めない。

## 証拠画像と運営

- [公開Conjure画面](/Users/itsuki/ポートフォリオサイト/docs/qa/conjure-live.png)
- [モバイルのサイズ・価格表示](/Users/itsuki/ポートフォリオサイト/docs/qa/conjure-mobile.png)
- [寸法比較](/Users/itsuki/ポートフォリオサイト/docs/qa/spatial-live.png)
- [公式掲載先](/Users/itsuki/ポートフォリオサイト/docs/qa/provenance-live.png)
- [HTTP確認](/Users/itsuki/ポートフォリオサイト/docs/qa/production-check.json)
- [運営ガイド](/Users/itsuki/ポートフォリオサイト/docs/edition-operations.md)

組み込みImageGenで新規生成した本番アセット：[private-viewing-room.webp](/Users/itsuki/ポートフォリオサイト/assets/img/private-viewing-room.webp)。制作指示は「文字・人物・作品・額を置かず、上部に広く空いたチャコールの壁、低いソファ、左の枝、右の石のサイドテーブル、柔らかな暖色光を持つフォトリアルな暗いラウンジ」。実際の作品をHTML/CSSで重ねる。fallback CLIは使用していない。

この確認記録・証拠画像は公開用distに含めない。

最終デプロイ： https://bee2a37d.janstudio-portfolio.pages.dev （本番ドメイン https://janstudio.app ）。最終デプロイ後のHTTP確認でも、公開16ページ、準備中の決済・フォーム、保護された管理API、正規URL転送を確認した。

ローカル専用のAPI試験サーバーでも取得導線をCUAから検証。98,000円 / #1の申込みを409競合として返した後、135,000円 / #3へ画面が更新され、同意チェックが外れることを確認。再同意なしでは送信せず、同意後に同じお手続きIDで新価格・番号を再送した。送信は2回、Stripe呼出しは0回。現在のエディション番号も価格に併記するよう整えた。試験サーバー・試験タブは終了済みで、本番に架空の受付状態は持ち込んでいない。
