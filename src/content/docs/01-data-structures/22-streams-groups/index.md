---
title: "22. Streams: consumer groups"
sidebar:
  order: 420
---

## Outcome

You can create a consumer group, let two workers share a stream's entries, acknowledge processed entries, see what is pending and how far behind a group is, and give a second service its own group.

**Time:** 9 minutes

## Real-life use case

Billing and "continue watching" both need every playback event, and each runs several workers. A consumer group gives each service its own position in the stream and hands each entry to one of its workers; anything a worker took but did not confirm stays pending, so nothing is lost when a worker dies.

<!-- flix:start -->
**In Valkey Flix.** A resume-position service reads the view events as a consumer group; the sidebar shows its pending entries and lag. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-22" title="Valkey Flix after lesson 22: the app reads 8 kinds of data structure from Valkey; this lesson adds ds:events:views to the pub/sub · streams" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-22">Open the animated diagram on its own page</a></figcaption></figure>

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

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups" title="Four view events; worker-1 got one and acknowledged it, worker-2 holds two pending" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["XGROUP CREATE ds:events:views resume $ MKSTREAM<br/>→ OK"]
    s2["XADD ds:events:views 1800000100000-0 user 42 movie 603 action play<br/>→ '1800000100000-0'"]
    s3["XADD ds:events:views 1800000101000-0 user 7 movie 27205 action play<br/>→ '1800000101000-0'"]
    s4["XADD ds:events:views 1800000102000-0 user 9 movie 155 action play<br/>→ '1800000102000-0'"]
    s5["XADD ds:events:views 1800000103000-0 user 42 movie 604 action play<br/>→ '1800000103000-0'"]
    s6["XINFO GROUPS ds:events:views<br/>→ 1)  1) 'name'"]
    s7["XREADGROUP GROUP resume worker-1 COUNT 1 STREAMS ds:events:views ><br/>→ 1) 1) 'ds:events:views'"]
    s8["XREADGROUP GROUP resume worker-2 COUNT 2 STREAMS ds:events:views ><br/>→ 1) 1) 'ds:events:views'"]
    s9["XACK ds:events:views resume 1800000100000-0<br/>→ (integer) 1"]
    s10["XPENDING ds:events:views resume<br/>→ 1) (integer) 2"]
    s11["XPENDING ds:events:views resume - + 10<br/>→ 1) 1) '1800000101000-0'"]
    s12["XINFO CONSUMERS ds:events:views resume<br/>→ 1) 1) 'name'"]
    s13["XGROUP CREATE ds:events:views billing 0<br/>→ OK"]
    s14["XREADGROUP GROUP billing biller-1 COUNT 10 STREAMS ds:events:views ><br/>→ 1) 1) 'ds:events:views'"]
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
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups-sequence" title="A consumer group hands each entry to one worker and keeps it pending until the worker acknowledges it" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant w1 as worker-1
    participant valkey as Valkey
    participant w2 as worker-2
    w1->>valkey: XREADGROUP GROUP resume worker-1 COUNT 1 … >
    valkey-->>w1: 1800000100000-0
    Note over valkey: pending: w1 100000
    w2->>valkey: XREADGROUP GROUP resume worker-2 COUNT 2 … >
    valkey-->>w2: 101000, 102000
    Note over valkey: pending: w1 100000 · w2 101000, 102000
    w1->>valkey: XACK ds:events:views resume 1800000100000-0
    valkey-->>w1: (integer) 1
    Note over valkey: pending: w2 101000, 102000
    w1->>valkey: XPENDING ds:events:views resume
    valkey-->>w1: 2 pending · worker-2
    w1->>valkey: XINFO GROUPS ds:events:views
    valkey-->>w1: last-delivered 102000 · lag 1
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups.mp4). Recorded with rrweb on the workshop instance.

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

2. Create the group first, with `MKSTREAM` so the stream does not have to exist, and `$` so the group starts at the stream's end:

`MKSTREAM` creates the empty stream because it does not exist yet. `$` sets the group's last-delivered ID to the stream's current last ID, so the group will only see entries added from now on; on a stream that already has entries, use `0` to include them. The group's state is kept with the stream key.

```bash
XGROUP CREATE ds:events:views resume $ MKSTREAM
```

