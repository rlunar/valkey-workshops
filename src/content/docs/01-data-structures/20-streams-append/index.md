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

<!-- flix:start -->
**In Valkey Flix.** Every play, pause and stop is appended to a stream; the sidebar counts the lesson's events, and **Play** in the app appends to `flix:events:playback`. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-20" title="Valkey Flix after lesson 20: the app reads 8 kinds of data structure from Valkey; this lesson adds ds:events:playback to the pub/sub · streams" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-20">Open the animated diagram on its own page</a></figcaption></figure>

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
    Note over valkey: 1 entry
    player->>valkey: XADD … 1800000005000-0 … 1800000020000-0
    valkey-->>player: IDs in order
    Note over valkey: 5 entries, in ID order
    reader->>valkey: XRANGE … 1800000005000 1800000012000
    valkey-->>reader: 3 entries
    Note over valkey: still 5 entries
    player->>valkey: XDEL ds:events:playback 1800000009000-0
    valkey-->>player: (integer) 1
    Note over valkey: 4 entries
    player->>valkey: XTRIM ds:events:playback MAXLEN 3
    valkey-->>player: (integer) 1
    Note over valkey: 3 entries
    player->>valkey: XADD … MAXLEN ~ 1000 1800000030000-0 …
    valkey-->>player: "1800000030000-0"
    Note over valkey: 4 entries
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

`*` asks Valkey to build the ID: the server clock in milliseconds, a dash, and a sequence number that counts up when several entries share a millisecond. The key does not exist, so this creates it as a stream (encoding `stream`, a radix tree of small blocks of entries). The reply is the new ID, and yours differs from the one shown.

```bash
XADD ds:events:demo * hello world
```

![What XADD * does: * builds the ID from the clock in ms plus a sequence number; yours differs](/static/diagrams/lessons/01-data-structures/streams-append/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1795822053330-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/01.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/01.mp4)

[Watch XADD * in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=1)

</details>

An explicit ID must be greater than the last ID in the stream, and `0-0` is never allowed. This one is far lower than the clock-based ID above, so Valkey returns an error and the stream does not change. That rule is what keeps entries in ID order even when producers disagree about the time.

```bash
XADD ds:events:demo 1-0 hello again
```

![What the rejected XADD does: ID 1-0 is lower than the last ID, so XADD is refused and the stream is unchanged](/static/diagrams/lessons/01-data-structures/streams-append/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(error) ERR The ID specified in XADD is equal or smaller than the target stream top item
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/02.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/02.mp4)

[Watch the rejected XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=2)

</details>

3. Append five playback events with explicit IDs. This lesson uses fixed IDs, so your replies match the ones shown; an application normally lets Valkey choose the ID with `*`.

Each playback event is one entry: an ID and a list of field-value pairs. This first `XADD` creates `ds:events:playback`, and the reply repeats the ID you chose.

```bash
XADD ds:events:playback 1800000000000-0 user 42 movie 603 action play position 0
```

![What XADD does: First event: the key is created as a stream; user 42 plays movie 603](/static/diagrams/lessons/01-data-structures/streams-append/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000000000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/03.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/03.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=3)

</details>

The pause comes five seconds later, so its ID is higher and the entry goes to the end of the stream. A new entry can only be appended, never inserted between existing ones.

```bash
XADD ds:events:playback 1800000005000-0 user 42 movie 603 action pause position 1835
```

![What XADD does: Appended after the last ID: user 42 pauses at second 1835](/static/diagrams/lessons/01-data-structures/streams-append/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000005000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/04.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/04.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=4)

</details>

Events from different users share the same stream and are ordered by ID, not by user. A service that wants one user's events filters on the `user` field itself, because a stream has no index on its fields.

```bash
XADD ds:events:playback 1800000009000-0 user 7 movie 27205 action play position 0
```

![What XADD does: Different users share one stream; the order is the ID order](/static/diagrams/lessons/01-data-structures/streams-append/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000009000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/05.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/05.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=5)

</details>

User 42 resumes at second 1835, the position of the earlier pause. A "continue watching" reader looks for this kind of entry.

```bash
XADD ds:events:playback 1800000012000-0 user 42 movie 603 action play position 1835
```

![What XADD does: User 42 resumes at second 1835 with a higher ID than every earlier entry](/static/diagrams/lessons/01-data-structures/streams-append/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000012000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/06.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/06.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=6)

</details>

User 7 stops, which completes the five events the rest of the lesson reads and trims.

```bash
XADD ds:events:playback 1800000020000-0 user 7 movie 27205 action stop position 600
```

![What XADD does: User 7 stops at second 600: the stream now holds 5 entries](/static/diagrams/lessons/01-data-structures/streams-append/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000020000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/07.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/07.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=7)

