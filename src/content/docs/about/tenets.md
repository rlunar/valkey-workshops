---
title: Workshop tenets
description: How every module of the Valkey workshops is built.
sidebar:
  order: 1
---

How every module of this workshop is built. They come from converting the
Getting started and Core data structures modules (00 and 01), which are the
reference implementation: when in doubt, do what module 01 does. Each tenet says
how it is enforced; **test** means `uv run --locked --group lint python -m pytest`
fails when it is broken, for every module listed in `CONVERTED` in
`tests/test_lesson_contract.py`.

## Lessons

1. **Ten minutes or less.** Every lesson states `**Time:** N minutes` with N ≤ 10.
   Split a topic into more lessons rather than exceed it. *Test.*
2. **Fixed skeleton.** Outcome ("You can …"), Real-life use case, Diagram, Do it,
   Check, optional Why it works, Next. *Test.*
3. **Cover the topic completely.** Teach every command a reader needs for the
   topic, not a sample (module 01 covers, for each structure, its write, read,
   range, scan, store and blocking commands where it has them). Go deep where
   readers compare Valkey with something they know: say how it is similar and
   how it differs, with a comparison table (Streams and Kafka, lesson 01/24).
   *Review.*
4. **One command per copy block, then its expected response.** Each copyable
   block holds one command (or one heredoc) and is followed by a collapsed
   `Expected response` expander with the real reply. *Test.*
5. **Browser and CLI.** Every step that talks to a data store has a **Browser**
   tab (Valkey Admin, Adminer, pgAdmin, Portainer, Headlamp) and a **CLI** tab.
   When the browser tool cannot do it (one connection for `MULTI`/`WATCH`,
   subscribers, binary values, multi-line values), say why in the Browser tab and
   mark the lesson `<!-- cli-only: reason -->` if the whole lesson is
   terminal-only. *Test* (tabs or the marker).
6. **Show the code before running it.** A step that runs a program first explains
   what it does (a short table per function, the core lines visible and
   commented), with the complete file in a collapsed expander marked
   `<!-- source: <path in valkey-workshops-code> -->`. *Test* (contract rule 8;
   `test_lesson_sources.py` checks the shown code equals the code repository).
7. **Real outputs only.** Every expected response is captured on a deployed
   workshop instance, and a verification run executes every lesson's commands and
   Check commands in order and compares the replies. Replies that vary (idle
   times, random members, auto-generated IDs) say so in the lesson; prefer fixed
   IDs and inputs so replies match. *Process* (verification run before commit).
8. **Each module stands alone.** It uses its own key prefix (module 01: `ds:`),
   says when a lesson depends on an earlier one, and ends by deleting its keys.
   *Review.*
9. **Secrets never appear.** Passwords come from private files or the container
   environment, never from a command line, a recording or a screenshot.
   *Test* in the recorder (it stops if a password reaches the events); *review*
   for screenshots.

## Diagrams

10. **Every lesson has an overview diagram**: a still poster, a link to the
    animated page, and the Mermaid version in a collapsed expander, all generated
    from one scene file by `tools/diagrams/build.cjs`. *Test.*
11. **Every command has a diagram, visible under it.** For data-store commands
    the lesson's structure scene has one step per command, and the still of that
    step (`<scene>/step-NN.svg`: the command, its reply and the data it changed,
    with the change highlighted) sits right under the code block. The expected
    response links to the same step in the animated diagram. *Test.*
12. **Time and order get a sequence diagram.** A lesson with expiry, blocking,
    Pub/Sub, streams, transactions or `WATCH` also shows an animated sequence
    diagram ("In time order"), with its Mermaid `sequenceDiagram` collapsed.
    *Test.*
13. **Show the round trips and the atomicity.** Where a feature saves round
    trips or adds atomicity (pipelines, transactions, Lua scripts, functions),
    the sequence diagram shows the same work without it and with it, in sections.
    *Review.*
14. **Architecture diagram on the module page**, with icons for every part
    (database icon for databases, the Valkey icon for Valkey). *Test.*
15. **Minimal and in the Valkey brand.** Brand palette and fonts only (Open Sans,
    Cascadia Code, Play), embedded in each SVG; posters are a fixed light card so
    they read the same on light and dark pages; short fades only. *Test*
    (posters: no colour-scheme media query, embedded fonts); *review* for style.
16. **Icons are SVG.** The official Valkey icon only for Valkey (never recoloured,
    never as decoration); Lucide (ISC) for everything else; Lottie only where SVG
    animation cannot do the job. No raster icons, no emoji. *Review.*

## Recordings

17. **Every lesson with a Browser track is recorded in its browser tool** with
    rrweb (`tools/diagrams/record-admin.cjs record`), encoded as MP4 and GIF, and
    embedded collapsed in the lesson. *Test.*
18. **Every Valkey Admin command has its own clip** (2-5 seconds, cut at the
    rrweb click and Send events) inside its expected response, as GIF with an MP4
    link. *Test.*

## Brand and imagery

19. **A hero banner on every module page** (`tools/diagrams/heroes.cjs`):
    Midnight Aura gradient, the approved light-wordmark logo, Play title. Topic
    art must not resemble another product's logo (no stacked layers). *Test*
    (banner present); *review* for the art.
20. **Follow the brand guidelines** in `valkey-shareable-content/valkey-brand`:
    approved logo variants only, clear space, contrast pairs, sentence case,
    "Valkey" never "VALKEY". *Review.*

## Process

21. **Verify, then commit.** Before a commit: the verification run (tenet 7),
    the full test suite, and `tools/diagrams/render-check.cjs` on every changed
    page of a running preview. Commits are signed (`git commit -s`), split by
    topic, never pushed by the agent. *Process.*
22. **Publish what Workshop Studio cannot sign.** Animated diagram pages are
    served from Asset Static URLs: after changing `static/diagrams/kit` or scene
    files, run `scripts/publish-code-assets.sh` and sync the changed and new
    `web/` files in the console. *Process.*
23. **Give the facilitator copy-paste commands**, one per line, labelled with the
    machine they run on (remote cloud desktop or local laptop). *Process.*
24. **Generated artefacts are never edited by hand.** Posters, stills, `.mmd`
    files, icons, heroes, recordings and clips are rebuilt by their tools; tests
    fail when they are stale. *Test.*

## Definition of done for a module

- [ ] Lessons follow tenets 1-9; the module is added to `CONVERTED`.
- [ ] Overview, per-command, sequence and architecture diagrams built (10-14).
- [ ] Verification run on a workshop instance: every reply matches (7).
- [ ] Browser track recorded; lesson recordings and per-command clips cut (17-18).
- [ ] Hero banner on the module page (19).
- [ ] Tests, render check and preview review pass; signed commits (21).
- [ ] Asset Static URLs published and synced (22).
