---
title: "23. Streams: recover stuck entries"
sidebar:
  order: 430
---

## Outcome

You can find entries a crashed worker never acknowledged, claim them for a healthy worker, move a poison message to a dead-letter stream, and replay a group from the beginning.

**Time:** 9 minutes

## Real-life use case

Workers crash, restart and get redeployed. The entries they took but never confirmed must go to another worker, and an entry that fails every time must not block the others forever. Every stream-based service needs this recovery loop; here it runs by hand, one command at a time.

<!-- flix:start -->
**In Valkey Flix.** When a worker crashes, its pending entries are claimed by another; the sidebar's pending count drops as you acknowledge them. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-23" title="Valkey Flix after lesson 23: the app reads 8 kinds of data structure from Valkey; this lesson adds ds:events:views to the pub/sub · streams" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-23">Open the animated diagram on its own page</a></figcaption></figure>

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

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-recovery" title="The resume group's pending list: worker-1 claims worker-2's two entries, and their delivery count rises to 2" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-recovery">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["XPENDING ds:events:views resume - + 10<br/>→ 1) 1) '1800000101000-0'"]
    s2["XCLAIM ds:events:views resume worker-1 1000 1800000101000-0<br/>→ 1) 1) '1800000101000-0'"]
    s3["XAUTOCLAIM ds:events:views resume worker-1 1000 0-0 COUNT 10<br/>→ 1) '0-0'"]
    s4["XPENDING ds:events:views resume - + 10<br/>→ 1) 1) '1800000101000-0'"]
    s5["XADD ds:events:views:dead 1800000101000-0 user 7 movie 27205 action play reason 'failed twice'<br/>→ '1800000101000-0'"]
    s6["XACK ds:events:views resume 1800000101000-0<br/>→ (integer) 1"]
    s7["XREADGROUP GROUP resume worker-1 COUNT 10 STREAMS ds:events:views ><br/>→ 1) 1) 'ds:events:views'"]
    s8["XACK ds:events:views resume 1800000102000-0 1800000103000-0<br/>→ (integer) 2"]
    s9["XGROUP SETID ds:events:views resume 0 ENTRIESREAD 0<br/>→ OK"]
    s10["XREADGROUP GROUP resume worker-1 COUNT 1 STREAMS ds:events:views ><br/>→ 1) 1) 'ds:events:views'"]
    s11["XGROUP DELCONSUMER ds:events:views resume worker-2<br/>→ (integer) 0"]
    s12["XGROUP DESTROY ds:events:views billing<br/>→ (integer) 1"]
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
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-recovery-sequence" title="Entries a crashed worker never acknowledged stay pending; another worker claims them after a minimum idle time" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-recovery-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant w1 as worker-1
    participant valkey as Valkey
    participant w2 as worker-2
    Note left of w1: t = 0 s
    w2->>w2: crashes with 2 pending
    Note over valkey: pending: w2 101000, 102000
    Note left of w1: t = 2 s
    w1->>valkey: XPENDING ds:events:views resume - + 10
    valkey-->>w1: idle 2306 ms · 1 delivery
    Note left of w1: t = 2 s
    w1->>valkey: XCLAIM … worker-1 1000 1800000101000-0
    valkey-->>w1: the entry
    Note over valkey: pending: w1 101000 · w2 102000
    Note left of w1: t = 2 s
    w1->>valkey: XAUTOCLAIM … worker-1 1000 0-0 COUNT 10
    valkey-->>w1: the entry
    Note over valkey: pending: w1 101000, 102000 · 2 deliveries
    Note left of w1: t = 3 s
    w1->>valkey: XAUTOCLAIM … worker-1 1000 0-0 COUNT 10
    valkey-->>w1: (empty)
    Note left of w1: t = 3 s
    w1->>valkey: XADD ds:events:views:dead 1800000101000-0 …
    valkey-->>w1: "1800000101000-0"
    Note left of w1: t = 3 s
    w1->>valkey: XACK … 1800000101000-0
    valkey-->>w1: (integer) 1
    Note over valkey: pending: w1 102000
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-recovery.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-recovery.mp4). Recorded with rrweb on the workshop instance.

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

2. worker-2 has crashed with two entries pending. Look at their idle time and delivery count (wait a few seconds after the last lesson):

worker-2 stopped without calling `XACK`, so its two entries stay in the pending list and their idle time keeps growing. The delivery count is still 1. The idle value you see depends on how long you waited.

```bash
XPENDING ds:events:views resume - + 10
```

![What XPENDING does: Idle time counts up from the last delivery; worker-2 is silent, so both wait](/static/diagrams/lessons/01-data-structures/streams-recovery/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "1800000101000-0"
   2) "worker-2"
   3) (integer) 2306
   4) (integer) 1
