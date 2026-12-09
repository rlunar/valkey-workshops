---
title: 3. Key naming
sidebar:
  order: 230
---

## Outcome

You can name keys so that one application's data groups together, can be found by pattern, and can be deleted safely.

**Time:** 6 minutes

## Real-life use case

Several services often share one Valkey cluster: the catalog, the player and the billing team all write keys. A naming rule such as `app:type:id:field` keeps them apart, lets an on-call engineer find one customer's keys, and lets each team clean up only its own.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming" title="Three keys in one flat keyspace; SCAN MATCH ds:movie:* reads the two movie keys" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["SET ds:movie:603:title 'The Matrix'<br/>→ OK"]
    s2["SET ds:movie:604:title 'The Matrix Reloaded'<br/>→ OK"]
    s3["SET ds:user:42:plan premium<br/>→ OK"]
    s4["SCAN 0 MATCH ds:movie:* COUNT 1000<br/>→ 1) '0'"]
    s5["MEMORY USAGE ds:user:42:plan<br/>→ (integer) 40"]
    s6["SET ds:u42p premium<br/>→ OK"]
    s7["MEMORY USAGE ds:u42p<br/>→ (integer) 32"]
    s8["DEL ds:u42p<br/>→ (integer) 1"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
    s6 --> s7
    s7 --> s8
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming.mp4). Recorded with rrweb on the workshop instance.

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

2. Create keys for two entity types:

```bash
SET ds:movie:603:title "The Matrix"
```

![What SET does: prefix ds, type movie, id 603, field title](/static/diagrams/lessons/01-data-structures/key-naming/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming/01.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming/01.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming&step=1)

</details>

```bash
SET ds:movie:604:title "The Matrix Reloaded"
```

![What SET does: Same pattern, another id](/static/diagrams/lessons/01-data-structures/key-naming/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming/02.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming/02.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming&step=2)

</details>

```bash
SET ds:user:42:plan premium
```

![What SET does: Another entity type under the same prefix](/static/diagrams/lessons/01-data-structures/key-naming/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming/03.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming/03.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming&step=3)

</details>

3. Find the movie keys by pattern. `SCAN` walks the keyspace a few keys at a time; `KEYS ds:*` would block the server while it reads every key.

```bash
SCAN 0 MATCH ds:movie:* COUNT 1000
```

![What SCAN does: SCAN returns a cursor (0: done) and the names that match](/static/diagrams/lessons/01-data-structures/key-naming/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "ds:movie:603:title"
   2) "ds:movie:604:title"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming/04.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming/04.mp4)

[Watch SCAN in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming&step=4)

</details>

In Valkey Admin, choose **Key Browser** (the key icon) and expand **ds**. The browser splits names on `:` into folders.

<img src="/static/img/en/01-data-structures/admin/key-browser-tree.png" alt="Valkey Admin Key Browser with the ds folder expanded into movie, user, views and other folders" width="800" loading="lazy" decoding="async" />

4. Compare the memory of a long and a short name:

```bash
MEMORY USAGE ds:user:42:plan
```

![What MEMORY does: 40 bytes: the name, the value and the key's header](/static/diagrams/lessons/01-data-structures/key-naming/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 40
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming/05.mp4" aria-label="Valkey Admin sending MEMORY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch MEMORY in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming/05.mp4)

[Watch MEMORY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming&step=5)

</details>

```bash
SET ds:u42p premium
```

![What SET does: The same value under a shorter name](/static/diagrams/lessons/01-data-structures/key-naming/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming/06.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming/06.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming&step=6)

</details>

```bash
MEMORY USAGE ds:u42p
```

![What MEMORY does: 8 bytes less](/static/diagrams/lessons/01-data-structures/key-naming/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 32
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming/07.mp4" aria-label="Valkey Admin sending MEMORY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch MEMORY in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming/07.mp4)

[Watch MEMORY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming&step=7)

</details>

```bash
DEL ds:u42p
```

![What DEL does: Remove the experiment](/static/diagrams/lessons/01-data-structures/key-naming/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming/08.mp4" aria-label="Valkey Admin sending DEL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch DEL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming/08.mp4)

[Watch DEL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming&step=8)

</details>

## Check

Only the user key matches the user pattern (your list can include keys from other lessons):

```bash
SCAN 0 MATCH ds:user:* COUNT 1000
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "ds:user:42:plan"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming/09.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming/09.mp4)

</details>

## Why it works

Valkey has no tables or folders: a key is a byte string, and the structure lives only in the name. Use one prefix per application (`ds:`), then the entity type and the id, separated by `:`. Keep names readable; 8 bytes saved per key is 8 MB per million keys, which matters only at large scale. In a cluster, braces such as `ds:{user:42}:plan` put related keys in the same hash slot; the Valkey topologies module covers this.

## Next

[4. Strings: caching values](../4-strings-caching/)
