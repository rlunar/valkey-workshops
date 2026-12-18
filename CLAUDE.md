# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repository is

The Valkey workshop guide published as an Astro + Starlight static site, deployed to S3 + CloudFront. The lesson content is **not written here**: the Workshop Studio repository (`WorkshopStudio/valkey-workshops`, default path `../../valkey/WorkshopStudio/valkey-workshops`, override with `WORKSHOP_SRC` or `--src`) is the source of truth, and `scripts/import-workshop.mjs` converts it into this site.

## Commands

Node 24 (`.nvmrc`), pnpm 12 (`corepack pnpm …` works without installing it).

```sh
pnpm install
pnpm sync                       # import pages + copy ~430 MB of media into public/static/ (needs the Workshop Studio checkout)
pnpm sync -- --no-media         # pages only
pnpm dev                        # http://localhost:4321
pnpm build                      # dist/
node scripts/check-links.mjs    # after a build: every same-site href/src in dist/ must exist
pnpm test                       # converter unit tests (node:test)
node --test --test-name-pattern='<name>' scripts/convert.test.mjs   # one test
pnpm clean                      # rm dist .astro node_modules/.astro
```

If code blocks lose their styles, or the link check reports a missing `/_astro/ec.*.css`, Expressive Code kept a stale stylesheet: run `pnpm clean`, then build again.

Infrastructure (separate package in `infrastructure/`, AWS CDK in TypeScript run by `tsx`):

```sh
cd infrastructure
pnpm install && pnpm test                     # assertions on the synthesized template
node --import tsx --test --test-name-pattern='<name>' test/site-stack.test.ts
CDK_DEFAULT_ACCOUNT=123456789012 pnpm synth   # synth makes no AWS calls
npx cdk diff && npx cdk deploy                # stack ValkeyWorkshopsSite, us-east-1
```

Publishing from a machine (CI publishes only the site):

```sh
SITE_URL=<stack WebsiteUrl> pnpm build
infrastructure/scripts/publish.sh [-y|--yes] site|media|all
```

## How the import works

- `scripts/import-workshop.mjs` reads `content/<module>/<lesson>/index.en.md`, writes `src/content/docs/<module>/<lesson>/index.md` (same URLs, so relative links keep working), writes `src/data/modules.json`, converts `TENETS.md` to `/about/tenets/`, and rsyncs `static/{diagrams,img,recordings,vendor}` into `public/static/` (gitignored).
- `scripts/convert.mjs` turns Workshop Studio directives (`:::code`, `::::expand`, `::::::tabs`/`:::::tab`, `::alert`/`:::alert`, `:image`, `:param{key=webAssetsUrl}`, `:assetUrl`) into Starlight Markdown and HTML hooks (`vk-expand`, `vk-tabs`, `vk-video`, `vk-diagram`). It throws on any unknown directive on purpose, so a new Workshop Studio feature cannot slip through as raw text. New directive support goes in `convert.mjs` plus a test in `convert.test.mjs`.
- The importer refuses pages carrying an AWS proprietary copyright notice (the site is MIT, the workshop code BSD-3-Clause); remove the notice in the source, not here.
- Generated, do not hand-edit: everything under `src/content/docs/` except `index.mdx`, plus `src/content/docs/about/tenets.md` and `src/data/modules.json`. Fix content in Workshop Studio and re-run `pnpm sync`; commits that do this are titled "Sync … (guide <commit>)".
- `public/static/` is a copy of Workshop Studio media, including the diagram kit (`public/static/diagrams/kit/`). Do not edit it; it is overwritten on every sync.

## Site structure (the parts that span several files)

- `astro.config.mjs` builds the sidebar from `src/data/modules.json` (module order = Workshop Studio `weight`), registers the custom CSS, overrides Starlight's `Header` with `src/components/Header.astro`, and carries an inline head script that restores collapsed panes before first paint.
- Layout: `src/styles/layout.css` (unlayered, so it wins over Starlight's `@layer starlight.core`) makes the lesson column fluid (`--vk-content-max`, `--vk-page-margin`), fixes the "On this page" column at `--vk-toc-width`, and hides panes when `<html data-vk-nav="closed">` / `data-vk-toc="closed"` are set. `Header.astro` toggles those attributes and stores them in `localStorage` (`vk-panes`).
- Styles: `tokens.css` (from the valkey.io mockup), `color.css` (brand tints, light/dark), `workshop.css` (converter elements, home cards, centered media), `fonts.css`.
- Client scripts in `public/`: `vk-tabs.js` (Browser/CLI tabs, choice remembered across pages) and `vk-embed.js`, which reaches into the same-origin diagram iframes to size them, theme them to the site's light/dark mode, center their controls and add full-screen. Styling of embedded diagrams belongs in the style `vk-embed.js` injects, not in the kit.
- Home page: `src/content/docs/index.mdx` + `src/components/ModuleGrid.astro`. Card columns use container queries (3/2/1). Module levels are a hardcoded map in `ModuleGrid.astro`; a new module needs an entry there.
- `SITE_URL` sets canonical links, `og:url` and the sitemap; it defaults to `http://localhost:4321`. Pages carry `noindex` while the site is a preview.

## Deploy

- `.github/workflows/site.yml`: every PR runs build, tests, link check, CDK tests and synth (no AWS access). On `main`, the Deploy job (GitHub environment `production`, OIDC, role ARN in the environment variable `AWS_DEPLOY_ROLE_ARN`) reads the stack's `WebsiteUrl` output, builds again with it as `SITE_URL`, and runs `publish.sh --yes site`. Media under `static/` is never published by CI; it is published by hand with `publish.sh media` because GitHub cannot reach the Workshop Studio checkout.
- `infrastructure/scripts/publish.sh` refuses a `dist/` built for another URL, shows what it will change and asks (gum when installed, plain text otherwise; no terminal without `--yes` = stop), refreshes expired credentials through ADA (`ADA_PROFILE`, else `AWS_PROFILE`, else the only ADA profile), syncs to S3, invalidates CloudFront and checks anonymous access.
- `infrastructure/src/site-stack.ts`: private S3 bucket (retained on delete) behind CloudFront with origin access control, a CloudFront Function mapping directory URLs to `index.html`, security headers with `X-Frame-Options: SAMEORIGIN` (lessons embed diagram pages), and the GitHub deploy role. The repository uses GitHub's immutable OIDC subjects, so the role trusts `github_subject_prefix` from `cdk.json` (`repo:<owner>@<id>/<name>@<id>`), not `repo:<owner>/<name>`. `pnpm test` in `infrastructure/` asserts these properties; keep it in step with stack changes.
- pnpm 12 blocks dependency build scripts unless allowlisted: `infrastructure/pnpm-workspace.yaml` allows `esbuild` (via `tsx`); without it `pnpm install --frozen-lockfile` fails with `ERR_PNPM_IGNORED_BUILDS`.

## Conventions

- Commits are signed off (`git commit -s`). PRs are squash-merged into `main`, so a local branch that carried the commits diverges from `origin/main` after the merge.
- The public repository: no account IDs, bucket names or distribution IDs in commits (the workflow uses the placeholder account `123456789012`).
