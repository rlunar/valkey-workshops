---
title: "12. Lists: blocking pops and moves"
sidebar:
  order: 320
---

## Outcome

You can wait for an item with a timeout instead of polling, move an item to an in-progress list in one step, and pop from whichever of several lists has items.

**Time:** 7 minutes

## Real-life use case

Encoding workers wait for uploads. Polling an empty list every 100 ms wastes thousands of calls per worker; a blocking pop parks the connection until an item arrives. Moving the item to an in-progress list in the same step means a worker that crashes does not lose it. The Queues module builds reliable queues on this.

<!-- flix:start -->
**In Valkey Flix.** Uploaded movies wait in an encoding queue; workers block until a job arrives. The sidebar shows how many are waiting. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-12" title="Valkey Flix after lesson 12: the app reads 4 kinds of data structure from Valkey; this lesson adds ds:jobs:encode to the lists" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-12">Open the animated diagram on its own page</a></figcaption></figure>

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
    viewer -->|"pages"| app
    app -->|"GLIDE"| valkey
    valkey --> strings
    valkey --> hashes
    valkey --> pathhash
    valkey --> lists
```

</details>

<!-- flix:end -->

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists-blocking" title="An encode queue and an in-progress list; BLMOVE moves 604 from one to the other" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists-blocking">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["RPUSH ds:jobs:encode 603 604<br/>→ (integer) 2"]
    s2["BLPOP ds:jobs:encode 2<br/>→ 1) 'ds:jobs:encode'"]
    s3["BLMOVE ds:jobs:encode ds:jobs:encoding RIGHT LEFT 2<br/>→ '604'"]
    s4["LMPOP 2 ds:jobs:encode ds:jobs:encoding LEFT COUNT 5<br/>→ 1) 'ds:jobs:encoding'"]
    s5["BLPOP ds:jobs:encode 2<br/>→ (nil)"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists-blocking-sequence" title="A blocked pop waits on the server and returns as soon as a job is pushed, or nil when the timeout ends" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists-blocking-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant up as Uploader
    participant valkey as Valkey
    participant w1 as Encoder 1
    participant w2 as Encoder 2
    Note left of up: t = 0 s
    w1->>valkey: BLPOP ds:jobs:encode 0
    Note over valkey: waiting: Encoder 1, no CPU used
    Note left of up: t = 1 s
    w2->>valkey: BLPOP ds:jobs:encode 0
    Note over valkey: waiting: Encoder 1, Encoder 2
    Note left of up: t = 4 s
    up->>valkey: RPUSH ds:jobs:encode 603
    valkey-->>up: (integer) 1
    Note left of up: t = 4 s
    valkey->>w1: ds:jobs:encode, 603
    Note over valkey: waiting: Encoder 2
    Note left of up: t = 6 s
    up->>valkey: RPUSH ds:jobs:encode 604
    valkey-->>up: (integer) 1
    Note left of up: t = 6 s
    valkey->>w2: ds:jobs:encode, 604
    Note over valkey: waiting: nobody
    Note left of up: t = 7 s
    w1->>valkey: BLPOP ds:jobs:encode 2
    Note left of up: t = 9 s
    valkey->>w1: (nil)
    Note over valkey: waiting: nobody
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists-blocking.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/lists-blocking.mp4). Recorded with rrweb on the workshop instance.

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

2. Queue two uploads, then take one with a 2-second timeout:

Two uploads wait to be encoded. `RPUSH` adds them at the tail, so 603 is at the head and is served first. The push creates the key.

```bash
RPUSH ds:jobs:encode 603 604
```

![What RPUSH does: RPUSH adds both jobs at the tail, so 603 is at the head and will be served first](/static/diagrams/lessons/01-data-structures/lists-blocking/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists-blocking/01.mp4" aria-label="Valkey Admin sending RPUSH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch RPUSH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists-blocking/01.mp4)

[Watch RPUSH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists-blocking&step=1)

</details>

The list has items, so `BLPOP` does not wait: it pops the head and replies at once. The reply carries the key name as well as the item, because `BLPOP` can watch several keys. The `2` is the longest it will wait, in seconds.

```bash
BLPOP ds:jobs:encode 2
```

![What BLPOP does: The list has an item, so BLPOP does not wait: it pops the head, 603, with its key](/static/diagrams/lessons/01-data-structures/lists-blocking/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "ds:jobs:encode"
2) "603"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists-blocking/02.mp4" aria-label="Valkey Admin sending BLPOP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BLPOP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists-blocking/02.mp4)

[Watch BLPOP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists-blocking&step=2)

</details>

3. Move the next job to an in-progress list in one step:

`BLMOVE` pops the tail of the queue (`RIGHT`) and pushes it onto the head of the in-progress list (`LEFT`) as one step, waiting up to 2 seconds if the queue is empty. The job is always in exactly one of the two lists, so a worker that crashes leaves it in `ds:jobs:encoding`. Because `RPUSH` also writes at the tail, this takes the newest job; use `LEFT` as the source to take the oldest.

```bash
BLMOVE ds:jobs:encode ds:jobs:encoding RIGHT LEFT 2
```

![What BLMOVE does: BLMOVE takes the tail, 604, and puts it at the head of the in-progress list, atomically](/static/diagrams/lessons/01-data-structures/lists-blocking/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"604"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists-blocking/03.mp4" aria-label="Valkey Admin sending BLMOVE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BLMOVE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists-blocking/03.mp4)

[Watch BLMOVE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists-blocking&step=3)

</details>

4. Pop up to five items from the first of two lists that has any:

`LMPOP` takes the number of keys, then the keys, and pops from the first one that is not empty. `ds:jobs:encode` was deleted when its last item left, so it counts as empty and the pop comes from `ds:jobs:encoding`. The reply names that list before the items, because the caller cannot tell which key answered otherwise. `COUNT 5` is a maximum.

```bash
LMPOP 2 ds:jobs:encode ds:jobs:encoding LEFT COUNT 5
```

![What LMPOP does: LMPOP checks the keys in order and pops from the first non-empty one, naming it](/static/diagrams/lessons/01-data-structures/lists-blocking/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "ds:jobs:encoding"
2) 1) "604"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists-blocking/04.mp4" aria-label="Valkey Admin sending LMPOP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LMPOP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists-blocking/04.mp4)

[Watch LMPOP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists-blocking&step=4)

</details>

5. Wait on an empty list. The command blocks for 2 seconds and then returns nil:

The key does not exist, so the client is parked on the server for 2 seconds and uses no CPU while it waits. A push to the list during that time would wake it at once, as the sequence diagram shows. Here nothing arrives, so the reply is nil after the timeout; a timeout of `0` would wait forever.

```bash
BLPOP ds:jobs:encode 2
```

![What BLPOP does: The list is empty, so BLPOP parks this client for 2 s, then returns nil](/static/diagrams/lessons/01-data-structures/lists-blocking/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(nil)
(2.01s)
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists-blocking/05.mp4" aria-label="Valkey Admin sending BLPOP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BLPOP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists-blocking/05.mp4)

[Watch BLPOP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists-blocking&step=5)

</details>

## Check

A list that loses its last item is deleted, so both keys are gone:

```bash
EXISTS ds:jobs:encode ds:jobs:encoding
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists-blocking/06.mp4" aria-label="Valkey Admin sending EXISTS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXISTS in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists-blocking/06.mp4)

</details>

## Why it works

A blocked client costs nothing while it waits: the server keeps it in a list of clients waiting on that key and wakes the first one when a push arrives, so items are handed out in order. A timeout of 0 waits forever. `BLMOVE` (and `LMOVE`) take and park an item atomically, so it is either in the queue or in progress, never lost in between; a recovery job moves stale in-progress items back. In a cluster, both keys of `BLMOVE` must share a hash slot, for example `ds:jobs:{encode}` and `ds:jobs:{encode}:encoding`. Valkey Admin waits for a blocking command like any other, so keep the timeout short there.

## Next

[13. Sets: tags and membership](../13-sets/)
