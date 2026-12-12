# PULSEDECK Studio 商品ページ用素材

2026-11-08制作。生成AI画像・架空のアプリUI・認識結果の合成は使用していません。商品リポジトリ `/Users/itsuki/AUTOVJCLUB_pakuri` は読み取りのみ。HTML・バンドル・撮影スクリプトは `/private/tmp/pulsedeck-site-capture/` に置いて撮影しました。

| ファイル | 寸法 | 出典・撮影条件 |
| --- | --- | --- |
| `hero.webp` | 1600 × 900 | 商品の `src/visuals/VisualEngine.ts` と依存モジュールをそのまま一時バンドルし、FESTIVALをCanvas出力した実エンジンの静止画。 |
| `hero.webm` | 1600 × 900 | 同じ実エンジン出力をCanvas `captureStream(30)` / `MediaRecorder` VP9で10秒録画。映像トラックのみで音声トラックなし。 |
| `event.webp` | 1600 × 900 | 実エンジンVEILに、実際の `src/components/BrandingOverlay.tsx` / `src/branding/branding.css` を表示して撮影。event / minimal / center、textSize=4.2。「PULSE NIGHT」「DJ STUDIO」は例示用のイベント・DJ名。 |
| `output.webp` | 1280 × 720 | 既存の実出力窓DEMOキャプチャ `/private/tmp/pulsedeck-studio-output.png` をWebP変換。STUDIO DEMO / LOCAL VISUALSの例示表示。実会場や物理ディスプレイ接続の証拠ではない。 |
| `controls.webp` | 1600 × 1045 | 既存の実MacアプリDEMOキャプチャ `/private/tmp/pulsedeck-studio-mac.png` を幅1600pxに縮小しWebP変換。個人情報・パスはなし。曲名欄はソースの初期値MIDNIGHT SIGNAL / NOVAであり、Shazam実認識の証拠として使わない。 |

実エンジン撮影の設定：intensity=0.68、motion=0.12、colorShift=0.46、bpm=null、blackout=false、sceneA=sceneB、mix=0。音源なしの固定テスト入力（low=.46 / mid=.40 / high=.34 / energy=.42 / beat=false）で描画し、楽曲は使用していません。イベント画像にも同じテスト入力を使用。映像エンジンの出力であり、MAS sandbox版の動作確認やマイク・システム音声入力を証明する素材ではありません。

動画は低いmotion、ビートなしの単一シーンを使い、シーン切替・暗転・ストロボ・グリッチを使用していません。サイト側は初期状態で静止画を表示し、明示的な再生・停止と `prefers-reduced-motion` に対応します。画面全体の点滅を抑えた紹介用映像で、実際のアプリDEMOモードの操作体験とは区別します。

最終動画のChrome連続再生を確認済み（9.97秒、1600 × 900）。0.5秒ごとの縮小フレームで平均輝度は26.99〜28.18 / 255、隣接サンプルの最大差は1.05 / 255未満。冒頭と終盤の画素差から実際に動くことも確認しました。この確認は正式な光過敏性検査ではありません。MediaRecorder WebMのシーク時はフレーム更新が遅れる場合があるため、確認にはシークではなく連続再生を使用しました。

WebPは画面内容を加筆せず、Sharpで形式変換（quality=90、controlsのみ88）したものです。色調補正・架空の認識表示・商品画面の描き足しは行っていません。元の撮影PNGは一時フォルダに保存。将来の差し替えも、同名ファイルと寸法・alt・ページのキャプションを合わせて更新してください。

このREADMEは出典管理用で、公開用distにはコピーしません。

撮影時の参照ファイルSHA-256：

- `src/visuals/VisualEngine.ts`: `a6bfdcbd93f3b730ca06624b43d9adb1996d5737443235a78d7c58d6bc389587`
- `src/components/BrandingOverlay.tsx`: `db2bc9575fa7746ce769469fe175addce7c2dfa5e218cc3f85a0b1fdc193569b`
- `shared/scenes.json`: `c923b4c485129d1df8eae7e8016e7ad7a2e702b683d96692e069e8a076b6a419`
- 元の出力窓PNG: `a48e07d0d08af901759d1adf89d4ffc6f0b44178a9e4103e88fc44dd4f76c45f`
- 元の操作卓PNG: `8220e90dc0bbc272846b102c17a507c8dd63ea040ba26be034cae368ac4d75d1`
