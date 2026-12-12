// Editorial viewing notes, based on the published photographs and descriptions.
// These are not attributed quotations or additional production claims.
export const workContext = {
  safekeeping: { heading: '反復する壁に、時の気配を見る。', paragraphs: ['なまこ壁の白い目地がつくる規則的なリズムと、その傍らに置かれたスクーター。建築の反復の中に日常の小さな存在が入り、画面に異なる時間の気配を生んでいます。', '壁の模様をひとつの面として見るときと、スクーターに目を留めるとき。見る距離によって変わる関係を、画面の端までたどってみてください。'] },
  attendance: { heading: 'そこにいた、という痕跡。', paragraphs: ['鳥居の輪郭はその場に留まり、行き交う人の姿は半透明の痕跡となる。長時間露光によって、建築と身体の異なる時間が一枚の画面に重なります。', '人影の薄さと、建築の確かな線。その両方を見比べることで、普段は通り過ぎてしまう場所の見え方も変わります。輪郭の残るものと、消えかけたものの間に目を向けたい作品です。'] },
  abdication: { heading: '王冠が、雫へと還る。', paragraphs: ['水が結んだ王冠は、同じ形のまま留まりません。ほどけた輪郭と、離れていく雫。その一瞬が、形の終わりをもうひとつの造形として見せています。', '「Coronation」が見つめる形の立ち上がりとあわせて見ると、誕生と崩壊の間にあるわずかな変化が浮かびます。二枚を組み合わせた「A Brief Reign」でも、その移ろいをたどれます。'] },
  coronation: { heading: '日常に、一瞬の王冠が立つ。', paragraphs: ['散水の水が石畳に触れ、王冠のような輪郭を結ぶ。特別な場所ではなく、日常の庭に生まれた造形です。水の線と雫が、短い時間だけまとまりを持っています。', '形が立ち上がる「Coronation」と、ほどけていく「Abdication」。一瞬の前後を見比べることで、一枚だけでは気づきにくい水の変化にも目を向けられます。'] },
  'a-brief-reign': { heading: '形の誕生と終わりを、二枚で。', paragraphs: ['水の王冠が生まれ、ほどけるまでを二枚で見つめる組写真です。片方からもう片方へと視線を移すことで、一枚に留められた瞬間の間にも、時間を感じることができます。', 'この作品のエディションは、二枚を一組として扱います。同じ写真を含む単作品「Coronation」「Abdication」とは別のエディションです。組写真と単作品の関係を確認したうえで、ご検討ください。'] },
  'two-ways-of-being-home': { heading: '同じ家に、それぞれのまなざし。', paragraphs: ['同じ家で暮らすSoraとMame。似た姿勢の中にも、視線の向きや表情の違いが現れています。モノクロームの画面では、その小さな差が輪郭や明暗とともに伝わります。', '二匹をひとつの印象にまとめず、それぞれのまなざしに目を向ける。同じ場所を居場所とする、異なる存在のあり方を見つめる作品です。'] }
};

export function artworkAlt(work, index = 0) {
  const text = work.story?.imageAlt || `${work.description} 写真作品「${work.title}」`;
  return work.images.length > 1 ? `${text}（組写真 ${index + 1}/${work.images.length}）` : text;
}
