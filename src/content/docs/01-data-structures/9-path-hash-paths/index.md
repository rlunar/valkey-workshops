---
title: "9. Path Hash: paths with fields"
sidebar:
  order: 290
---

## Outcome

You can store fields at many paths inside one Path Hash key, list and count a subtree, and delete a whole branch with one command.

**Time:** 8 minutes

## Real-life use case

A streaming service configures playback per catalog branch: all movies, the premium tier, the 4K titles in it, a single movie. Path Hash, new in Valkey 9.2, keeps that whole tree in one key, so listing or deleting a branch is one command instead of a `SCAN` over many hash keys.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths" title="The playback key as a path tree with fields per path" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["PHSET ds:playback /movies FIELDS 3 quality HD subtitles off autoplay on<br/>→ OK"]
    s2["PHSET ds:playback /movies/premium FIELDS 1 quality 4K<br/>→ OK"]
    s3["PHMSET ds:playback /movies/premium/4k FIELDS 1 hdr dolby-vision /movies/premium/4k/603 FIELDS 1 subtitles en /movies/kids FIELDS 2 autoplay off maxrating PG<br/>→ OK"]
    s4["TYPE ds:playback<br/>→ pathhash"]
    s5["PHGET ds:playback /movies quality subtitles<br/>→ 1) 'HD'"]
    s6["PHDEL ds:playback /movies/kids maxrating<br/>→ (integer) 1"]
    s7["PHPATHCOUNT ds:playback<br/>→ (integer) 5"]
    s8["PHPATHSCAN ds:playback 0<br/>→ 1) '0'"]
    s9["PHPATHCOUNT ds:playback PREFIX /movies/premium<br/>→ (integer) 3"]
    s10["PHPATHEXISTS ds:playback /movies/premium/hd<br/>→ (integer) 0"]
    s11["PHPATHDEL ds:playback /movies/premium WITHSUBPATHS<br/>→ (integer) 3"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
    s6 --> s7
    s7 --> s8
    s8 --> s9
    s9 --> s10
    s10 --> s11
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths.mp4). Recorded with rrweb on the workshop instance.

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

2. Store settings at five paths. `PHSET` writes one path; `PHMSET` writes several:

```bash
PHSET ds:playback /movies FIELDS 3 quality HD subtitles off autoplay on
```

![What PHSET does: PHSET stores three fields at the path /movies](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/01.mp4" aria-label="Valkey Admin sending PHSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/01.mp4)

[Watch PHSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=1)

</details>

```bash
PHSET ds:playback /movies/premium FIELDS 1 quality 4K
```

![What PHSET does: A longer path is a branch of /movies](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/02.mp4" aria-label="Valkey Admin sending PHSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/02.mp4)

[Watch PHSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=2)

</details>

```bash
PHMSET ds:playback /movies/premium/4k FIELDS 1 hdr dolby-vision /movies/premium/4k/603 FIELDS 1 subtitles en /movies/kids FIELDS 2 autoplay off maxrating PG
```

![What PHMSET does: PHMSET writes three paths in one command](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/03.mp4" aria-label="Valkey Admin sending PHMSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHMSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/03.mp4)

[Watch PHMSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=3)

</details>

```bash
TYPE ds:playback
```

![What TYPE does: One key, type pathhash](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
pathhash
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/04.mp4" aria-label="Valkey Admin sending TYPE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TYPE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/04.mp4)

[Watch TYPE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=4)

</details>

3. Read and change fields at one path:

```bash
PHGET ds:playback /movies quality subtitles
```

![What PHGET does: PHGET reads fields at one path](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "HD"
2) "off"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/05.mp4" aria-label="Valkey Admin sending PHGET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHGET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/05.mp4)

[Watch PHGET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=5)

</details>

```bash
PHDEL ds:playback /movies/kids maxrating
```

![What PHDEL does: PHDEL removes one field from one path](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/06.mp4" aria-label="Valkey Admin sending PHDEL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHDEL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/06.mp4)

[Watch PHDEL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=6)

</details>

4. List and count paths, for the whole key and for one branch:

```bash
PHPATHCOUNT ds:playback
```

![What PHPATHCOUNT does: Five paths in the key](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 5
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/07.mp4" aria-label="Valkey Admin sending PHPATHCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHPATHCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/07.mp4)

[Watch PHPATHCOUNT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=7)

</details>

```bash
PHPATHSCAN ds:playback 0
```

![What PHPATHSCAN does: PHPATHSCAN lists paths in sorted order with a cursor](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "/movies"
   2) "/movies/kids"
   3) "/movies/premium"
   4) "/movies/premium/4k"
   5) "/movies/premium/4k/603"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/08.mp4" aria-label="Valkey Admin sending PHPATHSCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHPATHSCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/08.mp4)

[Watch PHPATHSCAN in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=8)

</details>

```bash
PHPATHCOUNT ds:playback PREFIX /movies/premium
```

![What PHPATHCOUNT does: PREFIX limits the count to one branch](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/09.mp4" aria-label="Valkey Admin sending PHPATHCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHPATHCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/09.mp4)

[Watch PHPATHCOUNT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=9)

</details>

```bash
PHPATHEXISTS ds:playback /movies/premium/hd
```

![What PHPATHEXISTS does: No such path](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/10.mp4" aria-label="Valkey Admin sending PHPATHEXISTS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHPATHEXISTS in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/10.mp4)

[Watch PHPATHEXISTS in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=10)

</details>

5. Delete the premium branch, including every path under it:

```bash
PHPATHDEL ds:playback /movies/premium WITHSUBPATHS
```

![What PHPATHDEL does: One command removes the branch and its two subpaths](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/11.mp4" aria-label="Valkey Admin sending PHPATHDEL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHPATHDEL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/11.mp4)

[Watch PHPATHDEL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=11)

</details>

## Check

Two paths are left:

```bash
PHPATHSCAN ds:playback 0
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "/movies"
   2) "/movies/kids"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/12.mp4" aria-label="Valkey Admin sending PHPATHSCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHPATHSCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/12.mp4)

</details>

## Why it works

A Path Hash stores its paths in a radix tree, which shares the common beginning of paths: `/movies/premium` and `/movies/premium/4k` share 15 bytes. That makes a branch a contiguous part of the tree, so counting, scanning or deleting it touches only that part. The alternative, one hash key per path (`ds:playback:/movies/premium`), needs `SCAN MATCH` plus one `DEL` per key to remove a branch, and is not atomic. Valkey Admin's Key Browser shows `ds:playback` with type `PATHHASH` and its size; read its contents with Send Command.

## Next

[10. Path Hash: longest-prefix lookups](../10-path-hash-prefixes/)
