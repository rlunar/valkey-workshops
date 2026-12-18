---
title: 24. Streams and Kafka
sidebar:
  order: 440
---

## Outcome

You can map Kafka's topics, partitions, offsets, consumer groups and retention onto Valkey streams, partition a stream with hash tags, and decide which of the two fits a workload.

**Time:** 10 minutes

## Real-life use case

Teams that know Kafka ask whether a Valkey stream can replace a topic. Often it can: for event volumes that fit in memory and retention of hours or days, a stream gives the same ordered log, groups, replay and lag with one server to run. For long retention, very large volumes or the Kafka ecosystem (Connect, schema registry, stream processing), Kafka remains the better fit, and the two often work together.

<!-- flix:start -->
**In Valkey Flix.** At larger scale the event log is split into partitions; Valkey Flix uses one stream. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-24" title="Valkey Flix after lesson 24: the app reads 8 kinds of data structure from Valkey; this lesson adds ds:events:plays:{p0} to the pub/sub · streams" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-24">Open the animated diagram on its own page</a></figcaption></figure>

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

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-and-kafka" title="A player service writes to four stream keys chosen by user id; one consumer group reads a key" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-and-kafka">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    prod["Player service<br/>hash(user) % 4"]
    p0[("plays:{p0}<br/>stream key")]
    p2[("plays:{p2}<br/>user 42")]
    p3[("plays:{p3}<br/>stream key")]
    g["group analytics<br/>a1, a2, … any entry"]
    prod -->|"XADD"| p0
    prod -->|"XADD"| p2
    prod -->|"XADD"| p3
    p0 --> g
    p2 -->|"XREADGROUP"| g
    p3 --> g
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-and-kafka-sequence" title="The producer picks a stream key per user, so each user's events stay in order; a consumer group reads one key and reports its lag" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/streams-and-kafka-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant prod as Player service
    participant p2 as plays:{p2}
    participant g as group analytics
    prod->>p2: XADD …:{p2} 1800000200000-0 user 42 … play
    p2-->>prod: "1800000200000-0"
    prod->>p2: XADD …:{p2} 1800000200200-0 user 42 … pause
    p2-->>prod: "1800000200200-0"
    g->>p2: XGROUP CREATE ds:events:plays:{p2} analytics 0
    p2-->>g: OK
    g->>p2: XREADGROUP GROUP analytics a1 COUNT 10 … >
    p2-->>g: 2 entries
    g->>p2: XINFO GROUPS ds:events:plays:{p2}
    p2-->>g: lag 0
    g->>p2: XRANGE …:{p2} 1800000200100 +
    p2-->>g: 1 entry
    prod->>p2: XTRIM …:{p2} MINID 1800000200100
    p2-->>prod: (integer) 1
    Note over p2: 1 entry left
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-and-kafka.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-and-kafka.mp4). Recorded with rrweb on the workshop instance.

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

2. Partition the stream like a topic: one key per partition, chosen by a hash of the user id. The hash tag `{p2}` decides the cluster slot:

A cluster hashes the key to one of 16384 slots, and when the key has a `{tag}` only the text inside the braces is hashed. Keys with the same tag share a slot, and `p0` gives slot 15882 on its own, so each partition key lives in its own slot and can sit on a different shard.

```bash
CLUSTER KEYSLOT ds:events:plays:{p0}
```

![What CLUSTER does: Only the {p0} tag is hashed, so each partition key gets its own slot](/static/diagrams/lessons/01-data-structures/streams-and-kafka-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 15882
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-and-kafka/01.mp4" aria-label="Valkey Admin sending CLUSTER and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CLUSTER in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-and-kafka/01.mp4)

</details>

The producer hashes the user ID to choose a partition key, and user 42 maps to `{p2}`. All of that user's events go to the same stream, so their order is kept.

```bash
XADD ds:events:plays:{p2} 1800000200000-0 user 42 movie 603 action play
```

![What XADD does: User 42 maps to p2, so that user's events always land in the same stream](/static/diagrams/lessons/01-data-structures/streams-and-kafka-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000200000-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-and-kafka/02.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-and-kafka/02.mp4)

</details>

User 7 maps to `{p3}`, a different key with its own entries and IDs. IDs are ordered inside one key only, as offsets are inside one Kafka partition.

```bash
XADD ds:events:plays:{p3} 1800000200100-0 user 7 movie 27205 action play
```

![What XADD does: User 7 maps to p3: its own key and its own sequence of IDs](/static/diagrams/lessons/01-data-structures/streams-and-kafka-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000200100-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-and-kafka/03.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-and-kafka/03.mp4)

</details>

User 42 again, so the pause goes to `{p2}` with a higher ID. The stream now has two entries for this user, in order.

```bash
XADD ds:events:plays:{p2} 1800000200200-0 user 42 movie 603 action pause
```

![What XADD does: User 42 again: p2 gets a second entry with a higher ID, order kept](/static/diagrams/lessons/01-data-structures/streams-and-kafka-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1800000200200-0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-and-kafka/04.mp4" aria-label="Valkey Admin sending XADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-and-kafka/04.mp4)

</details>

3. Consume a partition with a group, and read the lag, like a Kafka consumer group's offset and lag:

A group belongs to one stream key, so a consumer group over all partitions needs the same group created on each key. This one starts at `0`, the beginning of `{p2}`.

```bash
XGROUP CREATE ds:events:plays:{p2} analytics 0
```

![What XGROUP does: The group is created on one partition key and starts at 0, the beginning](/static/diagrams/lessons/01-data-structures/streams-and-kafka-commands/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-and-kafka/05.mp4" aria-label="Valkey Admin sending XGROUP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XGROUP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-and-kafka/05.mp4)

</details>

a1 receives both entries in ID order and the group's last-delivered ID moves to the second. Nothing is committed yet, since this lesson does not call `XACK`, so both entries stay pending for a1.

```bash
XREADGROUP GROUP analytics a1 COUNT 10 STREAMS ds:events:plays:{p2} >
```

![What XREADGROUP does: a1 reads both entries in ID order; they stay pending until acknowledged](/static/diagrams/lessons/01-data-structures/streams-and-kafka-commands/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "ds:events:plays:{p2}"
   2) 1) 1) "1800000200000-0" …
      2) 1) "1800000200200-0" …
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-and-kafka/06.mp4" aria-label="Valkey Admin sending XREADGROUP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XREADGROUP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-and-kafka/06.mp4)