2) 1) "1800000102000-0"
   2) "worker-2"
   3) (integer) 2306
   4) (integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-recovery/01.mp4" aria-label="Valkey Admin sending XPENDING and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XPENDING in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-recovery/01.mp4)

[Watch XPENDING in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-recovery&step=1)

</details>

3. Give the entries to worker-1. `1000` is the minimum idle time in milliseconds, so an entry a live worker is still processing is not taken:

`XCLAIM` moves the named entry to worker-1 only if it has been idle for at least 1000 ms, so an entry that a live worker is processing is left alone. A claim resets the idle time and raises the delivery count to 2, and the reply returns the entry so worker-1 can process it. No data is copied; only the owner changes.

```bash
XCLAIM ds:events:views resume worker-1 1000 1800000101000-0
```

![What XCLAIM does: XCLAIM gives 101000 to worker-1 (idle over 1000 ms): idle resets, deliveries become 2](/static/diagrams/lessons/01-data-structures/streams-recovery/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "1800000101000-0"
   2) 1) "user"
      2) "7"
      …
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-recovery/02.mp4" aria-label="Valkey Admin sending XCLAIM and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XCLAIM in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-recovery/02.mp4)

[Watch XCLAIM in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-recovery&step=2)

</details>

`XAUTOCLAIM` scans the pending list from `0-0` and claims every entry idle for 1000 ms or more. The entry from the previous step was just claimed, so its idle time is near 0 and it is skipped, and only the second entry moves. The reply holds the cursor to continue from (`0-0` means the scan finished), the claimed entries, and the IDs that no longer exist in the stream.

```bash
XAUTOCLAIM ds:events:views resume worker-1 1000 0-0 COUNT 10
```

![What XAUTOCLAIM does: XAUTOCLAIM moves what is still idle: only 102000, since 101000 was just reset](/static/diagrams/lessons/01-data-structures/streams-recovery/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0-0"
2) 1) 1) "1800000102000-0"
      2) 1) "user"
         2) "9"
         …
3) (empty array)
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-recovery/03.mp4" aria-label="Valkey Admin sending XAUTOCLAIM and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XAUTOCLAIM in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-recovery/03.mp4)

[Watch XAUTOCLAIM in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-recovery&step=3)

</details>

Both entries now belong to worker-1 and have been delivered twice. Their idle times are small because each claim reset them.

```bash
XPENDING ds:events:views resume - + 10
```

![What XPENDING does: Both belong to worker-1 and were delivered twice; idle counts again from the claim](/static/diagrams/lessons/01-data-structures/streams-recovery/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "1800000101000-0"
   2) "worker-1"
   3) (integer) 69
   4) (integer) 2
2) 1) "1800000102000-0"
   2) "worker-1"
   3) (integer) 34
   4) (integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-recovery/04.mp4" aria-label="Valkey Admin sending XPENDING and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XPENDING in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-recovery/04.mp4)

[Watch XPENDING in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-recovery&step=4)

</details>

4. Entry 1800000101000-0 keeps failing. Move it to a dead-letter stream for a person to inspect, then acknowledge it so it stops coming back:

Valkey has no built-in dead-letter queue, so the application copies the entry to an ordinary stream. Reusing the original ID lets a person trace it, and the `reason` field says why it is there. Decide the limit from the delivery count, which is 2 here.

```bash
XADD ds:events:views:dead 1800000101000-0 user 7 movie 27205 action play reason "failed twice"
```

![What XADD does: Poison message: copy it to the dead-letter stream with the same ID and a reason](/static/diagrams/lessons/01-data-structures/streams-recovery/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000101000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-recovery/05.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-recovery/05.mp4)

[Watch XADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-recovery&step=5)

</details>

Acknowledging removes the entry's pending record, so `XAUTOCLAIM` will not hand it out again. The entry stays in `ds:events:views` for other groups. The reply is 1.

```bash
XACK ds:events:views resume 1800000101000-0
```

![What XACK does: XACK ends the pending record, so no claim returns this entry again](/static/diagrams/lessons/01-data-structures/streams-recovery/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-recovery/06.mp4" aria-label="Valkey Admin sending XACK and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XACK in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-recovery/06.mp4)

[Watch XACK in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-recovery&step=6)

</details>

5. worker-1 processes the rest: the claimed entry and the one never delivered:

`>` returns only entries never delivered to the group, so the two claimed entries are not repeated and the fourth entry arrives, with a delivery count of 1. To see the entries a consumer already holds, read with `0` instead of `>`.

