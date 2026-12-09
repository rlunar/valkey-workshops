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
    Note over valkey: pending: 100000 → worker-1
    w2->>valkey: XREADGROUP GROUP resume worker-2 COUNT 2 … >
    valkey-->>w2: 101000, 102000
    Note over valkey: pending: 101000, 102000 → worker-2
    w1->>valkey: XACK ds:events:views resume 1800000100000-0
    valkey-->>w1: (integer) 1
    Note over valkey: pending: 101000, 102000
    w1->>valkey: XPENDING ds:events:views resume
    valkey-->>w1: 2 pending · worker-2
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

```bash
XGROUP CREATE ds:events:views resume $ MKSTREAM
```

![What XGROUP does: A group named resume, starting after the last entry](/static/diagrams/lessons/01-data-structures/streams-groups/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/01.mp4" aria-label="Valkey Admin sending XGROUP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XGROUP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/01.mp4)

[Watch XGROUP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=1)

</details>

3. Append four view events (fixed IDs, as in the last lessons):

```bash
XADD ds:events:views 1800000100000-0 user 42 movie 603 action play
```

![What XADD does: First event](/static/diagrams/lessons/01-data-structures/streams-groups/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000100000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/02.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/02.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=2)

</details>

```bash
XADD ds:events:views 1800000101000-0 user 7 movie 27205 action play
```

![What XADD does: Second](/static/diagrams/lessons/01-data-structures/streams-groups/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000101000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/03.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/03.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=3)

</details>

```bash
XADD ds:events:views 1800000102000-0 user 9 movie 155 action play
```

![What XADD does: Third](/static/diagrams/lessons/01-data-structures/streams-groups/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000102000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/04.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/04.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=4)

</details>

```bash
XADD ds:events:views 1800000103000-0 user 42 movie 604 action play
```

![What XADD does: Fourth](/static/diagrams/lessons/01-data-structures/streams-groups/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000103000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/05.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/05.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=5)

</details>

```bash
XINFO GROUPS ds:events:views
```

![What XINFO does: lag 4: four entries the group has not delivered yet](/static/diagrams/lessons/01-data-structures/streams-groups/step-06.svg)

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

```bash
XREADGROUP GROUP resume worker-1 COUNT 1 STREAMS ds:events:views >
```

![What XREADGROUP does: worker-1 gets the first entry; it is now pending for worker-1](/static/diagrams/lessons/01-data-structures/streams-groups/step-07.svg)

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

```bash
XREADGROUP GROUP resume worker-2 COUNT 2 STREAMS ds:events:views >
```

![What XREADGROUP does: worker-2 gets the next two: each entry goes to one worker](/static/diagrams/lessons/01-data-structures/streams-groups/step-08.svg)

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

```bash
XACK ds:events:views resume 1800000100000-0
```

![What XACK does: XACK removes the entry from the pending list](/static/diagrams/lessons/01-data-structures/streams-groups/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/09.mp4" aria-label="Valkey Admin sending XACK and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XACK in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/09.mp4)

[Watch XACK in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=9)

</details>

```bash
XPENDING ds:events:views resume
```

![What XPENDING does: Summary: 2 pending, both held by worker-2](/static/diagrams/lessons/01-data-structures/streams-groups/step-10.svg)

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

```bash
XPENDING ds:events:views resume - + 10
```

![What XPENDING does: Per entry: consumer, milliseconds since delivery (yours differs), delivery count](/static/diagrams/lessons/01-data-structures/streams-groups/step-11.svg)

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

```bash
XINFO CONSUMERS ds:events:views resume
```

![What XINFO does: Per consumer: pending count and idle time](/static/diagrams/lessons/01-data-structures/streams-groups/step-12.svg)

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

```bash
XGROUP CREATE ds:events:views billing 0
```

![What XGROUP does: billing starts at 0: from the beginning of the stream](/static/diagrams/lessons/01-data-structures/streams-groups/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-groups/13.mp4" aria-label="Valkey Admin sending XGROUP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XGROUP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-groups/13.mp4)

[Watch XGROUP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-groups&step=13)

</details>

```bash
XREADGROUP GROUP billing biller-1 COUNT 10 STREAMS ds:events:views >
```

![What XREADGROUP does: billing receives all four entries, even those resume already handled](/static/diagrams/lessons/01-data-structures/streams-groups/step-14.svg)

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
