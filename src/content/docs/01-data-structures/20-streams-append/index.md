---
title: "20. Streams: append, read and trim"
sidebar:
  order: 400
---

## Outcome

You can append events to a stream with automatic or explicit IDs, read ranges by ID or time, delete single entries, and cap the stream by length or by age.

**Time:** 9 minutes

## Real-life use case

Playback events (play, pause, seek, stop) feed "continue watching", billing and analytics. A stream keeps them in order with a time-based ID, so a service can read the last hour, resume after a restart, or replay a range, and old events are trimmed instead of piling up.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append" title="A playback stream of five entries ordered by ID; XRANGE reads three of them by time" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["XADD ds:events:demo * hello world<br/>→ '1795822053330-0'"]
    s2["XADD ds:events:demo 1-0 hello again<br/>→ (error) ERR The ID specified in XADD is equal or smaller than the target stream top item"]
    s3["XADD ds:events:playback 1800000000000-0 user 42 movie 603 action play position 0<br/>→ '1800000000000-0'"]
    s4["XADD ds:events:playback 1800000005000-0 user 42 movie 603 action pause position 1835<br/>→ '1800000005000-0'"]
    s5["XADD ds:events:playback 1800000009000-0 user 7 movie 27205 action play position 0<br/>→ '1800000009000-0'"]
    s6["XADD ds:events:playback 1800000012000-0 user 42 movie 603 action play position 1835<br/>→ '1800000012000-0'"]
    s7["XADD ds:events:playback 1800000020000-0 user 7 movie 27205 action stop position 600<br/>→ '1800000020000-0'"]
    s8["XLEN ds:events:playback<br/>→ (integer) 5"]
    s9["XRANGE ds:events:playback 1800000005000 1800000012000<br/>→ 1) 1) '1800000005000-0'"]
    s10["XRANGE ds:events:playback (1800000005000-0 + COUNT 2<br/>→ 1) 1) '1800000009000-0'"]
    s11["XREVRANGE ds:events:playback + - COUNT 1<br/>→ 1) 1) '1800000020000-0'"]
    s12["XDEL ds:events:playback 1800000009000-0<br/>→ (integer) 1"]
    s13["XTRIM ds:events:playback MAXLEN 3<br/>→ (integer) 1"]
    s14["XADD ds:events:playback MAXLEN ~ 1000 1800000030000-0 user 42 movie 603 action stop position 2400<br/>→ '1800000030000-0'"]
    s15["XTRIM ds:events:playback MINID 1800000012000<br/>→ (integer) 1"]
    s16["XADD ds:events:none NOMKSTREAM * a b<br/>→ (nil)"]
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
    s11 --> s12
    s12 --> s13
    s13 --> s14
    s14 --> s15
    s15 --> s16
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append-sequence" title="XADD appends entries in ID order; readers read ranges by ID or time without removing them; trimming keeps a window" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant player as Player
    participant valkey as Valkey
    participant reader as Analytics
    player->>valkey: XADD ds:events:playback 1800000000000-0 …
    valkey-->>player: "1800000000000-0"
    player->>valkey: XADD … 1800000005000-0 … 1800000020000-0
    valkey-->>player: IDs in order
    Note over valkey: 5 entries
    reader->>valkey: XRANGE … 1800000005000 1800000012000
    valkey-->>reader: 3 entries
    player->>valkey: XDEL ds:events:playback 1800000009000-0
    valkey-->>player: (integer) 1
    player->>valkey: XTRIM ds:events:playback MAXLEN 3
    valkey-->>player: (integer) 1
    player->>valkey: XTRIM … MINID 1800000012000
    valkey-->>player: (integer) 1
    Note over valkey: 3 entries left
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append.mp4). Recorded with rrweb on the workshop instance.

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

2. Let Valkey choose an ID, and see that IDs only grow:

```bash
XADD ds:events:demo * hello world
```

![What XADD * does: * means: use the current time in milliseconds, then a sequence number; yours differs](/static/diagrams/lessons/01-data-structures/streams-append/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1795822053330-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/01.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/01.mp4)

[Watch XADD * in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=1)

</details>

```bash
XADD ds:events:demo 1-0 hello again
```

![What the rejected XADD does: An ID lower than the last one is refused](/static/diagrams/lessons/01-data-structures/streams-append/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(error) ERR The ID specified in XADD is equal or smaller than the target stream top item
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/02.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/02.mp4)

[Watch the rejected XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=2)

</details>

3. Append five playback events with explicit IDs. This lesson uses fixed IDs, so your replies match the ones shown; an application normally lets Valkey choose the ID with `*`.

```bash
XADD ds:events:playback 1800000000000-0 user 42 movie 603 action play position 0
```

![What XADD does: The first event: user 42 plays 603](/static/diagrams/lessons/01-data-structures/streams-append/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000000000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/03.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/03.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=3)

</details>

```bash
XADD ds:events:playback 1800000005000-0 user 42 movie 603 action pause position 1835
```

![What XADD does: Pause at 1835 seconds](/static/diagrams/lessons/01-data-structures/streams-append/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000005000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/04.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/04.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=4)

</details>

```bash
XADD ds:events:playback 1800000009000-0 user 7 movie 27205 action play position 0
```

![What XADD does: Another user](/static/diagrams/lessons/01-data-structures/streams-append/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000009000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/05.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/05.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=5)

