import fs from 'node:fs/promises';
import { esc } from './catalog.mjs';
import { head, footer } from './render-gallery.mjs';

const origin = 'https://janstudio.app';

export async function readJanMonitor() {
  const product = JSON.parse(await fs.readFile(new URL('../content/jan-monitor.json', import.meta.url), 'utf8'));
  if (product.storeUrl) {
    const url = new URL(product.storeUrl);
    if (url.protocol !== 'https:' || url.hostname !== 'play.google.com' || url.pathname !== '/store/apps/details' || !url.searchParams.get('id') || url.username || url.password) {
      throw new Error('JAN MonitorのstoreUrlには正式なGoogle Playの商品URLを指定してください。');
    }
  }
  if (product.price.currency !== 'JPY' || !Number.isSafeInteger(product.price.amount) || product.price.amount < 0) throw new Error('JAN Monitorの価格は日本円の整数で指定してください。');
  product.price.label = `${product.price.qualifier} ${product.price.amount.toLocaleString('ja-JP')}円（${product.price.note}）`;
  return product;
}

export function janMonitorPage(product) {
  const p = product;
  const mail = `mailto:${p.contactEmail}?subject=${encodeURIComponent(p.name + 'について')}`;
  const inquiry = `<a class="button secondary" href="${esc(mail)}">${esc(p.name)}について問い合わせる <span aria-hidden="true">↗</span></a>`;
  const store = p.storeUrl ? `<a class="button primary monitor-store" href="${esc(p.storeUrl)}">Google Playで${esc(p.name)}を見る <span aria-hidden="true">↗</span></a>` : '';
  const shot = (key, caption) => {
    const i = p.images[key];
    const labels = { storage: '保存先選択', settings: '録画と保存の設定', connection: '接続案内' };
    return `<figure class="monitor-shot"><img src="${esc(i.url)}" alt="${esc(i.alt)}" width="${i.width}" height="${i.height}" loading="lazy" decoding="async"><figcaption>${caption}</figcaption><a class="monitor-shot-link" href="${esc(i.url)}" target="_blank" rel="noopener">${labels[key]}の画面を拡大して見る <span>（別タブ）↗</span></a></figure>`;
  };
  const structured = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', '@id': `${origin}${p.route}`, url: `${origin}${p.route}`, name: `${p.name} — ${p.tagline}`, description: p.description, mainEntity: { '@id': `${origin}${p.route}#software` }, breadcrumb: { '@id': `${origin}${p.route}#breadcrumb` } },
    { '@type': 'SoftwareApplication', '@id': `${origin}${p.route}#software`, name: p.name, description: p.description, applicationCategory: 'MultimediaApplication', operatingSystem: p.operatingSystem, softwareRequirements: p.requirements, url: `${origin}${p.route}`, image: `${origin}${p.images.feature.url}`, publisher: { '@id': `${origin}/#organization` }, inLanguage: 'ja' },
    { '@type': 'BreadcrumbList', '@id': `${origin}${p.route}#breadcrumb`, itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'JAN STUDIO', item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: 'Apps', item: `${origin}/apps` },
      { '@type': 'ListItem', position: 3, name: p.name, item: `${origin}${p.route}` }
    ] }
  ] };
  const pageHead = head(`${p.name} — ${p.tagline}`, p.description, p.route, p.images.feature, structured)
    .replace('</head>', '<link rel="stylesheet" href="/assets/css/jan-monitor.css?v=1"></head>');
  return `${pageHead}<main id="main" class="monitor-page">
<nav class="breadcrumb" aria-label="パンくず"><a href="/">JAN STUDIO</a><span aria-hidden="true">/</span><a href="/apps">Apps</a><span aria-hidden="true">/</span><span aria-current="page">${esc(p.name)}</span></nav>
<section class="monitor-hero" aria-labelledby="monitor-title">
  <div class="monitor-hero-heading"><p class="eyebrow">${esc(p.developer)} / A tool for photographers</p><div class="monitor-identity"><img src="${esc(p.images.icon.url)}" alt="" width="512" height="512"><span>${esc(p.name)}</span></div><h1 id="monitor-title">${esc(p.tagline).replace('、', '、<br>')}</h1><p class="monitor-english" lang="en">Keep the moments behind the photograph.</p></div>
  <div class="monitor-hero-media"><figure><img src="${esc(p.images.feature.url)}" alt="${esc(p.images.feature.alt)}" width="${p.images.feature.width}" height="${p.images.feature.height}" fetchpriority="high" decoding="async"><figcaption>${esc(p.name)} / ${esc(p.platform)} camera monitor &amp; recorder</figcaption></figure><p class="monitor-state">${esc(p.status.label)}</p><p class="monitor-price">${esc(p.price.label)}</p>${store}<a class="text-link" href="#record">できることを見る <span aria-hidden="true">↓</span></a></div>
  <div class="monitor-introduction"><p class="eyebrow">From the field</p><div><p class="monitor-lead">写真はカメラに、<br>撮影の流れはスマートフォンに。</p><p>${esc(p.name)}は、カメラの映像をAndroidに映し、撮影中の画面を記録できるモニターアプリ。写真家が撮影現場で欲しかった機能を、ひとつの道具にまとめました。</p><p>一枚を撮るまでに、何を見て、どう構図を探していたか。写真に写った瞬間だけでなく、その前後の時間も残して、撮影を振り返るために。</p></div></div>
</section>
<section class="monitor-features" aria-labelledby="features-title">
  <div class="monitor-section-heading"><p class="eyebrow">01 / In the field</p><h2 id="features-title">撮ることの、そばに。</h2></div>
  <article class="monitor-feature" id="record"><div class="monitor-feature-copy"><p class="monitor-number">01 <span>Keep the process</span></p><h3>撮影中の画面を、<br>そのまま記録する。</h3><p>カメラから届く映像をモニターしながら、最大フルHD／30fpsのMP4動画として保存。写真はカメラ側のカードへ、カメラに見えていた景色はAndroidへ。それぞれの場所に、撮影の記録を残せます。</p><p>録画画質は容量優先・標準・高画質から。約3GBごとにファイルを自動分割し、長押し停止で録画中の誤操作も防げます。</p><p class="monitor-note">録画解像度・フレームレート・遅延は接続する機器と端末によって異なります。</p></div><div class="monitor-record-diagram" role="img" aria-label="カメラで撮った写真はカメラ側のカードへ。カメラの出力映像はUVCキャプチャーを経由してAndroidにMP4動画として保存します。"><p class="eyebrow">One shoot / Two records</p><div class="monitor-record-source">Camera<span>撮影する</span></div><div class="monitor-record-branches"><div><span class="monitor-record-path">写真 ↓</span><strong>Memory card</strong><span>一枚の写真を残す</span></div><div><span class="monitor-record-path">出力映像 → UVC →</span><strong>Android</strong><span>撮影の流れを残す / MP4</span></div></div><p>写真を残す。<br>その時間も、残しておく。</p><small>保存の流れを示す図解です。アプリの画面ではありません。</small></div></article>
  <article class="monitor-feature"><div class="monitor-feature-copy"><p class="monitor-number">02 <span>Choose where to save</span></p><h3>保存先を、<br>撮影に合わせて。</h3><p>本体ストレージにも、microSDにも。保存先を選んで直接記録できるので、撮影の長さや端末の空き容量に合わせて使えます。</p><p>保存した動画・写真は、アプリ内の一覧から再生・共有。撮影を終えたあとも、その場の流れをたどれます。</p><p class="monitor-note">microSD保存は、対応スロットとカードがある端末で利用できます。</p></div>${shot('storage', '保存先選択の実画面。本体ストレージ・microSDの選択と空き容量の確認。カメラ映像の表示例ではありません。')}</article>
  <article class="monitor-feature"><div class="monitor-feature-copy"><p class="monitor-number">03 <span>Keep the atmosphere</span></p><h3>現場の音も、<br>記録の一部に。</h3><p>Android端末の内蔵マイクで、周囲の音や撮影中の会話を映像と一緒に。音のいらない場面では、マイクをOFFにして無音で録画できます。</p><p>マイク音量メーターと録画時間、分割番号を画面で確認。いま残している記録を、手元で確かめられます。</p><p class="monitor-note">録音にはAndroid端末の内蔵マイクを使用します。</p></div>${shot('settings', '録画と保存の設定の実画面。画質・端末内蔵マイク・誤操作防止を設定できます。録画中の画面ではありません。')}</article>
</section>
<section class="monitor-tools monitor-split" aria-labelledby="tools-title"><div class="monitor-section-heading"><p class="eyebrow">02 / Small details</p><h2 id="tools-title">現場で使うための、<br>小さな工夫。</h2></div><dl class="monitor-rows"><div><dt>見え方を整える</dt><dd>グリッド、左右反転、表示範囲の切り替え、静止表示で、モニターを見やすく。表示補助は録画やJPEGには重なりません。</dd></div><div><dt>一場面を持ち帰る</dt><dd>受信映像の1フレームをJPEGで保存。カメラ側で撮影する写真とは別に、モニターで見ていた一場面を残せます。</dd></div><div><dt>つながりを確かめる</dt><dd>USB接続と端末の診断で、使用環境を確認できます。</dd></div></dl></section>
<section class="monitor-connection" id="connection" aria-labelledby="connection-title"><div class="monitor-section-heading"><p class="eyebrow">03 / Connection</p><h2 id="connection-title">カメラから、手元の画面へ。</h2><p>カメラのHDMI出力を、UVC対応USBキャプチャーを通してAndroid端末へ。</p></div><ol class="monitor-connection-flow" aria-label="基本の接続順"><li><span>01 / Output</span><h3>カメラ</h3><p>HDMI出力</p></li><li><span>02 / Capture</span><h3>USBキャプチャー</h3><p>UVC対応機器</p></li><li><span>03 / Monitor &amp; record</span><h3>Android端末</h3><p>${esc(p.name)}</p></li></ol><div class="monitor-connection-detail"><div><p>${esc(p.requirements)}</p><p>必要に応じてUSB-C OTG変換や、対応する給電付きハブを使用します。キャプチャー機器やケーブルは別途必要です。</p><p class="monitor-note">すべてのAndroid端末・カメラでの動作を保証するものではありません。カメラ・キャプチャー機器・端末の組み合わせにより、利用できる機能や映像の状態が異なります。</p></div>${shot('connection', 'アプリ内の接続案内の実画面。接続手順を確認できます。カメラ映像の表示例ではありません。')}</div></section>
<section class="monitor-faq monitor-split" aria-labelledby="faq-title"><div class="monitor-section-heading"><p class="eyebrow">04 / Questions</p><h2 id="faq-title">使う前に、知っておきたいこと。</h2></div><div class="monitor-questions">
<details><summary>どのAndroid端末・カメラで使えますか？</summary><p>${esc(p.requirements)} カメラのHDMI出力が必要です。録画解像度・フレームレート・遅延は機器と端末によって異なり、すべての組み合わせでの動作を保証するものではありません。</p></details>
<details><summary>カメラで撮った写真はどこに保存されますか？</summary><p>写真はカメラ側のカードへ保存します。このアプリが記録するのはカメラの出力映像です。JPEG保存も受信映像の1フレームであり、カメラ側の写真データとは異なります。</p></details>
<details><summary>音声はどこから録音しますか？</summary><p>Android端末の内蔵マイクを使用します。カメラ側のマイクやHDMI音声を録音する機能ではありません。マイクをOFFにすると、無音の動画を保存します。</p></details>
<details><summary>別のアプリを開いても録画できますか？</summary><p>アプリの画面を離れると録画を終了し、保存します。撮影中はこのアプリの画面を開いたまま使用してください。</p></details>
<details><summary>グリッドやカメラの表示情報も録画されますか？</summary><p>アプリのグリッドなどの表示補助はモニター用で、録画やJPEGには重なりません。カメラ側から出力される表示情報やシャッター時の暗転などは、カメラのHDMI出力設定によって変わります。</p></details>
<details><summary>いつ、どこで購入できますか？</summary><p>${esc(p.status.label)}です。${esc(p.price.label)}。${p.storeUrl ? '公開情報は、このページのGoogle Playへのリンクからご確認いただけます。' : '公開時期が決まり次第、このページでご案内します。'}</p></details>
</div></section>
<section class="monitor-product monitor-split" aria-labelledby="product-title"><div class="monitor-section-heading"><p class="eyebrow">05 / Product information</p><h2 id="product-title">${esc(p.name)}</h2><p>撮影する人の視点から。<br>次の現場で使う道具を、${esc(p.developer)}から。</p></div><div><dl class="monitor-rows"><div><dt>開発</dt><dd>${esc(p.developer)}</dd></div><div><dt>対応環境</dt><dd>${esc(p.requirements)}</dd></div><div><dt>${esc(p.price.qualifier)}</dt><dd>${p.price.amount.toLocaleString('ja-JP')}円（${esc(p.price.note)}）</dd></div><div><dt>公開状況</dt><dd class="monitor-state">${esc(p.status.label)}</dd></div></dl>${store}<div class="monitor-inquiry">${inquiry}<a class="monitor-email" href="${esc(mail)}">${esc(p.contactEmail)}</a></div></div></section>
<nav class="monitor-back" aria-label="アプリ一覧へ"><a class="text-link" href="/apps">Apps一覧へ戻る <span aria-hidden="true">↗</span></a></nav>
</main>${footer(p.route)}</body></html>`;
}
