import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { pluginLineNumbers } from '@expressive-code/plugin-line-numbers';
import fs from 'node:fs';

// The sidebar follows the module order of the Workshop Studio guide (weights),
// read from src/data/modules.json, which scripts/import-workshop.mjs writes.
const { modules } = JSON.parse(fs.readFileSync(new URL('./src/data/modules.json', import.meta.url), 'utf8'));
const sidebar = [
  { label: 'Home', link: '/' },
  ...modules.map((m) =>
    m.lessons.length
      ? {
          label: m.title,
          collapsed: true,
          items: [{ label: 'Overview', link: `/${m.slug}/` }, ...m.lessons.map((l) => ({ label: l.title, link: `/${m.slug}/${l.slug}/` }))],
        }
      : { label: m.title, link: `/${m.slug}/` },
  ),
  { label: 'About', items: [{ label: 'Workshop tenets', link: '/about/tenets/' }] },
];

export default defineConfig({
  site: process.env.SITE_URL || 'http://localhost:4321',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [
    starlight({
      title: 'Valkey Workshops',
      description: 'Hands-on Valkey workshops: data structures, caching, search, sessions, leaderboards, Kubernetes and migration.',
      logo: { light: './src/assets/valkey-horizontal-color.svg', dark: './src/assets/valkey-horizontal-color-light.svg', alt: 'Valkey' },
      favicon: '/favicon-32x32.png',
      social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/rlunar/valkey-workshops' }],
      customCss: ['./src/styles/fonts.css', './src/styles/tokens.css', './src/styles/workshop.css', './src/styles/color.css', './src/styles/layout.css'],
      head: [
        // Restore collapsed panes before first paint (src/components/Header.astro).
        {
          tag: 'script',
          content:
            "try{var p=JSON.parse(localStorage.getItem('vk-panes')||'{}');['nav','toc'].forEach(function(k){if(p[k]==='closed')document.documentElement.setAttribute('data-vk-'+k,'closed')})}catch(e){}",
        },
        { tag: 'script', attrs: { src: '/vk-tabs.js', defer: true } },
        { tag: 'script', attrs: { src: '/vk-embed.js', defer: true } },
        // Not indexed while this is a preview (same rule as the valkey.io mockup).
        { tag: 'meta', attrs: { name: 'robots', content: 'noindex, nofollow' } },
      ],
      expressiveCode: {
        themes: ['github-dark-default', 'github-light'],
        plugins: [pluginLineNumbers()],
        defaultProps: { showLineNumbers: false },
        // Code surfaces in the brand: indigo-tinted denim in dark, lavender-white in light.
        styleOverrides: {
          codeFontFamily: "'Cascadia Code', ui-monospace, Menlo, Consolas, monospace",
          // Larger than Starlight's default (0.85rem) so long lessons stay readable.
          codeFontSize: '0.95rem',
          codeLineHeight: '1.65',
          codePaddingBlock: '1rem',
          codePaddingInline: '1.25rem',
          borderRadius: '10px',
          borderColor: ({ theme }) => (theme.type === 'dark' ? '#2f3452' : '#e3e0f2'),
          codeBackground: ({ theme }) => (theme.type === 'dark' ? '#141829' : '#f8f7fd'),
          frames: {
            editorTabBarBackground: ({ theme }) => (theme.type === 'dark' ? '#1d2140' : '#eeebfa'),
            terminalTitlebarBackground: ({ theme }) => (theme.type === 'dark' ? '#1d2140' : '#eeebfa'),
            terminalBackground: ({ theme }) => (theme.type === 'dark' ? '#141829' : '#f8f7fd'),
            terminalTitlebarBorderBottomColor: ({ theme }) => (theme.type === 'dark' ? '#2f3452' : '#e3e0f2'),
            frameBoxShadowCssValue: 'none',
          },
        },
      },
      components: { Header: './src/components/Header.astro' },
      pagefind: true,
      sidebar,
    }),
  ],
});
