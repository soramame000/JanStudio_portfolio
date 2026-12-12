(() => {
  const { esc, photoAlt } = window.JAN;
  const grid = document.getElementById("gallery-grid");
  if (!grid) return;
  const filters = [...document.querySelectorAll(".filter-btn")];
  const count = document.getElementById("gallery-count");
  const notice = document.getElementById("gallery-notice");
  const more = document.getElementById("gallery-more");
  const dialog = document.getElementById("lightbox");
  const image = document.getElementById("lightbox-image");
  const title = document.getElementById("lightbox-title");
  const caption = document.getElementById("lightbox-caption");
  const counter = document.getElementById("lightbox-counter");
  const projectLink = document.getElementById("lightbox-project-link");
  const prev = document.getElementById("lightbox-prev");
  const next = document.getElementById("lightbox-next");
  const close = document.getElementById("lightbox-close");
  const pageSize = Number(grid.dataset.pageSize) || 9;
  const genres = {
    "american-football": "Sports",
    "music-event": "Live",
    portrait: "Portrait",
    "fine art": "Fine Art"
  };
  let photos = [];
  try { photos = JSON.parse(document.getElementById("gallery-seed")?.textContent || "[]"); }
  catch { notice.textContent = "作品一覧を読み込めませんでした。ページを再読み込みしてください。"; }
  let genre = "all";
  let visibleLimit = pageSize;
  let selection = photos;
  let current = 0;
  let lastFocus;
  let previousOverflow = "";
  let touchStart;
  let activeImageRequest = 0;

  function genreLabel(item) {
    return (Array.isArray(item.genre) ? item.genre : [item.genre])
      .filter(Boolean).map((value) => genres[value] || value).join(" / ") || "Photography";
  }

  function imageUrl(item) {
    return /^\/assets\/previews\/[a-z0-9_.-]+\.(jpg|jpeg|png|webp)$/.test(item?.image?.url) ? item.image.url : "";
  }

  function render() {
    selection = photos.filter((item) => genre === "all" ||
      (Array.isArray(item.genre) ? item.genre : [item.genre]).includes(genre));
    const shown = selection.slice(0, visibleLimit);
    count.textContent = `${shown.length} / ${selection.length} works`;
    more.hidden = shown.length >= selection.length;
    if (!selection.length) {
      grid.innerHTML = '<p class="exhibition-empty">このジャンルの作品は準備中です。</p>';
      return;
    }
    grid.innerHTML = shown.map((item, index) => {
      const src = imageUrl(item);
      const label = genreLabel(item);
      const name = item.title || label;
      return `<figure class="exhibit" data-index="${index}">
        <button type="button" class="exhibit-open" aria-label="${esc(name)}を拡大して鑑賞">
          <img src="${esc(src)}" alt="${esc(photoAlt(item))}"
            width="${Number(item.image.width) || 1400}" height="${Number(item.image.height) || 1000}"
            ${index === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" draggable="false">
        </button>
        <figcaption><span>${esc(label)}${item.title ? ` <span class="exhibit-caption-separator">/</span> ${esc(item.title)}` : ""}</span><span class="exhibit-number">${String(index + 1).padStart(2, "0")}</span></figcaption>
      </figure>`;
    }).join("");
  }

  filters.forEach((button) => button.addEventListener("click", () => {
    genre = button.dataset.genre;
    visibleLimit = pageSize;
    filters.forEach((filter) => {
      const selected = filter === button;
      filter.classList.toggle("is-active", selected);
      filter.setAttribute("aria-pressed", String(selected));
    });
    render();
  }));

  more.addEventListener("click", () => {
    const nextIndex = visibleLimit;
    visibleLimit += pageSize;
    render();
    grid.querySelector(`[data-index="${nextIndex}"] button`)?.focus({ preventScroll: true });
  });

  function showWork(index) {
    if (!selection.length) return;
    current = (index + selection.length) % selection.length;
    const item = selection[current];
    image.alt = photoAlt(item);
    title.textContent = item.title || genreLabel(item);
    caption.textContent = item.caption || "";
    counter.textContent = `${String(current + 1).padStart(2, "0")} / ${String(selection.length).padStart(2, "0")}`;
    projectLink.hidden = !item.projectId;
    if (item.projectId) projectLink.href = `/project/${encodeURIComponent(item.projectId)}`;
    prev.hidden = next.hidden = selection.length < 2;
    const request = ++activeImageRequest;
    const preview = grid.querySelector(`[data-index="${current}"] img`);
    const hasPreview = preview?.complete && preview.naturalWidth > 0;
    image.classList.toggle("is-loading", !hasPreview);
    // 公開用プレビューだけを使い、読み込み済みの写真ですぐ鑑賞を始める。
    if (hasPreview) image.src = preview.currentSrc;
    const fullImage = new Image();
    fullImage.onload = () => {
      if (request !== activeImageRequest) return;
      image.src = fullImage.src;
      image.classList.remove("is-loading");
    };
    fullImage.onerror = () => {
      if (request === activeImageRequest) {
        image.classList.remove("is-loading");
        if (!hasPreview) {
          image.removeAttribute("src");
          caption.textContent = "画像を読み込めませんでした。次の作品に進むか、時間をおいて再度お試しください。";
        }
      }
    };
    fullImage.src = imageUrl(item);
    // 次の1枚を先読みし、鑑賞中の待ち時間を減らす。
    if (selection.length > 1) new Image().src = imageUrl(selection[(current + 1) % selection.length]);
  }

  grid.addEventListener("click", (event) => {
    const link = event.target.closest(".exhibit-open");
    if (!link) return;
    if (typeof dialog.showModal !== "function") return;
    event.preventDefault();
    lastFocus = link;
    previousOverflow = document.body.style.overflow;
    showWork(Number(link.closest(".exhibit").dataset.index));
    dialog.showModal();
    document.body.style.overflow = "hidden";
    close.focus();
  });

  close.addEventListener("click", () => dialog.close());
  prev.addEventListener("click", () => showWork(current - 1));
  next.addEventListener("click", () => showWork(current + 1));
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      showWork(current + (event.key === "ArrowRight" ? 1 : -1));
    }
  });
  dialog.addEventListener("close", () => {
    document.body.style.overflow = previousOverflow;
    lastFocus?.focus({ preventScroll: true });
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog || event.target.id === "viewer-stage") dialog.close();
  });
  dialog.addEventListener("touchstart", (event) => {
    if (event.target === image) touchStart = event.changedTouches[0].clientX;
  }, { passive: true });
  dialog.addEventListener("touchend", (event) => {
    if (touchStart === undefined) return;
    const distance = event.changedTouches[0].clientX - touchStart;
    if (Math.abs(distance) > 60) showWork(current + (distance < 0 ? 1 : -1));
    touchStart = undefined;
  }, { passive: true });

  render();
})();
