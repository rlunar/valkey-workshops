---
title: "21. Streams: follow new entries"
sidebar:
  order: 410
---

## Outcome

You can read entries after an ID you saw, read several streams in one call, and wait on the server for the next entry instead of polling.

**Time:** 7 minutes

## Real-life use case

A "continue watching" service follows the playback stream: on start it reads everything after the last ID it processed, then waits for new events. One blocked connection per service replaces a polling loop, and the service gets each new event within a millisecond.

<!-- flix:start -->
**In Valkey Flix.** The sidebar's activity feed reads the newest playback events, the way a reader follows a stream. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-21" title="Valkey Flix after lesson 21: the app reads 8 kinds of data structure from Valkey; this lesson adds ds:events:playback to the pub/sub · streams" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-21">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    viewer(["Viewer<br/>browser"])
    app["Valkey Flix<br/>Streamlit app"]
    valkey[("Valkey Bundle<br/>127.0.0.1:16379")]
    strings[["Strings<br/>titles · views · locks"]]
    hashes[["Hashes<br/>movies · rentals"]]
    pathhash[["Path Hash<br/>playback settings"]]
    lists[["Lists<br/>recent · jobs"]]
    sets[["Sets<br/>genres · watched"]]
    zsets[["Sorted sets<br/>top 10 · titles"]]
    counting[["Bitmaps · HLL · Geo<br/>active · unique"]]
    events[["Pub/Sub · Streams<br/>playback events"]]
    viewer -->|"pages"| app
    app -->|"GLIDE"| valkey
    valkey --> strings
    valkey --> hashes
    valkey --> pathhash
    valkey --> lists
    valkey --> sets
    valkey --> zsets
    valkey --> counting
    valkey --> events
```

</details>

<!-- flix:end -->

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-read" title="The playback stream: a blocked XREAD with $ receives the entry appended after it started waiting" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-read">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["XREAD COUNT 2 STREAMS ds:events:playback 0<br/>→ 1) 1) 'ds:events:playback'"]
    s2["XREAD STREAMS ds:events:playback 1800000020000-0<br/>→ 1) 1) 'ds:events:playback'"]
    s3["XREAD COUNT 1 STREAMS ds:events:playback ds:events:demo 0 0<br/>→ 1) 1) 'ds:events:playback'"]
    s4["XREAD BLOCK 60000 STREAMS ds:events:playback $  (terminal 2)<br/>→ (waiting)"]
    s5["XADD ds:events:playback 1800000040000-0 user 9 movie 155 action play position 0<br/>→ '1800000040000-0'"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-read-sequence" title="XREAD returns entries after the ID you give; with BLOCK and $ the reader waits on the server for the next entry" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-read-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant svc as Resume service
    participant valkey as Valkey
    participant player as Player
    Note left of svc: t = 0 s
    svc->>valkey: XREAD COUNT 2 STREAMS ds:events:playback 0
    valkey-->>svc: 2 entries
    Note over valkey: 3 entries, unchanged
    Note left of svc: t = 1 s
    svc->>valkey: XREAD STREAMS ds:events:playback 1800000020000-0
    valkey-->>svc: 1 entry
    Note left of svc: t = 2 s
    svc->>valkey: XREAD BLOCK 60000 STREAMS ds:events:playback $
    Note over valkey: reader waiting
    Note left of svc: t = 4 s
    player->>valkey: XADD … 1800000040000-0 user 9 movie 155 …
    valkey-->>player: "1800000040000-0"
    Note left of svc: t = 4 s
    valkey->>svc: 1800000040000-0 user 9 …
    Note left of svc: t = 5 s
    svc->>valkey: XREAD BLOCK 60000 STREAMS ds:events:playback 1800000040000-0
    Note over valkey: reader waiting after 1800000040000-0
```

</details>

## Do it

<!-- cli-only: a blocking XREAD holds its connection open while it waits, so the reader runs in a terminal -->

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-read.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-read.mp4). Recorded with rrweb on the workshop instance.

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

2. Read from the start, and then only after an ID you already processed:

`0` means every entry with an ID above `0-0`, so this reads from the start; `COUNT 2` returns the oldest two entries that lesson 20 left in the stream. The reply is a list with one item per stream, holding the key and its entries. Valkey keeps nothing about this client, so reading removes nothing and records no position.

```bash
XREAD COUNT 2 STREAMS ds:events:playback 0
```

