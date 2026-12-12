(() => {
  const form = document.getElementById("contact-form");
  if (!form) return;
  const field = (name) => form.elements.namedItem(name);
  const status = document.getElementById("form-status");
  const params = new URLSearchParams(location.search);
  const printFields = document.getElementById("print-fields");
  const workSelect = document.getElementById("print-work");
  let works = [];
  if (params.get("success") === "true") {
    form.hidden = true;
    const success = document.getElementById("form-success");
    success.hidden = false;
    if (params.get("type") === "print") success.querySelector("p:not(.section-kicker)").textContent = "プリントのご相談を受け付けました。内容を確認してご連絡します。注文や決済はまだ確定していません。";
    return;
  }
  if ([...field("type").options].some((o) => o.value === params.get("type"))) field("type").value = params.get("type");

  function selectWork() {
    const work = works.find((w) => w.id === workSelect.value);
    const preview = document.getElementById("print-selection");
    preview.hidden = !work;
    field("print_work_title").value = work?.title || (workSelect.value === "other" ? "その他（本文を参照）" : "");
    field("print_work_url").value = work ? `https://janstudio.app/awards/${work.id}` : "";
    if (work) {
      document.getElementById("print-image").src = work.image.url;
      document.getElementById("print-image").alt = work.title;
      document.getElementById("print-title").textContent = work.title;
      document.getElementById("print-link").href = `/awards/${work.id}`;
    }
    field("_subject").value = field("type").value === "print" ? `【JAN STUDIO】プリント購入相談${work ? ` / ${work.title}` : ""}` : "【JAN STUDIO】サイトからのお問い合わせ";
  }

  function updateType() {
    const print = field("type").value === "print";
    printFields.hidden = !print;
    printFields.disabled = !print;
    document.getElementById("field-date").hidden = field("type").value !== "shoot";
    field("date").disabled = field("type").value !== "shoot";
    document.querySelector(".page-title").textContent = print ? "写真を、あなたの空間へ。" : "まずは、話すことから。";
    document.querySelector(".page-lead").textContent = print ? "選んだ作品をプリントで。飾る場所やサイズ、額装のご希望をお聞かせください。" : "撮影のご依頼やお問い合わせを承ります。内容が固まっていない段階でも、お気軽にご相談ください。";
    document.querySelector('label[for="message"]').innerHTML = `${print ? "飾りたい場所・ご質問など" : "ご相談内容・お問い合わせ内容"} <span class="required">*</span>`;
    field("message").placeholder = print ? "例）リビングに飾りたいので、サイズや額装を相談したいです。" : "";
    field("_next").value = `https://janstudio.app/contact?success=true${print ? "&type=print" : ""}`;
    selectWork();
  }
  field("type").addEventListener("change", updateType);
  workSelect.addEventListener("change", selectWork);
  updateType();

  fetch("/assets/data/collection.json").then((r) => { if (!r.ok) throw new Error(); return r.json(); }).then((data) => {
    works = data.works;
    for (const work of works) workSelect.add(new Option(work.title, work.id));
    workSelect.add(new Option("その他（本文に作品名を記載）", "other"));
    if (works.some((w) => w.id === params.get("work"))) workSelect.value = params.get("work");
    selectWork();
  }).catch(() => {
    workSelect.add(new Option("本文に作品名を記載して相談", "other"));
    workSelect.value = "other";
    selectWork();
  });

  function error(name, text) {
    const input = field(name);
    input.setAttribute("aria-invalid", "true");
    const el = form.querySelector(`[data-error-for="${name}"]`);
    el.textContent = text;
    el.id = `error-${name}`;
    input.setAttribute("aria-describedby", el.id);
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    for (const el of form.querySelectorAll(".field-error")) el.textContent = "";
    for (const el of form.querySelectorAll('[aria-invalid="true"]')) { el.removeAttribute("aria-invalid"); el.removeAttribute("aria-describedby"); }
    status.textContent = "";
    if (!field("name").value.trim()) error("name", "お名前を入力してください。");
    if (!field("email").value.trim() || !field("email").validity.valid) error("email", "有効なメールアドレスを入力してください。");
    if (!field("message").value.trim()) error("message", "ご相談内容を入力してください。");
    if (field("type").value === "print") {
      if (!workSelect.value) error("print_work", "ご希望の作品を選んでください。");
      if (!field("print_quantity").validity.valid) error("print_quantity", "点数は1〜100の整数で入力してください。");
    }
    const invalid = form.querySelector('[aria-invalid="true"]');
    if (invalid) { invalid.focus(); status.textContent = "入力内容をご確認ください。"; return; }
    selectWork();
    status.textContent = "送信しています…";
    HTMLFormElement.prototype.submit.call(form);
  });
})();