![What XGROUP does: The group starts at the stream's end ($); MKSTREAM created the empty stream](/static/diagrams/lessons/01-data-structures/streams-groups/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/01.mp4" aria-label="Valkey Admin sending XGROUP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XGROUP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/01.mp4)

[Watch XGROUP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=1)

</details>

3. Append four view events (fixed IDs, as in the last lessons):

This is the first view event. `XADD` does not move the group, so the entry waits until a consumer asks for it.

```bash
XADD ds:events:views 1800000100000-0 user 42 movie 603 action play
```

![What XADD does: XADD does not move the group: the first event waits, undelivered](/static/diagrams/lessons/01-data-structures/streams-groups/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000100000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/02.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/02.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=2)

</details>

A second event, from user 7. The stream grows while the group's position stays where it was.

```bash
XADD ds:events:views 1800000101000-0 user 7 movie 27205 action play
```

![What XADD does: Second event added; still nothing is delivered](/static/diagrams/lessons/01-data-structures/streams-groups/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000101000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/03.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/03.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=3)

</details>

A third event, from user 9. Nothing has been delivered yet.

```bash
XADD ds:events:views 1800000102000-0 user 9 movie 155 action play
```

![What XADD does: Third event, from user 9; the group position stays at 0-0](/static/diagrams/lessons/01-data-structures/streams-groups/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000102000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/04.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/04.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=4)

</details>

The fourth event completes the set that the workers and the second group read below.

```bash
XADD ds:events:views 1800000103000-0 user 42 movie 604 action play
```

![What XADD does: Fourth event: four entries wait for the group](/static/diagrams/lessons/01-data-structures/streams-groups/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000103000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/05.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/05.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=5)

</details>

`last-delivered-id` is still `0-0` because no consumer has read, and `lag` is 4: the entries the group has not delivered yet. This is the stream version of consumer lag.

```bash
XINFO GROUPS ds:events:views
```

![What XINFO does: lag 4: last-delivered-id is still 0-0, so no entry has been delivered](/static/diagrams/lessons/01-data-structures/streams-groups/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1)  1) "name"
    2) "resume"
    …
    7) "last-delivered-id"
    8) "0-0"
    …
   11) "lag"
   12) (integer) 4
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/06.mp4" aria-label="Valkey Admin sending XINFO and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XINFO in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/06.mp4)

[Watch XINFO in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=6)

</details>

4. Two workers read from the group. `>` means "entries never delivered to this group":

`>` means entries never delivered to any consumer of this group. worker-1 does not exist yet and is created by this read. The group's last-delivered ID moves to the entry, and the entry is added to worker-1's pending list with a delivery count of 1. It stays in the stream.

```bash
XREADGROUP GROUP resume worker-1 COUNT 1 STREAMS ds:events:views >
```

![What XREADGROUP does: > gives worker-1 the next undelivered entry; it joins worker-1's pending list](/static/diagrams/lessons/01-data-structures/streams-groups/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "ds:events:views"
   2) 1) 1) "1800000100000-0"
         2) 1) "user"
            2) "42"
            …
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/07.mp4" aria-label="Valkey Admin sending XREADGROUP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XREADGROUP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/07.mp4)

[Watch XREADGROUP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=7)

</details>

worker-2 receives the next two entries, because the first is already delivered. An entry goes to one consumer of a group, never two, which is how the work is split. The fourth entry is still undelivered.

```bash
XREADGROUP GROUP resume worker-2 COUNT 2 STREAMS ds:events:views >
```

![What XREADGROUP does: worker-2 gets the next two: an entry never goes to two workers of one group](/static/diagrams/lessons/01-data-structures/streams-groups/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "ds:events:views"
   2) 1) 1) "1800000101000-0" …
      2) 1) "1800000102000-0" …
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/08.mp4" aria-label="Valkey Admin sending XREADGROUP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XREADGROUP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/08.mp4)

[Watch XREADGROUP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=8)

</details>

5. worker-1 finishes and acknowledges. Then look at what is still pending:

`XACK` tells the group that worker-1 finished the entry, and Valkey deletes its pending record. The entry itself stays in the stream for other groups and for `XRANGE`. The reply is the number of records removed, and 0 if the entry was not pending.

```bash
XACK ds:events:views resume 1800000100000-0
```

![What XACK does: XACK removes the entry from the pending list; it stays in the stream](/static/diagrams/lessons/01-data-structures/streams-groups/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/09.mp4" aria-label="Valkey Admin sending XACK and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XACK in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/09.mp4)

[Watch XACK in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=9)

</details>

The summary form returns the number of pending entries, the lowest and highest pending ID, and a count per consumer. worker-1 is missing because it has nothing pending, and worker-2 holds both entries.