</details>

`XLEN` returns the number of entries in the stream in O(1), without reading them. It counts only entries that are still in the stream, so deleted and trimmed ones drop out of it.

```bash
XLEN ds:events:playback
```

![What XLEN does: XLEN counts the entries currently in the stream: 5](/static/diagrams/lessons/01-data-structures/streams-append/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 5
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/08.mp4" aria-label="Valkey Admin sending XLEN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XLEN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/08.mp4)

[Watch XLEN in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=8)

</details>

4. Read by ID or by time. A bare number is milliseconds, so it reads a time window:

With no sequence number, the start means `-0` and the end means the highest sequence in that millisecond, so a bare number covers every entry in that millisecond. Both ends are inclusive, which gives three entries in ID order. Reading removes nothing.

```bash
XRANGE ds:events:playback 1800000005000 1800000012000
```

![What XRANGE does: Both ends are inclusive and a bare ms covers any sequence: 3 entries read, none removed](/static/diagrams/lessons/01-data-structures/streams-append/step-09.svg)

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

`(` makes the start exclusive, `+` stands for the highest ID, and `COUNT 2` caps the reply. To page through a stream, start each call with `(` and the last ID of the previous page.

```bash
XRANGE ds:events:playback (1800000005000-0 + COUNT 2
```

![What XRANGE does: ( excludes the start ID, so the next page starts after the last ID seen](/static/diagrams/lessons/01-data-structures/streams-append/step-10.svg)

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

`XREVRANGE` walks from the newest end, so the arguments are given end first. With `COUNT 1` it returns the latest event without reading the rest of the stream.

```bash
XREVRANGE ds:events:playback + - COUNT 1
```

![What XREVRANGE does: XREVRANGE + - starts at the newest end: the last event, one entry](/static/diagrams/lessons/01-data-structures/streams-append/step-11.svg)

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

`XDEL` removes the entry with that ID, for example to honor a privacy request, and the other entries keep their IDs. `XLEN` drops to 4, but the stream still remembers that it has received 5 entries. The reply is the number of entries removed, 0 if the ID was not there.

```bash
XDEL ds:events:playback 1800000009000-0
```

![What XDEL does: XDEL removes the entry with that ID; the other entries keep their IDs](/static/diagrams/lessons/01-data-structures/streams-append/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/12.mp4" aria-label="Valkey Admin sending XDEL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XDEL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/12.mp4)

[Watch XDEL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=12)

</details>

`MAXLEN 3` removes the oldest entries until 3 remain. The stream holds 4 entries after the delete, so one goes. Without `~` the trim is exact, and the reply is the number of entries removed.

```bash
XTRIM ds:events:playback MAXLEN 3
```

![What XTRIM does: MAXLEN 3 removes the oldest entries until 3 are left: here one](/static/diagrams/lessons/01-data-structures/streams-append/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/13.mp4" aria-label="Valkey Admin sending XTRIM and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XTRIM in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/13.mp4)

[Watch XTRIM in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=13)

</details>

Putting the cap on `XADD` appends and trims in one command, which is the usual way to bound a stream. With `~` Valkey removes only whole blocks (up to 100 entries each by default), so the stream can stay longer than 1000 and a stream this small loses nothing. Use `~` for a size limit and exact `MAXLEN` when the count must be precise.

```bash
XADD ds:events:playback MAXLEN ~ 1000 1800000030000-0 user 42 movie 603 action stop position 2400
```

![What XADD does: MAXLEN ~ 1000 appends and trims whole blocks only: 4 entries, nothing trimmed](/static/diagrams/lessons/01-data-structures/streams-append/step-14.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000030000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/14.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/14.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=14)

</details>

6. Cap the stream by age, and append only to a stream that exists:

`MINID` removes every entry whose ID is lower than the one given, so it keeps a window of time instead of a count. The IDs are timestamps, which is why this works as retention by age. One entry is older than the limit, so the reply is 1.

```bash
XTRIM ds:events:playback MINID 1800000012000
```

![What XTRIM does: MINID drops every entry with a lower ID than 1800000012000: retention by age](/static/diagrams/lessons/01-data-structures/streams-append/step-15.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-append/15.mp4" aria-label="Valkey Admin sending XTRIM and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XTRIM in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-append/15.mp4)

[Watch XTRIM in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-append&step=15)

</details>

`XADD` normally creates a missing stream. With `NOMKSTREAM` it appends only to an existing one, so a typo in the key name cannot start a new stream. The reply is nil and no key is created.

```bash
XADD ds:events:none NOMKSTREAM * a b
```

![What XADD does: NOMKSTREAM refuses to create the stream: nil, and no key appears](/static/diagrams/lessons/01-data-structures/streams-append/step-16.svg)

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