```bash
XREADGROUP GROUP resume worker-1 COUNT 10 STREAMS ds:events:views >
```

![What XREADGROUP does: > skips the claimed entries and returns only the never-delivered fourth](/static/diagrams/lessons/01-data-structures/streams-recovery/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "ds:events:views"
   2) 1) 1) "1800000103000-0"
         2) 1) "user"
            2) "42"
            …
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-recovery/07.mp4" aria-label="Valkey Admin sending XREADGROUP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XREADGROUP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-recovery/07.mp4)

[Watch XREADGROUP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-recovery&step=7)

</details>

`XACK` takes several IDs, and the reply is how many pending records it removed. The pending list is now empty.

```bash
XACK ds:events:views resume 1800000102000-0 1800000103000-0
```

![What XACK does: Both IDs acknowledged in one call: the pending list is empty](/static/diagrams/lessons/01-data-structures/streams-recovery/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-recovery/08.mp4" aria-label="Valkey Admin sending XACK and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XACK in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-recovery/08.mp4)

[Watch XACK in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-recovery&step=8)

</details>

6. Replay: move the group back to the start, for example after fixing a bug, and remove what you no longer need:

`SETID` sets the group's last-delivered ID back to `0`, so the next `>` read starts at the first entry. `ENTRIESREAD 0` tells the group it has read nothing, which keeps `lag` correct. Pending records are not touched, and none are left here.

```bash
XGROUP SETID ds:events:views resume 0 ENTRIESREAD 0
```

![What XGROUP does: SETID 0 moves the group back: the next > starts at the first entry, lag 4](/static/diagrams/lessons/01-data-structures/streams-recovery/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-recovery/09.mp4" aria-label="Valkey Admin sending XGROUP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XGROUP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-recovery/09.mp4)

[Watch XGROUP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-recovery&step=9)

</details>

The first entry is delivered again, as a replay. Its earlier record was acknowledged and deleted, so the delivery count starts again at 1.

```bash
XREADGROUP GROUP resume worker-1 COUNT 1 STREAMS ds:events:views >
```

![What XREADGROUP does: The first entry is delivered again; its old record was acked, so deliveries restart at 1](/static/diagrams/lessons/01-data-structures/streams-recovery/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "ds:events:views"
   2) 1) 1) "1800000100000-0" …
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-recovery/10.mp4" aria-label="Valkey Admin sending XREADGROUP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XREADGROUP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-recovery/10.mp4)

[Watch XREADGROUP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-recovery&step=10)

</details>

The reply is the number of pending entries the consumer had, and 0 means the claims emptied it. Deleting a consumer also deletes its pending records, so claim its entries first or they are lost to the group.

```bash
XGROUP DELCONSUMER ds:events:views resume worker-2
```

![What XGROUP does: worker-2 is removed; its pending count was 0 because its entries were claimed](/static/diagrams/lessons/01-data-structures/streams-recovery/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-recovery/11.mp4" aria-label="Valkey Admin sending XGROUP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XGROUP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-recovery/11.mp4)

[Watch XGROUP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-recovery&step=11)

</details>

This deletes the group and all its pending lists, and the stream and its entries stay. The reply is 1 when the group existed.

```bash
XGROUP DESTROY ds:events:views billing
```

![What XGROUP does: DESTROY drops the billing group and its pending list; the stream stays](/static/diagrams/lessons/01-data-structures/streams-recovery/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-recovery/12.mp4" aria-label="Valkey Admin sending XGROUP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XGROUP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-recovery/12.mp4)

[Watch XGROUP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-recovery&step=12)

</details>

## Check

One group, one consumer, one entry pending, three to go:

```bash
XINFO GROUPS ds:events:views
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1)  1) "name"
    2) "resume"
    3) "consumers"
    4) (integer) 1
    5) "pending"
    6) (integer) 1
    7) "last-delivered-id"
    8) "1800000100000-0"
    …
   11) "lag"
   12) (integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-recovery/13.mp4" aria-label="Valkey Admin sending XINFO and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XINFO in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-recovery/13.mp4)

</details>

## Why it works

Every pending entry records its consumer, the time of its last delivery and how many times it was delivered. A worker that restarts first reads its own history (`XREADGROUP … 0` returns its pending entries), and a periodic job runs `XAUTOCLAIM` with a minimum idle time to take entries from consumers that are gone. The delivery count separates a slow worker from a poison message: above a limit, copy the entry to a dead-letter stream and `XACK` it. Claiming does not copy data, it changes ownership in the group, so it is cheap. `XGROUP SETID` repositions a group, which makes a replay one command.

## Next

[24. Streams and Kafka](../24-streams-and-kafka/)