![What XREAD does: 0 means from the beginning; COUNT 2 returns the oldest two; nothing is removed](/static/diagrams/lessons/01-data-structures/streams-read/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "ds:events:playback"
   2) 1) 1) "1800000012000-0"
         2) 1) "user"
            2) "42"
            …
      2) 1) "1800000020000-0"
         2) 1) "user"
            2) "7"
            …
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-read/01.mp4" aria-label="Valkey Admin sending XREAD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XREAD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-read/01.mp4)

[Watch XREAD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-read&step=1)

</details>

`XREAD` returns only entries with an ID strictly greater than the one you pass. The client keeps the last ID it processed and sends it with the next call, so here only the newest entry comes back. If nothing is newer, the reply is nil.

```bash
XREAD STREAMS ds:events:playback 1800000020000-0
```

![What XREAD does: Only entries with an ID above 1800000020000-0: the client keeps that ID as its position](/static/diagrams/lessons/01-data-structures/streams-read/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "ds:events:playback"
   2) 1) 1) "1800000030000-0"
         …
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-read/02.mp4" aria-label="Valkey Admin sending XREAD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XREAD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-read/02.mp4)

[Watch XREAD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-read&step=2)

</details>

All keys are listed after `STREAMS`, followed by one starting ID for each key in the same order. `COUNT 1` applies to each stream, so the reply holds one entry from each.

```bash
XREAD COUNT 1 STREAMS ds:events:playback ds:events:demo 0 0
```

![What XREAD does: Several streams in one call, each from its own ID; COUNT 1 applies to each stream](/static/diagrams/lessons/01-data-structures/streams-read/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "ds:events:playback"
   2) 1) 1) "1800000012000-0" …
2) 1) "ds:events:demo"
   2) 1) 1) "1795822053330-0" …
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-read/03.mp4" aria-label="Valkey Admin sending XREAD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XREAD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-read/03.mp4)

[Watch XREAD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-read&step=3)

</details>

3. In a second terminal tab, wait for the next new entry. `$` means "only entries added from now on"; the command waits up to 60 seconds. A waiting reader keeps its connection busy, so it runs in a terminal:

`BLOCK 60000` parks the connection on the server for up to 60000 ms until an entry arrives, and the reply is nil if the time runs out. `$` is replaced by the stream's last ID when the command arrives, so only entries added after that count. Without `BLOCK`, `$` returns nil at once. The backslash keeps the inner shell from expanding `$`.

```bash
docker exec -it valkey-bundle sh -c 'VALKEYCLI_AUTH="$VALKEY_PASSWORD" exec valkey-cli XREAD BLOCK 60000 STREAMS ds:events:playback \$'
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(the command waits)
```

</details>

4. Back in your first console, append an event within the 60 seconds:

This append goes to the waiting reader as soon as it is written, with no polling. The reader's next call should pass this ID instead of `$`, so entries added between two calls are not missed. The reply here is only the new ID.

```bash
XADD ds:events:playback 1800000040000-0 user 9 movie 155 action play position 0
```

![What XADD does: The new entry wakes the waiting reader, which receives it at once](/static/diagrams/lessons/01-data-structures/streams-read/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000040000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-read/04.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-read/04.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-read&step=5)

</details>

Terminal 2 prints the new entry and the time it waited, then returns to the shell:

<details class="vk-expand"><summary>Expected output in terminal 2</summary>

```text
1) 1) "ds:events:playback"
   2) 1) 1) "1800000040000-0"
         2) 1) "user"
            2) "9"
            3) "movie"
            4) "155"
            …
(2.00s)
```

</details>

## Check

The entry the reader received is the newest in the stream:

```bash
XREVRANGE ds:events:playback + - COUNT 1
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "1800000040000-0"
   2) 1) "user"
      2) "9"
      …
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-read/05.mp4" aria-label="Valkey Admin sending XREVRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XREVRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-read/05.mp4)

</details>

## Why it works

`XREAD` never changes the stream; each reader remembers its own position (the last ID it processed), so any number of readers can follow the same stream independently, like several services each reading a log. With `BLOCK`, the server parks the connection and wakes it when `XADD` adds an entry after the reader's ID; `$` stands for the stream's last ID at the time of the call, so pass the last ID you received on the next call to avoid missing entries in between. When several workers must share the work instead of each reading everything, use a consumer group (next lesson).

## Next

[22. Streams: consumer groups](../22-streams-groups/)
