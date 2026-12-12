(() => {
  const reel = document.querySelector('[data-pulse-reel]');
  if (!reel) return;
  const video = reel.querySelector('video');
  const button = reel.querySelector('[data-pulse-play]');
  const label = reel.querySelector('[data-play-label]');
  const icon = reel.querySelector('[data-play-icon]');
  const status = reel.querySelector('[data-pulse-media-status]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!video.canPlayType('video/webm')) return;
  video.muted = true;
  video.controls = false;
  button.hidden = false;
  const sync = () => {
    const playing = !video.paused && !video.ended;
    button.setAttribute('aria-pressed', String(playing));
    label.textContent = playing ? '映像を停止' : '映像を再生';
    icon.textContent = playing ? 'Ⅱ' : '▷';
  };
  const pause = () => { video.pause(); sync(); };
  const showPreference = () => {
    if (reducedMotion.matches) {
      pause();
      status.textContent = '動きを抑える設定に合わせて停止しています。再生ボタンで無音の紹介映像を確認できます。';
    } else status.textContent = '';
  };
  button.addEventListener('click', async () => {
    if (!video.paused) { pause(); return; }
    try {
      await video.play();
      status.textContent = '';
    } catch {
      status.textContent = '紹介映像を再生できませんでした。静止画と下の機能紹介をご覧ください。';
    }
    sync();
  });
  video.addEventListener('play', sync);
  video.addEventListener('pause', sync);
  video.addEventListener('error', () => {
    pause();
    status.textContent = '紹介映像を読み込めませんでした。静止画と下の機能紹介をご覧ください。';
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(entries => {
    if (!entries[0].isIntersecting) pause();
  }).observe(video);
  reducedMotion.addEventListener('change', showPreference);
  showPreference();
  sync();
})();
