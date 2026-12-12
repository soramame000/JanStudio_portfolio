import { esc } from "./catalog.mjs";
import { printOffers, yen } from "./commerce.mjs";

export function productMarkup(shop, work, works = []) {
  const offers = printOffers(shop, work);
  const first = offers[0];
  const workPricesSet = offers.every(offer => work.sale?.prices?.[offer.id] !== undefined);
  const editionsSet = offers.every(offer => work.sale?.editionLimits?.[offer.id] !== undefined);
  const description = (offer) => `用紙 ${offer.paperWidthMm} × ${offer.paperHeightMm} mm / 額装付き${offer.printCount > 1 ? ` / ${offer.printCount}額セット` : ""} / ${offer.editionText}`;
  const shipping = shop.shipping.amount === null ? "送料は販売開始前に確定します。" : shop.shipping.amount === 0 ? "国内送料込み。" : `国内送料 ${yen(shop.shipping.amount)}。`;
  const related = (work.relatedEditionIds || []).map(id => works.find(w => w.id === id)).filter(Boolean);
  const editionNote = related.length ? `<p class="collection-note">同じ写真を含む${work.images.length > 1 ? "単作品" : "組写真"}${related.map(w => `「${esc(w.title)}」`).join("・")}とは、別エディションとして販売する案です。限定数は共通ではありません。</p>` : "";
  return `<section class="print-product" aria-labelledby="print-heading"><h2 id="print-heading">この作品を迎える</h2>
${shop.status === "draft" ? `<p class="collection-note">${workPricesSet && editionsSet ? "販売準備中。価格とサイズ別の限定数は決定済みです。用紙・額装の詳細、配送条件を準備しています。" : workPricesSet ? "販売準備中 / 限定数・商品仕様は販売開始前の案です。" : "販売仕様案 / 価格・限定数は販売開始前の案です。"}</p>` : ""}${editionNote.replace("販売する案です", shop.status === "draft" ? "販売する案です" : "販売します")}
${work.sale?.signed || work.sale?.certificate ? `<p class="print-inclusions">${[work.sale.signed ? "作家サイン" : "", work.sale.certificate ? "作品証明書（COA）" : ""].filter(Boolean).join("・")}付き</p>` : ""}
${workPricesSet ? `<table class="print-comparison"><caption>額装プリントのサイズ別価格<span>税込・送料別 / 用紙サイズ</span></caption><thead><tr><th scope="col">サイズ</th><th scope="col">価格</th><th scope="col">限定数${editionsSet ? "" : "（案）"}</th></tr></thead><tbody>${offers.map(offer => `<tr><th scope="row">${esc(offer.label.split("・")[0])}<small>${offer.paperWidthMm} × ${offer.paperHeightMm} mm</small></th><td>${yen(offer.amount)}</td><td>${offer.editionLimit}${offer.printCount > 1 ? "組" : "部"}</td></tr>`).join("")}</tbody></table>` : ""}
<form data-print-purchase><label for="print-variant">サイズ・額装</label><select id="print-variant" name="variant">${offers.map((offer) => `<option value="${esc(offer.id)}" data-amount="${offer.amount}" data-url="${esc(offer.checkoutUrl)}" data-paper-width="${offer.paperWidthMm}" data-paper-height="${offer.paperHeightMm}" data-description="${esc(description(offer))}">${esc(offer.label)}${offer.printCount > 1 ? `・${offer.printCount}額セット` : ""}</option>`).join("")}</select><p aria-live="polite" aria-atomic="true"><strong data-print-price>${yen(first.amount)}</strong><span class="print-tax">税込${shop.shipping.amount === 0 ? "・送料込" : "・送料別"}</span></p><p data-print-details>${esc(description(first))}</p><button class="collection-button" type="submit" data-checkout ${first.checkoutUrl ? "" : "disabled"}>${first.checkoutUrl ? "購入手続きへ ↗" : "販売開始前"}</button><p class="collection-note">${first.checkoutUrl ? "配送先の入力とお支払いは、Stripeの決済画面で行います。" : "用紙・額装・配送条件と決済の準備が整い次第、販売を開始します。"}</p></form>
<details class="print-details"><summary>プリント・配送について</summary><p>用紙の寸法を表示しています。写真の縦横比を保ち、トリミングせずに配置します。額の外寸とは異なります。</p><p>${esc(shop.specification.paper || "用紙の種類は販売開始前に確定します。")}</p><p>${esc(shop.specification.frame || "額・マット・表面材の仕様は販売開始前に確定します。")}</p><p>${esc(shop.specification.dispatch || "発送目安は販売開始前に確定します。")}</p><p>${shipping}</p><p>限定数はサイズ別です。掲載している限定数は販売総数で、現在の残数ではありません。</p><a href="/shop-info">販売・配送・返品について ↗</a></details><a class="collection-text-link" href="/contact?type=print&amp;work=${work.id}">作品について問い合わせる ↗</a></section>`;
}

export function shopInfoPage(shop, head) {
  const value = (v) => esc(v || "販売開始前に確定します。");
  const shipping = shop.shipping.amount === null ? "販売開始前に確定します。" : shop.shipping.amount === 0 ? "国内送料込み" : `国内送料 ${yen(shop.shipping.amount)}（税込）`;
  const pairs = [["販売事業者", shop.seller.shopName], ["運営責任者", shop.seller.name], ["所在地", shop.status === "live" ? shop.seller.address : ""], ["電話番号", shop.status === "live" ? shop.seller.phone : ""], ["連絡先", shop.seller.email], ["販売価格", "作品ページに税込価格を表示します。限定数はサイズ別です。"], ["商品代金以外の料金", shipping], ["決済方法・支払時期", "Stripeの決済画面でお支払いいただきます。選べる決済方法は決済画面でご確認ください。"], ["商品仕様", [shop.specification.paper, shop.specification.frame].filter(Boolean).join("\n")], ["配送対象", "日本国内"], ["発送目安", shop.specification.dispatch], ["返品・交換・キャンセル", shop.seller.returns]];
  return `${head("販売・配送・返品について", "JAN STUDIOのプリント作品の販売条件、配送、返品について。", "/shop-info", null, { "@context": "https://schema.org", "@type": "WebPage", name: "販売・配送・返品について" })}<main id="main" class="exhibition-shell shop-info"><h1>Print information<span class="exhibition-dot">.</span></h1>${shop.status === "draft" ? '<p>販売準備中です。商品仕様・配送条件の確定と決済の設定後に販売を開始します。現在ご購入はできません。</p>' : '<p>特定商取引法に基づく表記</p>'}<dl>${pairs.map(([k,v]) => `<div><dt>${k}</dt><dd>${value(v)}</dd></div>`).join("")}</dl><a class="collection-text-link" href="/awards">受賞作品の展示へ戻る ↗</a></main><site-footer></site-footer></body></html>`;
}
