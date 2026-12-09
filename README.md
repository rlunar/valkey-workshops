# Valkey Workshops (Astro)

The Valkey workshop guide as an Astro + Starlight site, styled like the new
valkey.io mockup (`valkey-sandbox/valkey.io`): Valkey brand palette, Open Sans,
Play and Cascadia Code, light and dark themes.

The content is not written here. `WorkshopStudio/valkey-workshops` stays the
source of truth, and `scripts/import-workshop.mjs` converts it.

## Run

Needs Node 22+ and pnpm (`corepack pnpm …` works without installing it).

```sh
pnpm install
pnpm import            # convert the guide and copy its media into public/static/
pnpm dev               # http://localhost:4321
```

If a page loads unstyled code blocks after a style change, run `pnpm clean` first: Expressive Code can keep a stale stylesheet in its cache.

Build and check:

```sh
pnpm build
node scripts/check-links.mjs   # every same-site href/src in dist/ must exist
pnpm test                      # converter unit tests
```

## How the import works

| Workshop Studio | Here |
|---|---|
| `content/<module>/<lesson>/index.en.md` | `src/content/docs/<module>/<lesson>/index.md` (same URLs, so relative links keep working) |
| `weight` frontmatter | sidebar order, through `src/data/modules.json` |
| `:::code{language=…}` | fenced code (Expressive Code; `showLineNumbers=true` keeps line numbers) |
| `::::expand{header=…}` | `<details class="vk-expand">` |
| `::::::tabs` / `:::::tab` | `<div class="vk-tabs">`; `public/vk-tabs.js` adds the Browser/CLI tab bar and remembers the choice |
| `::alert` / `:::alert` | Starlight asides |
| `:image[alt]{src}` | lazy-loaded `<img>`; a recording GIF with an MP4 beside it becomes a `<video>` that plays while on screen (`public/vk-embed.js`) |
| poster SVG + "Open the animated diagram" link | the animated diagram itself, embedded (an iframe of `static/diagrams/kit/`, sized to the diagram and given the site's light/dark theme) |
| `:param{key=webAssetsUrl}`, `:assetUrl{path}` | `/static/…` on this site |
| `static/diagrams`, `img`, `recordings`, `vendor` | `public/static/` (gitignored, about 430 MB) |
| `TENETS.md` | `/about/tenets/` |

The importer fails on a directive it does not know, so a new Workshop Studio
feature cannot slip through as raw text.

The source path defaults to the sibling checkout
`../../valkey/WorkshopStudio/valkey-workshops`; set `WORKSHOP_SRC` or pass
`--src <path>` to use another one.

Hand-written: the home page (`src/content/docs/index.mdx`), the module cards
(`src/components/ModuleGrid.astro`) and the styles in `src/styles/`
(`tokens.css` from the valkey.io mockup, `color.css` for the brand tints,
gradients and level colours).

## Deploy

S3 + CloudFront, defined with the AWS CDK in [`infrastructure/`](infrastructure/README.md).
GitHub Actions (`.github/workflows/site.yml`) builds and tests every pull
request and publishes the site after each merge to `main`. The media under
`static/` comes from the Workshop Studio checkout, which GitHub cannot reach, so
you publish it yourself with `infrastructure/scripts/publish.sh media`.

## Not done yet

- The Workshop Studio guide linking its diagrams and recordings on this site
  instead of shipping them as assets.
- Pages say "your `.cloudfront.net` address" and "Join the event": they still
  describe the Workshop Studio environment.

## License

- The site, its scripts and the guide text: [MIT](LICENSE).
- The workshop code the lessons run (`valkey-workshops-code`): BSD-3-Clause.
- Brand fonts in `public/brand/fonts/`: SIL Open Font License (the `OFL.txt` next to each font).
- The Valkey name and logo are trademarks of LF Projects, LLC; use them under the [LF Projects trademark policy](https://lfprojects.org/policies/trademark-policy/).

`scripts/import-workshop.mjs` stops if a source page carries an AWS proprietary
copyright notice, so none is copied into this repository.
