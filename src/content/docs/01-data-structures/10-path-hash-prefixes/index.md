---
title: "10. Path Hash: longest-prefix lookups"
sidebar:
  order: 300
---

## Outcome

You can resolve a setting from the most specific path that defines it, with one `PHPREFIXES` call.

**Time:** 7 minutes

## Real-life use case

Settings are inherited: a 4K premium movie gets the 4K tier's HDR setting, the premium tier's quality, and the defaults for everything else, unless the movie overrides them. URL routing tables, IP prefix rules and folder permissions work the same way: find the most specific rule that matches.

<!-- flix:start -->
**In Valkey Flix.** The movie page resolves its playback settings with one `PHPREFIXES` call: the deepest path that sets a field wins. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-10" title="Valkey Flix after lesson 10: the app reads 3 kinds of data structure from Valkey; this lesson adds ds:playback to the path hash" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-10">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    viewer(["Viewer<br/>browser"])
    app["Valkey Flix<br/>Streamlit app"]
    valkey[("Valkey Bundle<br/>127.0.0.1:16379")]
    strings[["Strings<br/>titles · views · locks"]]
    hashes[["Hashes<br/>movies · rentals"]]
    pathhash[["Path Hash<br/>playback settings"]]
    viewer -->|"pages"| app
    app -->|"GLIDE"| valkey
    valkey --> strings
    valkey --> hashes
    valkey --> pathhash
```

</details>

<!-- flix:end -->

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-prefixes" title="The four ancestors of /movies/premium/4k/603, deepest first, each with its fields" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-prefixes">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["PHMSET ds:playback /movies FIELDS 3 quality HD subtitles off autoplay on /movies/premium FIELDS 1 quality 4K /movies/premium/4k FIELDS 1 hdr dolby-vision /movies/premium/4k/603 FIELDS 1 subtitles en<br/>→ OK"]
    s2["PHPREFIXES ds:playback /movies/premium/4k/603<br/>→ 1) '/movies/premium/4k/603'"]
    s3["PHPREFIXES ds:playback /movies/premium/4k/603 WITHVALUES<br/>→ 1) 1) '/movies/premium/4k/603'"]
    s4["PHPREFIXES ds:playback /movies/premium/4k/603 FIELDS 2 quality subtitles<br/>→ 1) 1) '/movies/premium/4k/603'"]
    s5["PHPREFIXES ds:playback /movies/premium/4k/27205 COUNT 1 WITHVALUES<br/>→ 1) 1) '/movies/premium/4k'"]
    s6["PHPREFIXES ds:playback /shows/1399<br/>→ (empty array)"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-prefixes.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-prefixes.mp4). Recorded with rrweb on the workshop instance.

</details>

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
docker exec -it valkey-bundle sh -c 'VALKEYCLI_AUTH="$VALKEY_PASSWORD" exec valkey-cli'
```

<details class="vk-expand"><summary>Expected response</summary>

```text
127.0.0.1:6379>
```

</details>

Paste one command at a time at the prompt.

</div>

</div>

2. Rebuild the premium branch from the last lesson (skip this if you did not delete it):

`PHMSET` writes one path per level of the tree in a single command: the defaults in `/movies`, the premium tier, the 4K tier, and the settings of movie 603. Writing a path that already exists overwrites only the fields you name, so running this again after the previous lesson is safe.

```bash
PHMSET ds:playback /movies FIELDS 3 quality HD subtitles off autoplay on /movies/premium FIELDS 1 quality 4K /movies/premium/4k FIELDS 1 hdr dolby-vision /movies/premium/4k/603 FIELDS 1 subtitles en
```

![What PHMSET does: PHMSET rewrites the four levels of the tree in one command](/static/diagrams/lessons/01-data-structures/path-hash-prefixes/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-prefixes/01.mp4" aria-label="Valkey Admin sending PHMSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHMSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-prefixes/01.mp4)

[Watch PHMSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-prefixes&step=1)

</details>

3. List every stored ancestor of movie 603, deepest first, then with their fields:

`PHPREFIXES` takes a path and returns every stored path that is a prefix of it, deepest first, so the most specific setting for movie 603 comes before the general one. Valkey walks the tree once from the root along your path; it does not scan the other paths in the key.

```bash
PHPREFIXES ds:playback /movies/premium/4k/603
```

![What PHPREFIXES does: PHPREFIXES lists the stored ancestors of the path, deepest first](/static/diagrams/lessons/01-data-structures/path-hash-prefixes/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "/movies/premium/4k/603"
2) "/movies/premium/4k"
3) "/movies/premium"
4) "/movies"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-prefixes/02.mp4" aria-label="Valkey Admin sending PHPREFIXES and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHPREFIXES in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-prefixes/02.mp4)

[Watch PHPREFIXES in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-prefixes&step=2)

</details>

`WITHVALUES` adds each path's fields to the reply, so one call returns the whole chain of settings that apply to movie 603. The reply is a nested list: for each path, its name and then a flat list of field and value. The application keeps the first value it sees for each field name, which is the deepest one.

