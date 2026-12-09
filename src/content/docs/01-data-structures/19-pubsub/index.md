---
title: "19. Pub/Sub: broadcast events"
sidebar:
  order: 390
---

## Outcome

You can broadcast a message to every connected subscriber, subscribe by pattern, see that a message with no subscriber is lost, and use sharded channels.

**Time:** 8 minutes

## Real-life use case

When a new season drops, every connected app instance should refresh its home page at once. Pub/Sub delivers one message to all subscribers in under a millisecond. It is fire-and-forget: an instance that is offline misses it, so use a stream (next lesson) when every event must arrive.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/pubsub" title="The subscriber table: one SUBSCRIBE and one PSUBSCRIBE connection receive the release message" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/pubsub">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["PUBLISH ds:events:new-release '603 is back'<br/>→ (integer) 0"]
    s2["SUBSCRIBE / PSUBSCRIBE (terminals 2 and 3)<br/>→ subscribed"]
    s3["PUBSUB NUMSUB ds:events:new-release<br/>→ 1) 'ds:events:new-release'"]
    s4["PUBLISH ds:events:new-release '157336 Interstellar is now in 4K'<br/>→ (integer) 2"]
    s5["PUBLISH ds:events:price 'premium plan 12.99'<br/>→ (integer) 1"]
    s6["SPUBLISH ds:events:{movie:603} 'subtitles added'<br/>→ (integer) 0"]
    s7["PUBSUB SHARDCHANNELS ds:*<br/>→ (empty array)"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
    s6 --> s7
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/pubsub-sequence" title="PUBLISH delivers to the subscribers connected at that moment, and stores nothing" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/pubsub-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant pub as Publisher
    participant valkey as Valkey
    participant s1 as SUBSCRIBE
    participant s2 as PSUBSCRIBE ds:events:*
    pub->>valkey: PUBLISH ds:events:new-release "603 is back"
    valkey-->>pub: (integer) 0
    s1->>valkey: SUBSCRIBE ds:events:new-release
    s2->>valkey: PSUBSCRIBE "ds:events:*"
    pub->>valkey: PUBLISH ds:events:new-release "…4K"
    valkey-->>pub: (integer) 2
    valkey->>s1: message
    valkey->>s2: pmessage
    pub->>valkey: PUBLISH ds:events:price "…12.99"
    valkey-->>pub: (integer) 1
    valkey->>s2: pmessage
```

</details>

## Do it

<!-- cli-only: a subscriber holds its connection open, which Valkey Admin's Send Command does not do, so subscribers run in terminals -->

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/pubsub.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/pubsub.mp4). Recorded with rrweb on the workshop instance.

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

2. Publish before anyone listens. The reply is the number of receivers:

```bash
PUBLISH ds:events:new-release "603 is back"
```

![What PUBLISH does: No subscriber: the message is dropped](/static/diagrams/lessons/01-data-structures/pubsub/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/pubsub/01.mp4" aria-label="Valkey Admin sending PUBLISH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PUBLISH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/pubsub/01.mp4)

[Watch PUBLISH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/pubsub&step=1)

</details>

3. In code-server, open two new terminal tabs. Start one subscriber in each; both stay waiting for messages. A subscriber holds its connection open, which Valkey Admin's Send Command does not do, so subscribers always run in a terminal.

```bash
docker exec -it valkey-bundle sh -c 'VALKEYCLI_AUTH="$VALKEY_PASSWORD" exec valkey-cli SUBSCRIBE ds:events:new-release'
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "subscribe"
2) "ds:events:new-release"
3) (integer) 1
```

</details>

```bash
docker exec -it valkey-bundle sh -c 'VALKEYCLI_AUTH="$VALKEY_PASSWORD" exec valkey-cli PSUBSCRIBE "ds:events:*"'
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "psubscribe"
2) "ds:events:*"
3) (integer) 1
```

</details>

4. Back in your first console, look at the subscriptions and publish twice:

```bash
PUBSUB NUMSUB ds:events:new-release
```

![What PUBSUB does: PUBSUB NUMSUB counts direct subscribers; patterns are counted separately](/static/diagrams/lessons/01-data-structures/pubsub/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "ds:events:new-release"
2) (integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/pubsub/02.mp4" aria-label="Valkey Admin sending PUBSUB and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PUBSUB in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/pubsub/02.mp4)

[Watch PUBSUB in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/pubsub&step=3)

</details>

```bash
PUBLISH ds:events:new-release "157336 Interstellar is now in 4K"
```

![What PUBLISH does: Both subscribers receive a copy: the channel and the matching pattern](/static/diagrams/lessons/01-data-structures/pubsub/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/pubsub/03.mp4" aria-label="Valkey Admin sending PUBLISH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PUBLISH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/pubsub/03.mp4)

[Watch PUBLISH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/pubsub&step=4)

</details>

```bash
PUBLISH ds:events:price "premium plan 12.99"
```

![What PUBLISH does: Only the pattern ds:events:* matches this channel](/static/diagrams/lessons/01-data-structures/pubsub/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/pubsub/04.mp4" aria-label="Valkey Admin sending PUBLISH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PUBLISH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/pubsub/04.mp4)

[Watch PUBLISH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/pubsub&step=5)

</details>

Stop both subscribers with `Ctrl+C`.

5. Sharded Pub/Sub keeps a channel on the shard that owns its name, so a cluster does not copy every message to every node. It works the same on one server:

```bash
SPUBLISH ds:events:{movie:603} "subtitles added"
```

![What SPUBLISH does: SPUBLISH to a shard channel; no shard subscriber yet](/static/diagrams/lessons/01-data-structures/pubsub/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/pubsub/05.mp4" aria-label="Valkey Admin sending SPUBLISH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SPUBLISH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/pubsub/05.mp4)

[Watch SPUBLISH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/pubsub&step=6)

</details>

```bash
PUBSUB SHARDCHANNELS ds:*
```

![What PUBSUB does: PUBSUB SHARDCHANNELS lists shard channels with subscribers: none](/static/diagrams/lessons/01-data-structures/pubsub/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(empty array)
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/pubsub/06.mp4" aria-label="Valkey Admin sending PUBSUB and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PUBSUB in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/pubsub/06.mp4)

[Watch PUBSUB in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/pubsub&step=7)

</details>

## Check

After `Ctrl+C`, no pattern subscription is left:

```bash
PUBSUB NUMPAT
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/pubsub/07.mp4" aria-label="Valkey Admin sending PUBSUB and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PUBSUB in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/pubsub/07.mp4)

</details>

## Why it works

Valkey keeps a list of the connections subscribed to each channel and pattern, and `PUBLISH` writes the message to each of them; nothing is stored, so a subscriber that reconnects has missed what was sent meanwhile. A subscribed connection can only run subscribe commands, which is why it needs its own connection. Terminal 2 printed `message` with the text, terminal 3 printed `pmessage` for both messages. In a cluster, a classic `PUBLISH` goes to every node; `SPUBLISH` / `SSUBSCRIBE` send a shard channel's messages only to the shard that owns its slot, so Pub/Sub traffic scales with the cluster. A subscriber would run `SSUBSCRIBE ds:events:{movie:603}` in a terminal, like `SUBSCRIBE`.

## Next

[20. Streams: append, read and trim](../20-streams-append/)
