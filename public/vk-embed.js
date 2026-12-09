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

  const fit = (frame) => {
    let doc;
    try { doc = frame.contentDocument; } catch { return; }
    if (!doc || !doc.body) return;
    if (!doc.getElementById('vk-embed-style')) {
      const style = doc.createElement('style');
      style.id = 'vk-embed-style';
      style.textContent = THEME_CSS + 'html,body{margin:0;height:auto;min-height:0;background:transparent;overflow:hidden}svg.kit{display:block;max-width:100%;height:auto;margin:0 auto}';
      doc.head.append(style);
    }
    // The body's own height: the document's scrollHeight never drops below the frame.
    const height = Math.ceil(doc.body.getBoundingClientRect().height);
    if (height > 0) frame.style.height = `${height}px`;
  };

  for (const frame of document.querySelectorAll('figure.vk-diagram iframe')) {
    frame.addEventListener('load', () => {
      theme(frame);
      fit(frame);
      try {
        new ResizeObserver(() => fit(frame)).observe(frame.contentDocument.body);
      } catch {}
    });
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
