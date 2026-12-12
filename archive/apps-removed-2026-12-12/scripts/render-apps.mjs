import { esc } from './catalog.mjs';
import { head, footer } from './render-gallery.mjs';

const route = '/apps';
const origin = 'https://janstudio.app';
const description = '撮影の時間を残すJAN Monitorと、音をライブの映像に変えるPULSEDECK Studio。JAN STUDIOが制作する、表現の現場のためのアプリをご紹介します。';

export function appsPage(product) {
  const image = product.images.feature;
  const structured = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${origin}${route}`,
    url: `${origin}${route}`,
    name: 'Apps — JAN STUDIOのアプリ',
    description,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: product.name, url: `${origin}${product.route}` },
        { '@type': 'ListItem', position: 2, name: 'PULSEDECK Studio', url: `${origin}/apps/pulsedeck` }
      ]
    }
  };
  const pageHead = head('Apps — 表現の現場から生まれた道具', description, route, image, structured)
    .replace('</head>', '<link rel="stylesheet" href="/assets/css/apps.css?v=1"></head>');

  return `${pageHead}<main id="main" class="apps-page">
<nav class="breadcrumb" aria-label="パンくず"><a href="/">JAN STUDIO</a><span aria-hidden="true">/</span><span aria-current="page">Apps</span></nav>
<section class="apps-introduction" aria-labelledby="apps-title">
  <div><p class="eyebrow">JAN STUDIO / Tools for expression</p><h1 id="apps-title">Apps<span>表現の現場から、生まれた道具。</span></h1></div>
  <p>写真を撮る時間。音楽の流れる空間。<br>その場で使いたかった機能を、ひとつずつ。<br>JAN STUDIOが制作するアプリをご紹介します。</p>
</section>
<section class="apps-list" aria-label="JAN STUDIOのアプリ一覧">
  <article class="apps-card" aria-labelledby="jan-monitor-card-title">
    <div class="apps-card-copy">
      <p class="eyebrow">01 / Android · Camera monitor &amp; recorder</p>
      <div class="apps-product-name"><img class="apps-icon" src="${esc(product.images.icon.url)}" alt="" width="${product.images.icon.width}" height="${product.images.icon.height}" decoding="async"><h2 id="jan-monitor-card-title">${esc(product.name)}</h2></div>
      <p class="apps-tagline">${esc(product.tagline)}</p>
      <p class="apps-description">カメラの映像をAndroidに映し、撮影中の画面を記録。写真はカメラに、撮影の流れはスマートフォンに。写真家が撮影現場のために作った、モニター・レコーダーです。</p>
      <div class="apps-card-facts"><p class="apps-status">${esc(product.status.label)}</p><p>${esc(product.price.label)}</p></div>
      <a class="text-link apps-detail-link" href="${esc(product.route)}">${esc(product.name)}の紹介を見る <span aria-hidden="true">↗</span></a>
    </div>
    <a class="apps-card-visual apps-card-visual-monitor" href="${esc(product.route)}" aria-label="${esc(product.name)}の紹介ページへ"><img src="${esc(image.url)}" alt="${esc(image.alt)}" width="${image.width}" height="${image.height}" fetchpriority="high" decoding="async"></a>
  </article>
  <article class="apps-card" aria-labelledby="pulsedeck-card-title">
    <div class="apps-card-copy">
      <p class="eyebrow">02 / Mac · VJ application</p>
      <h2 id="pulsedeck-card-title">PULSEDECK <span>Studio</span></h2>
      <p class="apps-tagline">音を、ライブの映像へ。</p>
      <p class="apps-description">Macに取り込んだ音に反応して映像を作るVJアプリ。46種類のビジュアルに、動画やロゴ、イベント名を重ねて。音楽のある空間に、もうひとつの表現を届けます。</p>
      <div class="apps-card-facts"><p class="apps-status">公開準備中</p></div>
      <a class="text-link apps-detail-link" href="/apps/pulsedeck">PULSEDECK Studioの紹介を見る <span aria-hidden="true">↗</span></a>
    </div>
    <a class="apps-card-visual" href="/apps/pulsedeck" aria-label="PULSEDECK Studioの紹介ページへ"><img src="/assets/apps/pulsedeck/hero.webp" alt="PULSEDECK Studioの実際のビジュアルエンジンによる映像出力" width="1600" height="900" loading="lazy" decoding="async"></a>
  </article>
</section>
</main>${footer(route)}</body></html>`;
}