```bash
PHPREFIXES ds:playback /movies/premium/4k/603 WITHVALUES
```

![What PHPREFIXES does: WITHVALUES adds each ancestor's fields: the whole chain in one call](/static/diagrams/lessons/01-data-structures/path-hash-prefixes/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "/movies/premium/4k/603"
   2) 1) "subtitles"
      2) "en"
2) 1) "/movies/premium/4k"
   …
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-prefixes/03.mp4" aria-label="Valkey Admin sending PHPREFIXES and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHPREFIXES in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-prefixes/03.mp4)

[Watch PHPREFIXES in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-prefixes&step=3)

</details>

Valkey Admin shows nested replies with numbered paths: `0.0` is the first ancestor's path and `0.1.0.key` / `0.1.0.value` its first field.

<img src="/static/img/en/01-data-structures/admin/sendcommand-phprefixes.png" alt="Valkey Admin Send Command showing a PHPREFIXES WITHVALUES reply as numbered paths 0.0, 0.1.0.key and 0.1.0.value" width="800" loading="lazy" decoding="async" />

4. Ask only for the fields you need. Each ancestor returns one value per field, or `nil`:

`FIELDS 2 quality subtitles` returns only these two fields for every ancestor, in that order, and `nil` where the path does not have the field. Reading the chain from the movie upwards, the first non-nil value wins: `en` for subtitles at the movie, `4K` for quality at the premium tier.

```bash
PHPREFIXES ds:playback /movies/premium/4k/603 FIELDS 2 quality subtitles
```

![What PHPREFIXES does: From the movie upwards, the first non-nil value of each field wins](/static/diagrams/lessons/01-data-structures/path-hash-prefixes/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "/movies/premium/4k/603"
   2) 1) (nil)
      2) "en"
2) 1) "/movies/premium/4k"
   2) 1) (nil)
      2) (nil)
3) 1) "/movies/premium"
   2) 1) "4K"
      2) (nil)
4) 1) "/movies"
   2) 1) "HD"
      2) "off"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-prefixes/04.mp4" aria-label="Valkey Admin sending PHPREFIXES and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHPREFIXES in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-prefixes/04.mp4)

[Watch PHPREFIXES in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-prefixes&step=4)

</details>

5. Look up a movie that has no path of its own, and a path outside the tree:

Movie 27205 has no path of its own, but `PHPREFIXES` still answers with the closest stored ancestor, `/movies/premium/4k`: this is the longest-prefix match. `COUNT 1` stops after the first, deepest, match, so you get only the most specific settings and not the whole chain.

```bash
PHPREFIXES ds:playback /movies/premium/4k/27205 COUNT 1 WITHVALUES
```

![What PHPREFIXES does: 27205 has no path: COUNT 1 returns only the deepest ancestor, the 4K tier](/static/diagrams/lessons/01-data-structures/path-hash-prefixes/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "/movies/premium/4k"
   2) 1) "hdr"
      2) "dolby-vision"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-prefixes/05.mp4" aria-label="Valkey Admin sending PHPREFIXES and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHPREFIXES in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-prefixes/05.mp4)

[Watch PHPREFIXES in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-prefixes&step=5)

</details>

No stored path is a prefix of `/shows/1399`, so the reply is an empty array, not an error and not nil. Treat an empty reply as "no configuration for this branch" and fall back to your built-in defaults.

```bash
PHPREFIXES ds:playback /shows/1399
```

![What PHPREFIXES does: No stored path is a prefix of /shows/1399, so the reply is empty](/static/diagrams/lessons/01-data-structures/path-hash-prefixes/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(empty array)
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-prefixes/06.mp4" aria-label="Valkey Admin sending PHPREFIXES and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHPREFIXES in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-prefixes/06.mp4)

[Watch PHPREFIXES in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-prefixes&step=6)

</details>

## Check

`EXCLUDESELF` returns only the strict ancestors:

```bash
PHPREFIXES ds:playback /movies/premium/4k/603 EXCLUDESELF
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "/movies/premium/4k"
2) "/movies/premium"
3) "/movies"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-prefixes/07.mp4" aria-label="Valkey Admin sending PHPREFIXES and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHPREFIXES in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-prefixes/07.mp4)

</details>

## Why it works

`PHPREFIXES` walks the radix tree once from the root to the query path and returns each stored path it passes, so its cost grows mainly with the length of the path, not with the number of paths in the key. With one hash key per level, the same lookup needs one `HGETALL` per ancestor and the application has to build every ancestor name. Matching is by bytes: `/movies/kidsroom` also matches `/movies/kids`. If paths must match whole segments only, end every stored path and every query with `/`. `LENGTHS` returns prefix lengths instead of paths, and `MAXPATHLEN` skips stored paths longer than the given number of bytes.

## Next

[11. Lists: recently watched](../11-lists/)