</details>

```bash
XADD ds:events:playback 1800000012000-0 user 42 movie 603 action play position 1835
```

![What XADD does: User 42 resumes](/static/diagrams/lessons/01-data-structures/streams-append/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000012000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/06.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/06.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=6)

</details>

```bash
XADD ds:events:playback 1800000020000-0 user 7 movie 27205 action stop position 600
```

![What XADD does: User 7 stops](/static/diagrams/lessons/01-data-structures/streams-append/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000020000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/07.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/07.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=7)

</details>

```bash
XLEN ds:events:playback
```

![What XLEN does: XLEN counts the entries](/static/diagrams/lessons/01-data-structures/streams-append/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 5
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/08.mp4" aria-label="Valkey Admin sending XLEN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XLEN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/08.mp4)

[Watch XLEN in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=8)

</details>

4. Read by ID or by time. A bare number is milliseconds, so it reads a time window:

```bash
XRANGE ds:events:playback 1800000005000 1800000012000
```

![What XRANGE does: From 1800000005000 to 1800000012000 ms: three entries](/static/diagrams/lessons/01-data-structures/streams-append/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "1800000005000-0"
   2) 1) "user"
      2) "42"
      …
2) 1) "1800000009000-0"
   2) 1) "user"
      2) "7"
      …
3) 1) "1800000012000-0"
   2) 1) "user"
      2) "42"
      …
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/09.mp4" aria-label="Valkey Admin sending XRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/09.mp4)

[Watch XRANGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=9)

</details>

```bash
XRANGE ds:events:playback (1800000005000-0 + COUNT 2
```

![What XRANGE does: ( excludes the start, so you can page: start after the last ID you saw](/static/diagrams/lessons/01-data-structures/streams-append/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "1800000009000-0"
   2) 1) "user"
      2) "7"
      …
2) 1) "1800000012000-0"
   2) 1) "user"
      2) "42"
      …
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/10.mp4" aria-label="Valkey Admin sending XRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/10.mp4)

[Watch XRANGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=10)

</details>

```bash
XREVRANGE ds:events:playback + - COUNT 1
```

![What XREVRANGE does: XREVRANGE reads newest first: the latest event](/static/diagrams/lessons/01-data-structures/streams-append/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "1800000020000-0"
   2) 1) "user"
      2) "7"
      …
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/11.mp4" aria-label="Valkey Admin sending XREVRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XREVRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/11.mp4)

[Watch XREVRANGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=11)

</details>

5. Delete one entry, and cap the stream by length:

```bash
XDEL ds:events:playback 1800000009000-0
```

![What XDEL does: XDEL removes one entry, for example a privacy request](/static/diagrams/lessons/01-data-structures/streams-append/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/12.mp4" aria-label="Valkey Admin sending XDEL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XDEL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/12.mp4)

[Watch XDEL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=12)

</details>

```bash
XTRIM ds:events:playback MAXLEN 3
```

![What XTRIM does: XTRIM keeps the newest 3 entries; the oldest goes](/static/diagrams/lessons/01-data-structures/streams-append/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/13.mp4" aria-label="Valkey Admin sending XTRIM and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XTRIM in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/13.mp4)

[Watch XTRIM in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=13)

</details>

```bash
XADD ds:events:playback MAXLEN ~ 1000 1800000030000-0 user 42 movie 603 action stop position 2400
```

![What XADD does: XADD … MAXLEN ~ caps the length as it appends; ~ trims in whole blocks, which is cheaper](/static/diagrams/lessons/01-data-structures/streams-append/step-14.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000030000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/14.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/14.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=14)

</details>

6. Cap the stream by age, and append only to a stream that exists:

```bash
XTRIM ds:events:playback MINID 1800000012000
```

![What XTRIM does: MINID removes entries older than an ID: time-based retention](/static/diagrams/lessons/01-data-structures/streams-append/step-15.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/15.mp4" aria-label="Valkey Admin sending XTRIM and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XTRIM in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/15.mp4)

[Watch XTRIM in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=15)

</details>

```bash
XADD ds:events:none NOMKSTREAM * a b
```

![What XADD does: NOMKSTREAM: append only if the stream exists, so a typo cannot create a new stream](/static/diagrams/lessons/01-data-structures/streams-append/step-16.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(nil)
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/16.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/16.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=16)

</details>

## Check

Three entries are left; six were ever added:

```bash
XINFO STREAM ds:events:playback
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "length"
 2) (integer) 3
 …
 7) "last-generated-id"
 8) "1800000030000-0"
 …
11) "entries-added"
12) (integer) 6
 …
15) "groups"
16) (integer) 0
 …
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/17.mp4" aria-label="Valkey Admin sending XINFO and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XINFO in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/17.mp4)

</details>

## Why it works

A stream stores entries in a radix tree of compact blocks keyed by ID, so appending and reading a range by ID are fast, and many small entries share memory efficiently. Each entry is a small set of field-value pairs. Because the ID starts with milliseconds, every ID is also a timestamp: `XRANGE` with bare numbers reads a time window, and `XTRIM … MINID` keeps a time window. Trimming with `~` lets Valkey remove whole blocks at once, so the length can be slightly above the cap. Valkey Admin shows the nested replies of stream commands as numbered paths, like other nested replies.

## Next

[21. Streams: follow new entries](../21-streams-read/)
