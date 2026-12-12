import { esc } from './catalog.mjs';
import { yen } from './commerce.mjs';

const sectionHeading = (number, english, japanese) => `<div class="section-title"><p class="eyebrow">${number} / ${english}</p><h2>${japanese}</h2></div>`;
const confirmedOr = (value, fallback) => value?.trim() ? esc(value) : fallback;

/** Public guide copy. Transaction conditions continue to come from shop. */
export function collectingContent(shop) {
  const limit = shop.edition.limit;
  const ap = shop.edition.artistProofs;
  const initialPrice = yen(shop.edition.tiers[0].amount);
  const shipping = shop.shipping.amount === null
    ? '送料は、受付開始前にご案内します。'
    : `国内送料は${yen(shop.shipping.amount)}です。`;
  const tiers = shop.edition.tiers.map(tier => `<li><span>Edition #${tier.from}${tier.to === tier.from ? '' : `–${tier.to}`}/${limit}<small>全サイズ共通</small></span><strong>${yen(tier.amount)}</strong></li>`).join('');
  const sizes = shop.variants.map(variant => `<div><dt>${esc(variant.label.replace('・額装', ''))}</dt><dd>${variant.paperWidthMm} × ${variant.paperHeightMm} mm<small>用紙の寸法です。写真を載せる範囲・余白・額装外寸とは異なります。</small></dd></div>`).join('');
  const questions = [
    [`限定${limit}部は、サイズごとの部数ですか？`, `いいえ。各作品の通常版は、すべての用紙サイズを合わせて${limit}部です。サイズを変えるたびに別の${limit}部を設ける設計ではありません。AP ${ap}部は作家保存用として区別します。`],
    ['APとは何ですか？', `APはArtist Proof、作家保存版を示す表記です。JAN STUDIOでは通常版${limit}部とAP ${ap}部を分け、APを通常の受付枠には含めません。限定数を見る際は、通常版とAPの両方をご確認ください。`],
    ['価格はどこで確認できますか？', '価格は公開していません。作品・サイズ・額装のご希望を伺ったうえで、個別にご案内します。Private Viewing &amp; Wall Previewからご相談ください。'],
    ['作家サインと作品証明書は付属しますか？', 'Conjureは作家サイン・作品証明書（COA）の付属が確定しています。他の作品は、それぞれの作品ページで内容をご確認ください。証明書の意匠、刻印、その他の同梱品を共通の確定仕様としてご案内する段階ではありません。'],
    ['用紙サイズが、そのまま額装後の大きさになりますか？', `なりません。額装後の外寸は、用紙に加えてマットやフレームの幅によって変わります。額装外寸は${confirmedOr(shop.specification.dimensions, '選定中です')}。壁面を測る際は、用紙寸法だけで設置できるかを判断せず、完成品の外寸と重量をご確認ください。`],
    ['現在、エディションを迎え入れることはできますか？', shop.status === 'live'
      ? '受付可能なエディションは各作品ページでご案内します。最新の番号・制作配送条件を確認してから、Acquire this Editionへお進みください。個別の確認はPrivate Viewing &amp; Wall Previewでご案内します。'
      : '現在は販売開始前の展示です。用紙・額装・送料・発送時期などの条件を確定してから、決済受付を開始します。作品のご検討についてはPrivate Viewing &amp; Wall Previewをご覧ください。ご相談だけでエディションの確保や決済が行われることはありません。']
  ];

  return `<div class="collecting-guide">
<p class="section-intro">ファインアート写真を迎えるときは、作品そのものへの関心と、実際に飾る場所の両方から考えてみてください。このガイドでは、JAN STUDIOの限定エディション、サイズ、サインと作品証明書、制作・配送条件の見方をご案内します。</p>
<nav class="guide-toc" aria-label="コレクションガイドの目次"><a class="text-link" href="#choose-a-work">作品を選ぶ</a> <a class="text-link" href="#edition-and-price">限定数</a> <a class="text-link" href="#print-and-frame-size">サイズ</a> <a class="text-link" href="#before-acquisition">制作・配送</a> <a class="text-link" href="#art-in-your-space">空間との関係</a> <a class="text-link" href="#collecting-questions">よくあるご質問</a></nav>

<section class="gallery-section" id="choose-a-work" aria-labelledby="choose-a-work-heading">
${sectionHeading('01', 'Choose a Work', '<span id="choose-a-work-heading">見つめ続けたい、一枚から。</span>')}
<p class="section-intro">はじめに、写真の前で足が止まる理由を考えてみる。色なのか、身振りなのか、それとも画面の余白なのか。国際写真賞の公式記録と作家の言葉を手がかりにしながら、ご自身の感覚で作品を選んでいただけます。</p>
<dl class="provenance-rows"><div><dt><a href="/works/conjure">Conjure ↗</a></dt><dd>深いコバルトブルー、光へ向かう人影、身体と重なる枝。青の余白と一つの輪郭が、空間のなかでどう見えるかを想像したい作品です。<small>London Photography Awards 2026 Gold / Global Photography Awards 2026 Silver。サイン・COA付きエディションを準備しています。</small></dd></div><div><dt><a href="/works/abdication">Abdication ↗</a></dt><dd>王冠のかたちを結んだ水が、無数の雫へ還っていく。とどまらない形や、変化の一瞬に心が動く方へ。<small>European Photography Awards 2026 Gold。同じ写真を含む組写真版との関係も、作品ページでご確認ください。</small></dd></div><div><dt><a href="/works/attendance">Attendance ↗</a></dt><dd>鳥居の下を行き交う人々が、半透明の痕跡として重なる。動かない建築と移ろう身体から、時間や記憶の重なりを見つめる一枚です。<small>Global Photography Awards 2026 Silver。</small></dd></div></dl>
<a class="text-link" href="/works">Selected Works — エディションの展示へ ↗</a>
</section>

<section class="gallery-section" id="edition-and-price" aria-labelledby="edition-and-price-heading">
${sectionHeading('02', 'Edition', '<span id="edition-and-price-heading">限定数と、番号の見方。</span>')}
<p class="section-intro">各作品の紙・額装版の通常版は全サイズ合計${limit}部、APは${ap}部です。通常版は用紙サイズをまたいで同じ限定枠を共有し、APは作家保存用として区別します。たとえばA4・A3・A3ノビのどれを選んでも、通常版の同じ${limit}部のなかから番号を割り当てる設計です。</p>
<p class="body-note">ConjureとA Brief Reignには、メタルグラフ／アクリルグラフで制作した別仕様版の販売実績が各1部あります（記載番号 1/5）。既販売の別仕様版は販売時の限定数・番号を維持し、今回の紙・額装版の限定枠とは別に管理します。</p>
<p class="body-note">価格は作品ごとに個別にご相談のうえご案内します。組写真はセット全体を一つのエディションとして扱い、同じ写真を含む単作品版との関係を明記します。</p>
</section>

<section class="gallery-section" id="print-and-frame-size" aria-labelledby="print-and-frame-size-heading">
${sectionHeading('03', 'Print &amp; Frame Size', '<span id="print-and-frame-size-heading">用紙の大きさと、壁面の大きさ。</span>')}
<p class="section-intro">用紙サイズは、完成した額の外寸ではありません。写真の縦横比、余白、マットとフレームの幅によって、壁面で感じる大きさが変わります。掲載画像と同じ縦横比が用紙全体を満たすとは限らないため、写真を載せる範囲と仕上げも確認してください。</p>
<dl class="provenance-rows">${sizes}<div><dt>Framed Size</dt><dd>${confirmedOr(shop.specification.dimensions, '額装外寸は未確定です。用紙・マット・フレームを選定後にご案内します。')}<small>重量：${confirmedOr(shop.specification.weight, '額装仕様の確定後にご案内します。')}</small></dd></div></dl>
<a class="text-link" href="/craftsmanship">Craftsmanship — プリントと額装について ↗</a>
</section>

<section class="gallery-section" id="before-acquisition" aria-labelledby="before-acquisition-heading">
${sectionHeading('04', 'Before Acquisition', '<span id="before-acquisition-heading">作品を迎える前に、確かめること。</span>')}
<p class="section-intro">サインと作品証明書は、作品の来歴を確認する手がかりです。Conjureでは付属が確定しています。紙・額装の仕様やお届け条件も、エディションを選ぶための情報として確定内容をご案内します。</p>
<dl class="provenance-rows"><div><dt>Print &amp; Paper</dt><dd>${confirmedOr(shop.specification.paper, '用紙と印刷方式を選定中です。銘柄や印刷方式の確定後、作品ページに掲載します。')}</dd></div><div><dt>Framing</dt><dd>${confirmedOr(shop.specification.frame, 'フレーム、マット、表面材を選定中です。額装の合成画像は検討用で、完成品の仕様を示していません。')}</dd></div><div><dt>Delivery</dt><dd>${confirmedOr(shop.specification.dispatch, '発送時期は未確定です。制作からお届けまでの目安を、受付開始前に明示します。')}<small>${esc(shipping)}</small></dd></div><div><dt>Terms &amp; Care</dt><dd>${confirmedOr(shop.specification.damage, '梱包・輸送中の破損への対応条件を準備しています。')}<small>返品・キャンセル：${confirmedOr(shop.seller.returns, '受付開始前に、可否・連絡期限・費用負担をご案内します。')}</small></dd></div></dl>
<a class="text-link" href="/legal">制作・配送・返品と取引条件を確認する ↗</a>
</section>

<section class="gallery-section" id="art-in-your-space" aria-labelledby="art-in-your-space-heading">
${sectionHeading('05', 'Art in Your Space', '<span id="art-in-your-space-heading">壁面と、作品との距離を考える。</span>')}
<p class="section-intro">壁の幅と高さだけでなく、ソファやデスクなどの家具、普段作品を見る位置も手がかりになります。窓からの光、照明の位置、表面への映り込みを確認すると、画面上の合成だけでは分からない見え方を検討できます。額装外寸と重量が確定したら、設置方法も合わせて確認してください。</p>
<p class="body-note">個人のお部屋では、くつろぐ位置や動線からの見え方を。ホテル・オフィス・クリニックなどでは、来訪者が立ち止まる場所、照明、周囲の家具との関係を。Wall Previewの合成は空間との関係を考える参考で、実物の大きさ・色・額装の見え方を保証するものではありません。</p>
<a class="text-link" href="/private-viewing">Private Viewing &amp; Wall Preview — 作品と空間のご相談 ↗</a><br><a class="text-link" href="/for-business">For Business — 法人でのご検討へ ↗</a>
</section>

<section class="gallery-section" id="print-and-copyright" aria-labelledby="print-and-copyright-heading">
${sectionHeading('06', 'The Physical Work', '<span id="print-and-copyright-heading">プリントを迎えること。</span>')}
<p class="section-intro">このギャラリーでご案内するのは、額装を予定した写真プリントです。写真データのダウンロード販売ではありません。プリントの所有と写真の著作権は別で、画像の複製・配布・商用利用の権利が移転するものではありません。作品の利用について別のご希望がある場合は、個別にご相談ください。</p>
</section>

<section class="gallery-section" id="collecting-questions" aria-labelledby="collecting-questions-heading">
${sectionHeading('07', 'Questions about Collecting', '<span id="collecting-questions-heading">よくあるご質問。</span>')}
<div class="collecting-faq">${questions.map(([question, answer], index) => `<details class="tax-details"${index === 0 ? ' open' : ''}><summary>${esc(question)}</summary><p>${answer}</p></details>`).join('')}</div>
<a class="button secondary" href="/works/conjure">Conjure — 作品とエディションを見る <span>↗</span></a>
</section>
</div>`;
}
