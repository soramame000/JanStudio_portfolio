(() => {
  const form = document.querySelector("[data-print-purchase]");
  if (!form) return;
  const select = form.querySelector("select");
  const price = form.querySelector("[data-print-price]");
  const details = form.querySelector("[data-print-details]");
  const button = form.querySelector("[data-checkout]");
  const frame = document.querySelector("[data-room-frame]");
  const displaySelection = document.querySelector("[data-display-selection]");
  const sizeChoices = document.querySelectorAll("[data-print-choice]");
  function update() {
    const option = select.selectedOptions[0];
    price.textContent = new Intl.NumberFormat("ja-JP", { style: "currency", currency: "JPY", maximumFractionDigits: 0 }).format(Number(option.dataset.amount));
    details.textContent = option.dataset.description;
    button.disabled = !option.dataset.url;
    button.textContent = option.dataset.url ? "購入手続きへ ↗" : "販売開始前";
    if (frame) {
      frame.style.setProperty("--frame-width", `${Number(option.dataset.paperWidth) / 10}%`);
      frame.style.setProperty("--paper-ratio", `${option.dataset.paperWidth} / ${option.dataset.paperHeight}`);
    }
    if (displaySelection) displaySelection.textContent = `${option.textContent} / ${price.textContent}（${form.querySelector('.print-tax').textContent}）`;
    for (const choice of sizeChoices) choice.setAttribute("aria-pressed", String(choice.dataset.printChoice === select.value));
  }
  select.addEventListener("change", update);
  for (const choice of sizeChoices) choice.addEventListener("click", () => {
    if (![...select.options].some(option => option.value === choice.dataset.printChoice)) return;
    select.value = choice.dataset.printChoice;
    update();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = select.selectedOptions[0].dataset.url;
    if (!value) return;
    try {
      const url = new URL(value);
      if (url.protocol === "https:" && url.hostname === "buy.stripe.com" && !url.username && !url.password && !url.pathname.startsWith("/test_")) location.assign(url.href);
    } catch { /* 未設定の決済リンクでは移動しない。 */ }
  });
  update();
})();
