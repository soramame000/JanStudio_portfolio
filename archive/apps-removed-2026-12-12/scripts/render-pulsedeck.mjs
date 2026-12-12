import { head, footer } from './render-gallery.mjs';

const route = '/apps/pulsedeck';
const origin = 'https://janstudio.app';
const assets = '/assets/apps/pulsedeck';
const contact = `mailto:contact@janstudio.app?subject=${encodeURIComponent('PULSEDECK Studioについて')}`;
const description = '音を、ライブの映像へ。PULSEDECK StudioはMac向けの音に反応するVJアプリ。46種類のビジュアル、ShazamKitによる曲名認識、手持ち素材の重ね合わせで、会場に映像演出を。現在は公開準備中です。';
const image = { url: `${assets}/hero.webp`, width: 1600, height: 900, alt: 'PULSEDECK Studioの実際のビジュアルエンジンによる映像出力' };
const inquiry = () => `<a class="button secondary pulse-inquiry" href="${contact}">商品について問い合わせる <span aria-hidden="true">↗</span></a>`;
const shot = (file, alt, caption) => `<figure class="pulse-shot"><img src="${assets}/${file}.webp" alt="${alt}" width="1600" height="900" loading="lazy" decoding="async"><figcaption>${caption}</figcaption></figure>`;

