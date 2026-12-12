(() => {
  const token = document.querySelector('meta[name="studio-token"]').content;
  const $ = (s) => document.querySelector(s);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const genres = { "american-football": "Sports", "music-event": "Live", portrait: "Portrait", "fine art": "Fine Art" };
  let catalog, dirty = false, busy = false;
  function notifyApp() { window.webkit?.messageHandlers?.studioState?.postMessage({ dirty, busy }); $("#save").classList.toggle("has-changes", dirty); }
  function status(text, error = false) { $("#status").textContent = text; $("#status").classList.toggle("error", error); }
  function changed() { dirty = true; notifyApp(); status("未保存の変更があります。「変更を保存」で確定します。"); }
  function lock(value) { busy = value; for (const el of document.querySelectorAll("button,input,select,textarea")) el.disabled = value; notifyApp(); }
  async function post(url, data) {
    const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "X-Studio-Token": token }, body: JSON.stringify(data) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "保存できませんでした。");
    return result;
  }
  function renderPhotos() {
    $("#photo-count").textContent = `${catalog.gallery.photos.filter((p) => p.published).length}枚公開 / 全${catalog.gallery.photos.length}枚`;
    $("#photos").innerHTML = catalog.gallery.photos.map((p, i) => `<article class="photo-card ${p.published ? "" : "is-private"}" data-index="${i}"><img src="${esc(p.image.url)}" alt="${esc(p.title || "展示写真")}" loading="lazy"><label>作品名<input data-key="title" maxlength="240" value="${esc(p.title)}"></label><label>ジャンル<select data-key="genre">${Object.entries(genres).map(([key,label]) => `<option value="${key}" ${p.genre.includes(key) ? "selected" : ""}>${label}</option>`).join("")}</select></label><label>写真の説明<textarea data-key="caption" maxlength="5000" rows="2">${esc(p.caption)}</textarea></label><div class="row"><label><input data-key="published" type="checkbox" ${p.published ? "checked" : ""}> 公開する</label><div><button type="button" data-move="-1" aria-label="${esc(p.title || "写真")}を前へ">↑</button> <button type="button" data-move="1" aria-label="${esc(p.title || "写真")}を後へ">↓</button></div></div></article>`).join("") || '<p class="empty">写真を追加して展示を始めましょう。</p>';
  }
  function workPricesMarkup(work) {
    const e=catalog.shop.edition;
    return `<p class="notice">紙・額装版：全サイズ合計${e.limit}部 + AP ${e.artistProofs}部。${e.tiers.map(t=>`#${t.from}–${t.to}: ¥${t.amount.toLocaleString('ja-JP')}`).join(' / ')}。価格・限定数は「販売設定」で一元管理します。${work.images.length>1?'組写真全体で1エディションです。':''}</p>${work.priorEditionNote ? `<p class="notice">別仕様版の記録：${esc(work.priorEditionNote)}</p>` : ''}`;
  }
  function workDetailsMarkup(work) {
    const story = work.story || {};
    const fields = [["headingJa", "ステートメントの見出し", 120, 2], ["statementJa", "ステートメント（日本語）", 5000, 5], ["statementEn", "ステートメント（英語）", 5000, 5], ["backgroundJa", "作品の背景（日本語）", 5000, 7], ["imageAlt", "写真に写っている内容の説明", 300, 2]];
    return `<p class="work-field"><label><input data-work-sale="signed" type="checkbox" ${work.sale?.signed ? 'checked' : ''}> 作家サイン付き</label>　<label><input data-work-sale="certificate" type="checkbox" ${work.sale?.certificate ? 'checked' : ''}> 作品証明書（COA）付き</label></p><details class="story-editor"><summary>作品のステートメント・背景・画像説明</summary>${fields.map(([key,label,max,rows]) => `<label class="work-field">${label}<textarea data-story-key="${key}" maxlength="${max}" rows="${rows}">${esc(story[key] || '')}</textarea></label>`).join('')}${[["sourceUrl","ステートメントの公式原文URL"],["backgroundSourceUrl","作品の背景の公式解説URL"]].map(([key,label]) => `<label class="work-field">${label}<input data-story-key="${key}" type="url" maxlength="2000" value="${esc(story[key] || '')}"></label>`).join('')}<p class="hint">空欄の項目は表示しません。公開前に、作家自身の言葉と制作事実に合っているか確認してください。</p></details>`;
  }
  function renderWorks() {
    $("#artworks").innerHTML = catalog.collection.works.map((w, i) => `<article class="artwork" data-work="${i}"><div class="artwork-images">${w.images.map((image) => `<img src="${esc(image.url)}" alt="${esc(w.title)}" loading="lazy">`).join("")}<label class="upload-label">写真を差し替え<input type="file" data-replace="${i}" accept="image/jpeg,image/png,image/webp" multiple></label><p class="hint">組写真は複数枚を同時に選択</p></div><div><h3>${esc(w.title)}</h3><label><input data-work-key="published" type="checkbox" ${w.published ? "checked" : ""}> 公開する</label><label class="work-field">作品名<input data-work-key="title" maxlength="240" value="${esc(w.title)}"></label><label class="work-field">説明<textarea data-work-key="description" rows="3" maxlength="5000">${esc(w.description)}</textarea></label><p class="hint">作品URL: /works/${esc(w.id)} · 額装付き限定プリント</p>${workPricesMarkup(w)}${workDetailsMarkup(w)}${w.awards.map((a,n) => `<div class="award-editor" data-award="${n}"><label class="work-field">賞の名称<input data-award-key="name" maxlength="300" value="${esc(a.name)}"></label><label class="work-field">年<input data-award-key="year" type="number" min="1900" max="2200" value="${a.year}"></label><label class="work-field rank">受賞区分<input data-award-key="rank" maxlength="300" value="${esc(a.rank)}"></label><label class="work-field wide">部門<input data-award-key="category" maxlength="300" value="${esc(a.category)}"></label><label class="work-field wide">公式の掲載先URL<input data-award-key="sourceUrl" type="url" value="${esc(a.sourceUrl || "")}"></label><label class="work-field wide">リンクの種類<select data-award-key="sourceType">${[["work","作品の公式掲載ページ"],["gallery","公式受賞一覧"],["site","主催者公式サイト"]].map(([value,label]) => `<option value="${value}" ${(a.sourceType || "work") === value ? "selected" : ""}>${label}</option>`).join("")}</select></label></div>`).join("")}<button type="button" data-add-award="${i}">受賞歴を追加</button></div></article>`).join("");
  }
  function renderShop() {
    const shop=catalog.shop;
    const input=(label,key,value,number=false,min=0)=>`<label class="work-field">${esc(label)}<input data-shop="${key}" type="${number?'number':'text'}" ${number?`min="${min}" step="1"`:''} value="${esc(value??'')}"></label>`;
    const area=(label,key,value)=>`<label class="work-field">${esc(label)}<textarea data-shop="${key}" rows="3" maxlength="3000">${esc(value||'')}</textarea></label>`;
    $("#shop-settings").innerHTML=`<label class="work-field">受付状態<select data-shop="status"><option value="draft" ${shop.status==='draft'?'selected':''}>準備中</option><option value="live" ${shop.status==='live'?'selected':''}>提供条件を確定（決済接続は別途必要）</option></select></label><h3>全サイズ共通の限定エディション</h3><p class="hint">通常枠をA4・A3・A3ノビで共有します。APは作家保存用で決済枠には含めません。受付開始後の数・価格・作品画像の変更は、既存台帳の照合が必要です。</p><div class="shop-variants">${input('各作品の通常エディション数','edition.limit',shop.edition.limit,true,1)}${input('作家保存版 AP','edition.artistProofs',shop.edition.artistProofs,true,0)}</div>${shop.edition.tiers.map((t,i)=>`<div class="shop-variants">${input('段階 '+(i+1)+' / 開始番号',`edition.tiers.${i}.from`,t.from,true,1)}${input('終了番号',`edition.tiers.${i}.to`,t.to,true,1)}${input('税込・1エディションの価格（円）',`edition.tiers.${i}.amount`,t.amount,true,1)}</div>`).join('')}<p class="hint">用紙サイズ：${shop.variants.map(v=>`${esc(v.label)} ${v.paperWidthMm} × ${v.paperHeightMm} mm`).join(' / ')}。額装外寸とは異なります。</p>${[['paper','用紙・印刷方式'],['frame','額・マット・表面材'],['dimensions','確定した額装外寸（各サイズ）'],['weight','確定した重量（各サイズ）'],['dispatch','具体的な発送目安'],['damage','梱包・輸送破損時の連絡期限と対応'],['paymentDeadline','支払方法・期限']].map(([key,label])=>area(label,'specification.'+key,shop.specification[key])).join('')}${input('国内送料（税込）。未定は空欄、送料込みは0','shipping.amount',shop.shipping.amount,true,0)}<h3>販売者情報</h3>${input('販売事業者名','seller.shopName',shop.seller.shopName)}${input('運営責任者','seller.name',shop.seller.name)}${input('メールアドレス','seller.email',shop.seller.email)}${area('所在地','seller.address',shop.seller.address)}${input('電話番号','seller.phone',shop.seller.phone)}${area('返品・交換・キャンセル（可否、期限、費用負担）','seller.returns',shop.seller.returns)}<label class="work-field">適格請求書の登録状況<select data-shop="invoiceStatus">${[['unconfirmed','未確認'],['registered','登録済（番号確認済み）'],['unregistered','未登録']].map(([v,label])=>`<option value="${v}" ${shop.invoiceStatus===v?'selected':''}>${label}</option>`).join('')}</select></label>${input('確認済みの登録番号（登録済の場合のみ）','invoiceNumber',shop.invoiceNumber)}<h3>作品相談・販売開始の案内希望</h3><p class="hint">「受付状況を確認」で最新の相談を読み込みます。内容を確認し、記載されたメールアドレスへ返信してください。販売開始の案内希望もここに届きます。自動メール通知はありません。</p><button type="button" id="load-viewings">受付状況を確認</button><div id="viewing-requests"></div>`;
    $("#load-viewings").addEventListener('click',loadViewings);
  }
  async function loadViewings(){
    const el=$("#viewing-requests");el.textContent='確認しています…';
    try {const r=await fetch('/api/viewings'),data=await r.json();if(!r.ok)throw new Error(data.error||'取得できませんでした。');el.innerHTML=data.requests.length?data.requests.map(v=>`<article class="notice"><h4>${esc(v.name)} / ${esc(v.work_id)}</h4><p>${esc(v.email)}</p><p>${esc(v.message)}</p>${v.hasWall?`<a href="/api/viewings/${esc(v.id)}/wall" target="_blank" rel="noopener">非公開の壁面写真を確認 ↗</a>`:''}</article>`).join(''):'ご相談はまだありません。';}catch(e){el.textContent=e.message;}
  }
  $("#shop-settings").addEventListener('input',event=>{
    const key=event.target.dataset.shop;if(!key)return;
    const parts=key.split('.');let target=catalog.shop;for(const p of parts.slice(0,-1))target=target[p];
    target[parts.at(-1)]=event.target.type==='number'?(event.target.value===''&&key==='shipping.amount'?null:Number(event.target.value)):event.target.value;
    changed();
  });
  $("#photos").addEventListener("input", (event) => {
    const key = event.target.dataset.key; if (!key) return;
    const p = catalog.gallery.photos[Number(event.target.closest("[data-index]").dataset.index)];
    p[key] = key === "published" ? event.target.checked : key === "genre" ? [event.target.value] : event.target.value;
    event.target.closest("article").classList.toggle("is-private", !p.published);
    $("#photo-count").textContent = `${catalog.gallery.photos.filter((p) => p.published).length}枚公開 / 全${catalog.gallery.photos.length}枚`;
    changed();
  });
  $("#photos").addEventListener("click", (event) => {
    const move = event.target.closest("[data-move]"); if (!move) return;
    const at = Number(move.closest("[data-index]").dataset.index), to = at + Number(move.dataset.move);
    const items = catalog.gallery.photos;
    if (to < 0 || to >= items.length) return;
    [items[at],items[to]] = [items[to],items[at]];
    renderPhotos(); changed();
    $(`#photos [data-index="${to}"] [data-move="${move.dataset.move}"]`).focus();
  });
  $("#artworks").addEventListener("input", (event) => {
    const w = event.target.closest("[data-work]"); if (!w) return;
    const work = catalog.collection.works[Number(w.dataset.work)];
    const key=event.target.dataset.workKey,awardKey=event.target.dataset.awardKey;
    const saleKey=event.target.dataset.workSale,storyKey=event.target.dataset.storyKey;
    if(key)work[key]=key==='published'?event.target.checked:event.target.value;
    if(awardKey)work.awards[Number(event.target.closest('[data-award]').dataset.award)][awardKey]=awardKey==='year'?Number(event.target.value):event.target.value;
    if (saleKey) work.sale[saleKey] = event.target.checked;
    if (storyKey) { work.story ||= {}; work.story[storyKey] = event.target.value; }
    if (key || awardKey || saleKey || storyKey) changed();
  });
  $("#artworks").addEventListener("click", (event) => {
    const button = event.target.closest("[data-add-award]"); if (!button) return;
    catalog.collection.works[Number(button.dataset.addAward)].awards.push({ name: "", year: new Date().getFullYear(), rank: "", category: "", sourceUrl: "" });
    renderWorks(); changed();
  });
  async function makePreview(file) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("JPEG・PNG・WebPを選んでください。");
    if (file.size > 80_000_000) throw new Error("写真は1枚80MB以下にしてください。");
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", .84));
    if (!blob) throw new Error("写真を変換できませんでした。");
    const base64 = await new Promise((resolve,reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(",")[1]); reader.onerror = reject; reader.readAsDataURL(blob); });
    return post("/api/preview", { base64 });
  }
  async function upload(files, replaceIndex) {
    if (!files.length || busy) return;
    if (replaceIndex !== undefined && files.length > 12) { status("1作品の写真は12枚までです。", true); return; }
    const genre = $("#upload-genre").value;
    lock(true);
    let added = 0;
    try {
      const images = [];
      for (const file of files) {
        status(`表示用コピーを作成しています… ${++added} / ${files.length}`);
        const image = await makePreview(file); images.push(image);
        if (replaceIndex === undefined) catalog.gallery.photos.push({ id: `photo-${crypto.randomUUID()}`, title: file.name.replace(/\.[^.]+$/, "").slice(0,240), caption: "", genre: [genre], image, eventDate: "", createdAt: new Date().toISOString(), projectId: "", published: true });
      }
      if (replaceIndex !== undefined) catalog.collection.works[replaceIndex].images = images;
      changed();
    } catch (error) { if (added > 1 && replaceIndex === undefined) dirty = true; status(error.message, true); }
    finally { renderPhotos(); renderWorks(); lock(false); $("#upload").value = ""; }
  }
  $("#upload").addEventListener("change", (event) => upload([...event.target.files]));
  $("#artworks").addEventListener("change", (event) => { if (event.target.dataset.replace !== undefined) upload([...event.target.files], Number(event.target.dataset.replace)); });
  $("#add-work").addEventListener("click", () => {
    catalog.collection.works.push({ id: `work-${crypto.randomUUID()}`, title: "新しい受賞作品", description: "", published: false, images: [], sourceUrl: "", awards: [{ name: "", year: new Date().getFullYear(), rank: "", category: "", sourceUrl: "" }], sale: { mode: "prints" } });
    renderWorks(); changed();
    $("#artworks .artwork:last-child").scrollIntoView({ behavior: "smooth" });
  });
  for (const tab of ["photos", "awards", "shop"]) $(`#tab-${tab}`).addEventListener("click", () => {
    for (const name of ["photos", "awards", "shop"]) { $(`#${name}-panel`).hidden = name !== tab; $(`#tab-${name}`).classList.toggle("active", name === tab); $(`#tab-${name}`).setAttribute("aria-pressed", String(name === tab)); }
  });
  $("#save").addEventListener("click", async () => {
    lock(true); status("保存し、公開用ファイルを作成しています…");
    try { const result = await post("/api/save", catalog); dirty = false; status(result.message); }
    catch (error) { status(error.message, true); }
    finally { lock(false); }
  });
  window.addEventListener("beforeunload", (event) => { if (dirty) { event.preventDefault(); event.returnValue = ""; } });
  lock(true);
  Promise.all([fetch("/api/catalog"), fetch("/api/runtime")]).then(async ([data, runtime]) => {
    if (!data.ok || !runtime.ok) throw new Error("管理情報を読み込めませんでした。");
    return [await data.json(), await runtime.json()];
  }).then(([data, runtime]) => {
    catalog = data; renderPhotos(); renderWorks(); renderShop();
    $("#app-mode").textContent = runtime.mode === "desktop" ? "Macアプリ · このパソコンで管理" : "このパソコンで管理";
    $("#site-preview").href = runtime.previewUrl; $("#site-preview").hidden = false;
    $("#site-preview").addEventListener("click", () => { if (dirty) status("プレビューには保存済みの内容が表示されます。変更を反映するには、先に保存してください。"); });
    status("準備できました。写真の追加・編集ができます。"); lock(false);
  }).catch((error) => { status(error.message, true); busy = false; notifyApp(); });
})();
