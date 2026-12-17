// Embedded media on lesson pages (markup from scripts/convert.mjs).
//  - Animated diagrams: the diagram kit page runs in a same-origin iframe; size
//    the iframe to the diagram and let the diagram shrink to the column width.
//  - Recordings: MP4s play while on screen and pause off screen, unless the
//    reader asked for reduced motion (then they wait for the play button).
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // The kit page follows the OS colour scheme; the site has its own theme
  // toggle. Give the frame the site's theme, or Chrome paints an opaque backdrop
  // behind a frame whose color-scheme differs from the page's.
  const DARK = '--page:#1A2026;--surface:#1A2026;--card-line:rgb(188 181 231/25%);--node:rgb(247 251 254/6%);--node-line:#BCB5E7;--valkey-node:rgb(48 23 110/60%);--text:#F7FBFE;--muted:rgb(247 251 254/75%);--accent:#BCB5E7;--cell-line:rgb(188 181 231/45%);--mark-new:rgb(105 131 255/30%);--mark-read:rgb(48 23 110/60%);--note:#E0A2AF';
  const LIGHT = '--page:#FFFDFA;--surface:#FFFDFA;--card-line:#D3DDE7;--node:#F7FBFE;--node-line:#30176E;--valkey-node:rgb(188 181 231/25%);--text:#1A2026;--muted:rgb(26 32 38/72%);--accent:#30176E;--cell-line:#BCB5E7;--mark-new:rgb(105 131 255/18%);--mark-read:rgb(188 181 231/30%);--note:#642637';
  const THEME_CSS = `html.vk-dark{color-scheme:dark;${DARK}}html.vk-light{color-scheme:light;${LIGHT}}` +
    'html.vk-dark svg.kit .icon-light,html.vk-light svg.kit .icon-dark{display:none}' +
    'html.vk-dark svg.kit .icon-dark,html.vk-light svg.kit .icon-light{display:inline}';
  const siteTheme = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

  const theme = (frame) => {
    let doc;
    try { doc = frame.contentDocument; } catch { return; }
    if (!doc || !doc.documentElement) return;
    const t = siteTheme();
    doc.documentElement.classList.toggle('vk-dark', t === 'dark');
    doc.documentElement.classList.toggle('vk-light', t === 'light');
  };

  const isFull = (frame) => frame.closest('figure.vk-diagram')?.classList.contains('is-full');

  const fit = (frame) => {
    if (isFull(frame)) return;
    let doc;
    try { doc = frame.contentDocument; } catch { return; }
    if (!doc || !doc.body) return;
    if (!doc.getElementById('vk-embed-style')) {
      const style = doc.createElement('style');
      style.id = 'vk-embed-style';
      style.textContent = THEME_CSS + 'html,body{margin:0;height:auto;min-height:0;background:transparent;overflow:hidden}svg.kit{display:block;max-width:100%;height:auto;margin:0 auto}' +
        // Centered like every other image on the page, controls included.
        '.controls{justify-content:center}' +
        // Full screen: the diagram grows to the screen, keeping room for its controls.
        'html.vk-full body{padding:24px}html.vk-full svg.kit{width:100%;max-height:calc(100vh - 110px)}';
      doc.head.append(style);
    }
    // The body's own height: the document's scrollHeight never drops below the frame.
    const height = Math.ceil(doc.body.getBoundingClientRect().height);
    if (height > 0) frame.style.height = `${height}px`;
  };

  const ready = (frame) => {
    theme(frame);
    fit(frame);
    try {
      new ResizeObserver(() => fit(frame)).observe(frame.contentDocument.body);
    } catch {}
  };
  for (const frame of document.querySelectorAll('figure.vk-diagram iframe')) {
    frame.addEventListener('load', () => ready(frame));
    // A frame can finish loading before this script runs; then 'load' never fires again.
    try {
      const doc = frame.contentDocument;
      if (doc && doc.readyState === 'complete' && doc.body && doc.body.childElementCount) ready(frame);
    } catch {}
  }

  // --- Full screen -----------------------------------------------------------
  // Animated diagrams get a "Full screen" button (clicks inside an iframe never
  // reach this page). Still diagrams open in a full-window viewer on click.
  // Esc, the close button or a click on the backdrop closes either.
  const ICON_MAX = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="m21 3-7 7"/><path d="m3 21 7-7"/><path d="M9 21H3v-6"/></svg>';
  const ICON_MIN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 10 7-7"/><path d="M20 10h-6V4"/><path d="m3 21 7-7"/><path d="M4 14h6v6"/></svg>';
  const canFullscreen = !!document.documentElement.requestFullscreen;

  const setFull = (figure, on) => {
    figure.classList.toggle('is-full', on);
    document.documentElement.classList.toggle('vk-no-scroll', on);
    const button = figure.querySelector('.vk-full-button');
    if (button) {
      button.innerHTML = `${on ? ICON_MIN : ICON_MAX}<span>${on ? 'Exit full screen' : 'Full screen'}</span>`;
      button.setAttribute('aria-pressed', String(on));
    }
    const frame = figure.querySelector('iframe');
    try { frame.contentDocument.documentElement.classList.toggle('vk-full', on); } catch {}
    if (!on) fit(frame);
  };

  const toggleFull = (figure) => {
    const on = !figure.classList.contains('is-full');
    if (canFullscreen) {
      if (on) figure.requestFullscreen().catch(() => setFull(figure, true));
      else if (document.fullscreenElement) document.exitFullscreen();
      else setFull(figure, false);
    } else {
      setFull(figure, on); // iPhone Safari: a fixed full-window panel instead
    }
  };

  // Esc closes the full-window panel too (the Fullscreen API handles its own Esc).
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || document.fullscreenElement) return;
    for (const figure of document.querySelectorAll('figure.vk-diagram.is-full')) setFull(figure, false);
  });

  document.addEventListener('fullscreenchange', () => {
    for (const figure of document.querySelectorAll('figure.vk-diagram')) {
      const on = document.fullscreenElement === figure;
      if (on !== figure.classList.contains('is-full')) setFull(figure, on);
    }
  });

  for (const figure of document.querySelectorAll('figure.vk-diagram')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'vk-full-button';
    button.setAttribute('aria-pressed', 'false');
    button.innerHTML = `${ICON_MAX}<span>Full screen</span>`;
    button.addEventListener('click', () => toggleFull(figure));
    figure.prepend(button);
  }

  // Still diagrams (posters and per-command steps): a <dialog> viewer.
  const viewer = document.createElement('dialog');
  viewer.className = 'vk-viewer';
  viewer.innerHTML = `<button type="button" class="vk-viewer-close" aria-label="Close">${ICON_MIN}<span>Close</span></button><img alt="" />`;
  document.body.append(viewer);
  const viewerImg = viewer.querySelector('img');
  viewer.querySelector('.vk-viewer-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', (event) => { if (event.target === viewer || event.target === viewerImg) viewer.close(); });
  viewer.addEventListener('close', () => document.documentElement.classList.remove('vk-no-scroll'));

  for (const img of document.querySelectorAll('.sl-markdown-content img[src*="/static/diagrams/"]')) {
    img.classList.add('vk-zoomable');
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', `${img.alt || 'Diagram'} (open full screen)`);
    const open = () => {
      viewerImg.src = img.currentSrc || img.src;
      viewerImg.alt = img.alt;
      document.documentElement.classList.add('vk-no-scroll');
      viewer.showModal();
    };
    img.addEventListener('click', open);
    img.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); } });
  }

  // Follow the site's theme toggle.
  new MutationObserver(() => document.querySelectorAll('figure.vk-diagram iframe').forEach(theme))
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  const videos = document.querySelectorAll('video.vk-video');
  if (reduced || !('IntersectionObserver' in window)) return;
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) target.play().catch(() => {});
      else target.pause();
    }
  }, { threshold: 0.25 });
  videos.forEach((video) => seen.observe(video));
})();
