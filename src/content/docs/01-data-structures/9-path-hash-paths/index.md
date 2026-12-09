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

<!-- flix:start -->
**In Valkey Flix.** Playback settings are set for all movies, for premium movies, for 4K and for one title; the player needs them as one tree. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-09" title="Valkey Flix after lesson 9: the app reads 3 kinds of data structure from Valkey; this lesson adds ds:playback to the path hash" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-09">Open the animated diagram on its own page</a></figcaption></figure>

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

`PHSET` creates the playback key and writes three fields at the path `/movies`, the default settings for every movie. `FIELDS 3` is the number of field-value pairs that follow, and the reply is `OK`; writing the same field again overwrites it.

```bash
PHSET ds:playback /movies FIELDS 3 quality HD subtitles off autoplay on
```

![What PHSET does: PHSET stores three fields at /movies, the defaults for every movie](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/01.mp4" aria-label="Valkey Admin sending PHSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/01.mp4)

[Watch PHSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=1)

</details>

A longer path such as `/movies/premium` is a branch under `/movies` with its own fields, not a copy of them. The two paths keep separate settings, and writing one does not touch the other.

```bash
PHSET ds:playback /movies/premium FIELDS 1 quality 4K
```

![What PHSET does: A longer path is a branch of /movies with its own fields](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/02.mp4" aria-label="Valkey Admin sending PHSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/02.mp4)

[Watch PHSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=2)

</details>

`PHMSET` writes several paths in one command, each with its own `FIELDS n` group, so you can load a whole subtree in one round trip. The reply is a single `OK` for the whole command.

```bash
PHMSET ds:playback /movies/premium/4k FIELDS 1 hdr dolby-vision /movies/premium/4k/603 FIELDS 1 subtitles en /movies/kids FIELDS 2 autoplay off maxrating PG
```

![What PHMSET does: PHMSET writes three paths in one command, each with its own fields](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/03.mp4" aria-label="Valkey Admin sending PHMSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHMSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/03.mp4)

[Watch PHMSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=3)

</details>

`TYPE` shows that all these paths live under one key of its own type, `pathhash`. It is a distinct type, not a hash and not a string, so hash commands such as `HGET` do not work on it.

```bash
TYPE ds:playback
```

![What TYPE does: One key of type pathhash holds all five paths](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
pathhash
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/04.mp4" aria-label="Valkey Admin sending TYPE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TYPE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/04.mp4)

[Watch TYPE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=4)

</details>

3. Read and change fields at one path:

`PHGET` reads fields at exactly one path and does not look at its parents or children. The reply lists the values in the order you asked for them; a missing field or a missing path gives nil in that slot.

```bash
PHGET ds:playback /movies quality subtitles
```

![What PHGET does: PHGET reads two fields at /movies only; no parent or child is read](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "HD"
2) "off"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/05.mp4" aria-label="Valkey Admin sending PHGET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHGET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/05.mp4)

[Watch PHGET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=5)

</details>

`PHDEL` removes one field from one path and replies with how many fields it removed. `/movies/kids` keeps `autoplay`; if you removed its last field, the path itself would disappear.

```bash
PHDEL ds:playback /movies/kids maxrating
```

![What PHDEL does: PHDEL removes maxrating from /movies/kids; autoplay stays](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/06.mp4" aria-label="Valkey Admin sending PHDEL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHDEL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/06.mp4)

[Watch PHDEL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=6)

</details>

4. List and count paths, for the whole key and for one branch:

`PHPATHCOUNT` without options counts every path in the key. The result is 5 because a path counts only when it holds fields: if you had written only `/a/b/c`, `/a` and `/a/b` would not exist as paths.

```bash
PHPATHCOUNT ds:playback
```

![What PHPATHCOUNT does: Five paths hold fields, and the count includes /movies itself](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 5
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/07.mp4" aria-label="Valkey Admin sending PHPATHCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHPATHCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/07.mp4)

[Watch PHPATHCOUNT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=7)

</details>

`PHPATHSCAN` lists the paths in sorted order, parents before their children, and returns a cursor first. A cursor of `0` means the scan is complete, so you only call it again with the returned cursor when it is not `0`.

```bash
PHPATHSCAN ds:playback 0
```

![What PHPATHSCAN does: PHPATHSCAN lists the paths in sorted order; cursor 0 means done](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-08.svg)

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

`PREFIX` limits the count to one branch: the path itself plus everything below it, here `/movies/premium`, `/movies/premium/4k` and `/movies/premium/4k/603`. Because the branch is a contiguous part of the tree, the count does not look at `/movies` or `/movies/kids`.

```bash
PHPATHCOUNT ds:playback PREFIX /movies/premium
```

![What PHPATHCOUNT does: PREFIX counts one branch: /movies/premium and the two paths below it](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/09.mp4" aria-label="Valkey Admin sending PHPATHCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHPATHCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/09.mp4)

[Watch PHPATHCOUNT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=9)

</details>

`PHPATHEXISTS` answers 1 or 0 for one path and never reads its fields. `/movies/premium/hd` was never written, so the reply is `0`; asking about a branch that has only children below it is also `0`.

```bash
PHPATHEXISTS ds:playback /movies/premium/hd
```

![What PHPATHEXISTS does: /movies/premium/hd was never written, so PHPATHEXISTS returns 0](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/path-hash-paths/10.mp4" aria-label="Valkey Admin sending PHPATHEXISTS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PHPATHEXISTS in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/path-hash-paths/10.mp4)

[Watch PHPATHEXISTS in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/path-hash-paths&step=10)

</details>

5. Delete the premium branch, including every path under it:

`WITHSUBPATHS` makes the delete cover the whole branch: `/movies/premium` and its two descendants go in one atomic command, and the reply is the number of paths removed. Without it, only `/movies/premium` itself would be removed and its subpaths would stay.

```bash
PHPATHDEL ds:playback /movies/premium WITHSUBPATHS
```

![What PHPATHDEL does: WITHSUBPATHS removes the branch: three paths in one atomic command](/static/diagrams/lessons/01-data-structures/path-hash-paths/step-11.svg)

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
