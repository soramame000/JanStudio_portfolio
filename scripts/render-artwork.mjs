import { esc } from "./catalog.mjs";
import { printOffers, yen } from "./commerce.mjs";

const paragraphs = text => String(text || "").split(/\n\s*\n/).filter(p => p.trim()).map(p => `<p>${esc(p)}</p>`).join("");

export function artworkStory(work) {
  const story = work.story;
  if (!story || ![story.statementJa, story.statementEn, story.backgroundJa].some(text => text?.trim())) return "";
  return `<section class="artwork-story" id="statement" aria-labelledby="statement-heading"><div><p class="collection-kicker">Artist’s statement</p><h2 id="statement-heading">${esc(story.headingJa || work.title)}</h2><div class="artwork-statement">${paragraphs(story.statementJa)}</div>${story.statementEn?.trim() ? `<details class="statement-english"><summary>Read in English</summary><div lang="en">${paragraphs(story.statementEn)}</div></details>` : ""}${story.sourceUrl ? `<p class="collection-note">公式掲載の作家ステートメントを日本語・英語で再構成。<br><a class="collection-text-link" href="${esc(story.sourceUrl)}" target="_blank" rel="noopener noreferrer">公式掲載の原文 ↗</a></p>` : ""}</div><div class="artwork-background"><h3>作品の背景</h3>${paragraphs(story.backgroundJa)}${story.backgroundSourceUrl ? `<a class="collection-text-link" href="${esc(story.backgroundSourceUrl)}" target="_blank" rel="noopener noreferrer">公式掲載の作家解説 ↗</a>` : ""}</div></section>`;
}

export function awardHighlights(awards) {
  const groups = new Map();
  for (const award of awards.filter(a => ["Gold", "Silver", "Nominee"].includes(a.rank))) {
    const key = `${award.name} ${award.year} ${award.rank}`;
    const existing = groups.get(key);
    if (existing) existing.count++;
    else groups.set(key, { ...award, count: 1 });
  }
  return `<ul class="award-highlights" aria-label="主な受賞・ノミネート">${[...groups.values()].map(a => `<li><span>${esc(a.name)} ${a.year}</span><strong>${esc(a.rank)}${a.count > 1 ? ` / ${a.count}部門` : ""}</strong></li>`).join("")}</ul>`;
}

export function artworkInSpace(shop, work) {
  if (work.id !== "conjure" || !work.story || work.images.length !== 1) return "";
  const offers = printOffers(shop, work);
  const first = offers[0];
  const image = work.images[0];
  return `<section class="artwork-space" id="in-your-space" aria-labelledby="space-heading"><figure><div class="display-room" role="img" aria-label="暗い壁面に${esc(work.title)}を飾ったサイズ比較用のイメージ"><div class="display-frame" data-room-frame style="--frame-width:${first.paperWidthMm / 10}%;--paper-ratio:${first.paperWidthMm} / ${first.paperHeightMm}"><div class="display-paper"><img src="${esc(image.url)}" alt="" width="${image.width}" height="${image.height}" loading="lazy" decoding="async" draggable="false"></div></div><div class="display-bench" aria-hidden="true"></div></div><figcaption>同じ壁面で用紙サイズの比率を比較するイメージです。額・マットの仕様、外寸、実物の色味を示すものではありません。</figcaption></figure><div class="artwork-space-copy"><p class="collection-kicker">In your space</p><h2 id="space-heading">青のある、静かな場所。</h2><p>日々を過ごす部屋に。人を迎える場所に。光と人影の間にある余白を、ひとつの作品として飾る。</p><div class="display-sizes" aria-label="展示イメージの用紙サイズ">${offers.map((offer, i) => `<button type="button" data-print-choice="${esc(offer.id)}" aria-pressed="${i === 0}">${esc(offer.label.split("・")[0])}</button>`).join("")}</div><p class="display-selection" data-display-selection>${esc(first.label)} / ${yen(first.amount)}（税込・送料別）</p><p class="collection-note">紙や額の質感は、試し刷りを経て決定します。サイン・COAのご案内は上の販売欄をご覧ください。</p><a class="collection-text-link" href="#print-heading">プリントの仕様・価格を見る ↑</a><div class="artwork-corporate"><h3>店舗・オフィスへの展示をご検討の方へ</h3><p>ホテル、サロン、オフィスなど、飾る場所に合わせたサイズのご相談も承ります。</p><a class="collection-text-link" href="/contact?type=print&amp;work=${esc(work.id)}">空間に合わせて相談する ↗</a></div></div></section>`;
}