</details>

`last-delivered-id` plays the part of the offset, and `entries-read` is 2. `lag` is 0, so the group has caught up with the partition.

```bash
XINFO GROUPS ds:events:plays:{p2}
```

![What XINFO does: last-delivered-id is the group's offset; entries read 2, lag 0: caught up](/static/diagrams/lessons/01-data-structures/streams-and-kafka-commands/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1)  1) "name"
    2) "analytics"
    …
    7) "last-delivered-id"
    8) "1800000200200-0"
    9) "entries-read"
   10) (integer) 2
   11) "lag"
   12) (integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-and-kafka/07.mp4" aria-label="Valkey Admin sending XINFO and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XINFO in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-and-kafka/07.mp4)

</details>

4. Replay from a point in time and apply time-based retention, like seeking to a timestamp and `retention.ms`:

The ID is a timestamp, so a bare millisecond value seeks by time: this returns only entries from that millisecond onward. It reads the stream directly and does not move the group.

```bash
XRANGE ds:events:plays:{p2} 1800000200100 +
```

![What XRANGE does: XRANGE from a ms timestamp seeks by time; the group is not moved](/static/diagrams/lessons/01-data-structures/streams-and-kafka-commands/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "1800000200200-0"
   2) 1) "user"
      2) "42"
      …
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-and-kafka/08.mp4" aria-label="Valkey Admin sending XRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-and-kafka/08.mp4)

</details>

`MINID` removes entries older than the timestamp, which is what `retention.ms` does for a topic. Valkey has no background retention setting, so you run the trim yourself or add `MINID` or `MAXLEN` to `XADD`. One entry is older than the limit, so the reply is 1.

```bash
XTRIM ds:events:plays:{p2} MINID 1800000200100
```

![What XTRIM does: MINID drops the entry older than the timestamp: retention by age, run by you](/static/diagrams/lessons/01-data-structures/streams-and-kafka-commands/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-and-kafka/09.mp4" aria-label="Valkey Admin sending XTRIM and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XTRIM in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-and-kafka/09.mp4)

</details>

## Check

One entry is left in partition p2:

```bash
XLEN ds:events:plays:{p2}
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/streams-and-kafka/10.mp4" aria-label="Valkey Admin sending XLEN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch XLEN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/streams-and-kafka/10.mp4)

</details>

## Why it works

The concepts map closely, but the storage model and the group model differ:

| | Kafka | Valkey streams |
| --- | --- | --- |
| Log | topic, split into partitions | stream key; partition by using several keys (`{p0}`, `{p1}`, …) |
| Position | offset: an integer per partition | entry ID: milliseconds-sequence, also a timestamp |
| Ordering | within a partition | within a stream key |
| Storage | on disk in segments; retention by time or size; compaction keeps the last value per key | in memory, persisted with AOF or RDB; `MAXLEN` / `MINID` trimming; no compaction |
| Consumer group | each partition is assigned to one consumer; the group commits one offset per partition; rebalancing moves partitions | the group keeps a last-delivered ID and a pending entry per delivered entry; any consumer takes any entry; no rebalancing |
| Acknowledgement | commit an offset (everything before it is done) | `XACK` each entry, in any order |
| Redelivery | rewind or keep the offset uncommitted | `XCLAIM` / `XAUTOCLAIM` by idle time, with a delivery count |
| Replay | seek to an offset or a timestamp | `XRANGE` from an ID or a time; `XGROUP SETID` |
| Parallelism | up to the number of partitions per group | any number of consumers per key; ordering across them is not guaranteed |
| Delivery | at least once; exactly once with idempotent producers and transactions | at least once; make processing idempotent (for example with `SET … NX` on the entry ID) |
| Scale | very large volumes and long retention on disk | bounded by memory: typically hours to days of events, at very low latency |

Choose a stream when the events fit in memory, latency matters, and you already run Valkey; choose Kafka for long or unbounded retention, very high volume, or the Kafka ecosystem. A common combination: Kafka keeps the durable history, and a Valkey stream holds the last hours for low-latency consumers.

## Next

[25. Transactions: MULTI and EXEC](../25-transactions/)