export function pulsedeckPage() {
  const structured = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', '@id': `${origin}${route}`, url: `${origin}${route}`, name: 'PULSEDECK Studio — 音を、ライブの映像へ。', description, about: { '@id': `${origin}${route}#software` }, mainEntity: { '@id': `${origin}${route}#software` }, breadcrumb: { '@id': `${origin}${route}#breadcrumb` } },
    { '@type': 'SoftwareApplication', '@id': `${origin}${route}#software`, name: 'PULSEDECK Studio', applicationCategory: 'MultimediaApplication', operatingSystem: 'macOS', description, url: `${origin}${route}`, image: `${origin}${image.url}`, publisher: { '@id': `${origin}/#organization` }, inLanguage: 'ja' },
    { '@type': 'BreadcrumbList', '@id': `${origin}${route}#breadcrumb`, itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'JAN STUDIO', item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: 'PULSEDECK Studio', item: `${origin}${route}` }
    ] }
  ] };
  const pageHead = head('PULSEDECK Studio — Mac向けVJアプリ｜音を、ライブの映像へ。', description, route, image, structured)
    .replace('</head>', '<link rel="stylesheet" href="/assets/css/pulsedeck.css?v=1"><script src="/assets/js/pulsedeck.js?v=1" defer></script></head>');
  return `${pageHead}<main id="main" class="pulse-page">
<nav class="breadcrumb" aria-label="パンくず"><a href="/">JAN STUDIO</a><span aria-hidden="true">/</span><a href="/apps">Apps</a><span aria-hidden="true">/</span><span aria-current="page">PULSEDECK Studio</span></nav>
<section class="pulse-hero" aria-labelledby="pulse-title">
  <div class="pulse-hero-copy"><div><p class="eyebrow">JAN STUDIO / Apps for Mac</p><h1 id="pulse-title">PULSEDECK <span>Studio</span></h1><p class="pulse-tagline">音を、<br>ライブの映像へ。</p><p class="pulse-english" lang="en">Turn sound into motion.</p></div>
  <div class="pulse-hero-intro"><p class="pulse-state"><span>Mac向け VJアプリ</span><span>公開準備中</span></p><p>DJブースから、フロアへ。<br>音楽のある空間に、もうひとつの表現を。</p><p class="pulse-description">Macに取り込んだ音に反応して映像を作るVJアプリです。46種類のビジュアルに、手持ちの動画やロゴ、イベント名を重ねて、外部ディスプレイやプロジェクターへ。ShazamKitで曲名を認識し、映像に表示できます。</p>${inquiry()}<a class="pulse-anchor" href="#possibilities">できることを見る <span aria-hidden="true">↓</span></a></div></div>
  <figure class="pulse-reel" data-pulse-reel><div class="pulse-reel-frame"><video width="1600" height="900" controls muted playsinline loop preload="none" poster="${assets}/hero.webp" aria-label="PULSEDECK Studioのビジュアル紹介映像。無音です。" aria-describedby="reel-caption"><source src="${assets}/hero.webm" type="video/webm"><p>映像を再生できない場合も、以下の画像と説明をご覧いただけます。</p></video><span class="pulse-reel-label" aria-hidden="true">PULSEDECK Studio / Visual output</span></div><div class="pulse-reel-meta"><figcaption id="reel-caption">実際のビジュアル出力から作成した紹介映像・無音。<br>Web上の紹介映像です。アプリ内のDEMO操作とは異なります。</figcaption><button class="pulse-play" type="button" data-pulse-play aria-pressed="false" hidden><span data-play-label>映像を再生</span><span aria-hidden="true" data-play-icon>▷</span></button></div><p class="pulse-media-status" data-pulse-media-status role="status"></p></figure>
  <div class="pulse-facts" aria-label="主な特徴"><p><strong>46</strong><span>音に反応するビジュアル</span></p><p><strong><a href="#music-id">ShazamKit</a></strong><span>曲名を認識して、映像へ</span></p><p><strong>To the floor.</strong><span>Macから会場の画面へ</span></p></div>
</section>
<section class="pulse-possibilities" id="possibilities" aria-labelledby="possibilities-title">
  <div class="pulse-section-heading"><p class="eyebrow">01 / Possibilities</p><h2 id="possibilities-title">音と空間を、つなぐ。</h2><p>小さなDJイベントにも、音楽の流れるラウンジにも。<br>その場の音と、あなたの素材から映像を組み立てます。</p></div>
  <article class="pulse-feature"><div class="pulse-feature-copy"><p class="pulse-number">01 <span>Sound into visuals</span></p><h3>音が変わる。<br>映像が動く。</h3><p>音量や周波数、ビートに反応する46種類のビジュアル。音の変化を、色や形の動きとして空間へ広げます。</p><p>AUTOで自動切替。ここで景色を変えたいときはNEXTでクロスフェードし、映像を引きたいときはBLACKOUTで暗転できます。</p><p class="pulse-feature-note">音に合わせる / 自動で切り替える / 必要なときに暗転</p></div>${shot('hero', '青やピンクの光と幾何学模様を描く、PULSEDECK Studioのビジュアル出力', '音源を使わず撮影した、実際のビジュアル出力。')}</article>
  <article class="pulse-feature pulse-feature-reverse"><div class="pulse-feature-copy"><p class="pulse-number">02 <span>Make it your event</span></p><h3>いつもの音に、<br>あなたらしい景色を。</h3><p>手持ちのMP4／WebM動画に、イベント名、DJ名、ロゴ、フライヤーを重ねて。イベントの顔となる素材を、動く映像のなかに置けます。</p><p>イベント表示やロゴのプリセットを保存すれば、次の開催でも設定を呼び出せます。</p><p class="pulse-feature-note">素材はご自身で用意します。動画の再生可否はコーデックにも依存し、再起動後は再読込みが必要です。</p></div>${shot('event', '実際のビジュアルに例示用のイベント名とDJ名を重ねた表示', 'イベント名・DJ名を重ねた実際の表示例。名称は説明用です。')}</article>
  <article class="pulse-feature"><div class="pulse-feature-copy"><p class="pulse-number">03 <span>Beyond your Mac</span></p><h3>操作は手元に。<br>映像は、会場へ。</h3><p>操作画面とは別の出力ウィンドウを、外部ディスプレイやプロジェクターに表示。手元で演出を切り替えながら、会場には映像を届けられます。</p><p>出力の表示領域も調整可能。会場の画面に合わせて、映像の収まりを整えます。</p><p class="pulse-feature-note">対応するディスプレイ・接続機器が必要です。</p></div>${shot('output', '独立した出力ウィンドウに映像を表示する、PULSEDECK Studioの出力例', '会場用の映像出力例。実際のエンジンによる出力で、会場設置の写真ではありません。')}</article>
</section>
<section class="pulse-details pulse-recognition" id="music-id" aria-labelledby="music-id-title"><div class="pulse-section-heading"><p class="eyebrow">02 / Music recognition</p><h2 id="music-id-title">流れる一曲を、<br>映像のなかに。</h2></div><div class="pulse-recognition-copy"><h3>ShazamKitで、曲名を認識。</h3><p>Macに取り込んだ音から曲名・アーティスト名を認識し、映像に表示。流れている一曲を、その場にいる人へ伝えられます。</p><p>認識用のAPIキーやサービスのアカウント設定は不要です。Shazamで認識した曲は、Apple Musicへのリンクから確認できます。曲名の手動入力にも対応します。</p><p class="pulse-recognition-conditions">Shazam認識にはインターネット接続が必要です。楽曲や接続状況によって認識できない場合があります。</p></div></section>
<section class="pulse-start" aria-labelledby="start-title"><div class="pulse-section-heading"><p class="eyebrow">03 / Getting started</p><h2 id="start-title">音を取り込んだら、<br>そこがはじまり。</h2></div><ol class="pulse-steps"><li><span>01</span><h3>音を取り込む</h3><p>マイク・ライン入力や、対応するシステム音声を選択。入力にはmacOSの許可が必要です。</p></li><li><span>02</span><h3>演出を選ぶ</h3><p>ビジュアルを選び、色や動きを調整。動画やイベント名を重ねて、空間に合う演出へ。</p></li><li><span>03</span><h3>外部画面に映す</h3><p>専用の出力ウィンドウを開き、接続したディスプレイやプロジェクターへ表示します。</p></li></ol><div class="pulse-demo-note"><p class="eyebrow">Try it in the app</p><h3>音源がなくても、DEMOで。</h3><p>アプリ内のDEMOでは、音源なしで演出を確認できます。機材をつなぐ前に、ビジュアルの雰囲気や操作を試せます。このページの紹介映像とは別の、アプリ内の確認機能です。</p></div></section>
<section class="pulse-details" aria-labelledby="details-title"><div class="pulse-section-heading"><p class="eyebrow">04 / Fine tuning</p><h2 id="details-title">空間に合わせて、整える。</h2></div><dl class="pulse-detail-rows"><div><dt>光・動き・色</dt><dd>光の強さ、動きの量、色合いを調整。会場の明るさやイベントの雰囲気に合わせられます。</dd></div><div><dt>曲名の表示</dt><dd>ShazamKitで認識した曲名・アーティスト名を表示。手動入力で表示内容を指定することもできます。</dd></div><div><dt>Macのために</dt><dd>現在の配布候補はmacOS 13以降・Apple Silicon向けです。正式な動作要件は公開時にご案内します。</dd></div></dl></section>
<section class="pulse-faq" aria-labelledby="faq-title"><div class="pulse-section-heading"><p class="eyebrow">05 / Questions</p><h2 id="faq-title">よくあるご質問</h2></div><div class="pulse-questions">
<details><summary>音楽を再生するアプリですか？</summary><p>楽曲の音声は再生しません。Macに取り込んだ音を、映像演出に利用するアプリです。</p></details>
<details><summary>動画や音楽素材は付属しますか？</summary><p>音楽・動画素材は付属しません。46種類のビジュアルを収録しており、動画・画像・音源などを持ち込む場合は、使用できる権利をお持ちの素材をご利用ください。</p></details>
<details><summary>外部画面に映せますか？</summary><p>専用の出力ウィンドウを使い、外部ディスプレイやプロジェクターへ表示できます。対応するディスプレイや接続機器が必要です。</p></details>
<details><summary>Shazamによる曲名認識は使えますか？</summary><p>ShazamKitによる曲名認識に対応しています。認識用のAPIキーやサービスのアカウント設定は不要です。インターネット接続が必要で、楽曲や接続状況によって認識できない場合があります。</p></details>
<details><summary>いつ購入できますか？</summary><p>現在は公開準備中です。価格・公開時期・購入先は未確定です。準備が整い次第、このページでご案内します。商品については、下の窓口からお問い合わせいただけます。</p></details>
</div></section>
<section class="pulse-contact" aria-labelledby="contact-title"><div><p class="eyebrow">PULSEDECK Studio / Coming soon</p><h2 id="contact-title">次のイベントに、<br>動く光を。</h2><p>現在は公開準備中です。<br>利用シーンや機能についてのご質問を承ります。</p></div><div>${inquiry()}<a class="pulse-email" href="${contact}">contact@janstudio.app</a><p class="pulse-contact-note">メールアプリが開きます。自動送信は行いません。</p></div></section>
</main>${footer(route)}</body></html>`;
}