```bash
XPENDING ds:events:views resume
```

![What XPENDING does: 2 pending (101000 and 102000), both held by worker-2](/static/diagrams/lessons/01-data-structures/streams-groups/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 2
2) "1800000101000-0"
3) "1800000102000-0"
4) 1) 1) "worker-2"
      2) "2"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/10.mp4" aria-label="Valkey Admin sending XPENDING and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XPENDING in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/10.mp4)

[Watch XPENDING in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=10)

</details>

The extended form lists one row per pending entry: its ID, the consumer, the milliseconds since its last delivery (idle time) and the delivery count. The idle value differs from the one shown, and the next lesson uses it to find stuck work.

```bash
XPENDING ds:events:views resume - + 10
```

![What XPENDING does: Per entry: owner, ms since delivery (yours differs), delivery count](/static/diagrams/lessons/01-data-structures/streams-groups/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "1800000101000-0"
   2) "worker-2"
   3) (integer) 100
   4) (integer) 1
2) 1) "1800000102000-0"
   2) "worker-2"
   3) (integer) 100
   4) (integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/11.mp4" aria-label="Valkey Admin sending XPENDING and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XPENDING in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/11.mp4)

[Watch XPENDING in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=11)

</details>

This shows each consumer's pending count and idle time. worker-1 is still listed with 0 pending after it acknowledged its only entry, because consumers stay until you delete them.

```bash
XINFO CONSUMERS ds:events:views resume
```

![What XINFO does: worker-1 has 0 pending and is still listed; worker-2 has 2](/static/diagrams/lessons/01-data-structures/streams-groups/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "name"
   2) "worker-1"
   3) "pending"
   4) (integer) 0
   …
2) 1) "name"
   2) "worker-2"
   3) "pending"
   4) (integer) 2
   …
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/12.mp4" aria-label="Valkey Admin sending XINFO and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XINFO in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/12.mp4)

[Watch XINFO in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=12)

</details>

6. A second service gets its own group and reads every entry, independently of the first:

A second group on the same stream, created at `0` so it starts at the first entry. Each group has its own last-delivered ID and its own pending lists, so billing does not depend on what resume has done.

```bash
XGROUP CREATE ds:events:views billing 0
```

![What XGROUP does: billing is a second group, created at 0: the start of the stream](/static/diagrams/lessons/01-data-structures/streams-groups/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/13.mp4" aria-label="Valkey Admin sending XGROUP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XGROUP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/13.mp4)

[Watch XGROUP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=13)

</details>

biller-1 gets all four entries, including the one resume already acknowledged. They become pending in billing's list only, and acknowledging them there will not touch resume.

```bash
XREADGROUP GROUP billing biller-1 COUNT 10 STREAMS ds:events:views >
```

![What XREADGROUP does: billing receives all four entries: each group has its own position and pending list](/static/diagrams/lessons/01-data-structures/streams-groups/step-14.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "ds:events:views"
   2) 1) 1) "1800000100000-0" …
      2) 1) "1800000101000-0" …
      3) 1) "1800000102000-0" …
      4) 1) "1800000103000-0" …
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/14.mp4" aria-label="Valkey Admin sending XREADGROUP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XREADGROUP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/14.mp4)

[Watch XREADGROUP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=14)

</details>

## Check

Each group has its own position: billing has 4 pending and lag 0; resume has 2 pending and lag 1 (the fourth entry):

```bash
XINFO GROUPS ds:events:views
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1)  1) "name"
    2) "billing"
    …
    6) (integer) 4
    …
   12) (integer) 0
2)  1) "name"
    2) "resume"
    …
    6) (integer) 2
    7) "last-delivered-id"
    8) "1800000102000-0"
    …
   11) "lag"
   12) (integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/15.mp4" aria-label="Valkey Admin sending XINFO and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XINFO in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/15.mp4)

</details>

## Why it works

A consumer group stores two things on the server: the last ID it delivered and, per consumer, the entries delivered but not acknowledged (the pending entries list). `XREADGROUP … >` delivers the next undelivered entries to the calling consumer and records them as pending; `XACK` confirms them. That gives at-least-once delivery: an entry stays pending until some consumer acknowledges it. Consumers are created on first use, and any consumer can take any entry, so adding a worker is one more `XREADGROUP` client. `lag` in `XINFO GROUPS` is how many entries the group has not delivered yet, the stream version of consumer lag.

## Next

[23. Streams: recover stuck entries](../23-streams-recovery/)
