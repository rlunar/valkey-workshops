---
title: 2. Copy, rename and find keys
sidebar:
  order: 220
---

## Outcome

You can copy and rename keys safely, set an expiry at a point in time, see when a key was last used, and find keys by type.

**Time:** 7 minutes

## Real-life use case

Catalog migrations rename keys (`title` becomes `title:old`), backups copy them, and cleanup jobs look for keys of one type or keys nobody read for a week. Each of these is one command that runs on the server, without reading the value.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations" title="Two string keys after COPY and RENAME; the old one has an absolute expiry time" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["SET ds:movie:603:title 'The Matrix'<br/>→ OK"]
    s2["COPY ds:movie:603:title ds:movie:603:title:backup<br/>→ (integer) 1"]
    s3["RENAME ds:movie:603:title:backup ds:movie:603:title:old<br/>→ OK"]
    s4["RENAMENX ds:movie:603:title:old ds:movie:603:title<br/>→ (integer) 0"]
    s5["EXPIREAT ds:movie:603:title:old 1893456000<br/>→ (integer) 1"]
    s6["EXPIRETIME ds:movie:603:title:old<br/>→ (integer) 1893456000"]
    s7["TOUCH ds:movie:603:title ds:movie:603:title:old ds:movie:999:title<br/>→ (integer) 2"]
    s8["OBJECT IDLETIME ds:movie:603:title<br/>→ (integer) 0"]
    s9["HSET ds:movie:603 title 'The Matrix'<br/>→ (integer) 1"]
    s10["SCAN 0 MATCH ds:movie:603* TYPE string COUNT 1000<br/>→ 1) '0'"]
    s11["SCAN 0 MATCH ds:movie:603* TYPE hash COUNT 1000<br/>→ 1) '0'"]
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
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations-sequence" title="EXPIREAT stores an absolute time: the key lives until that moment, whatever happens to it in between, and RENAME keeps its expiry" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant app as Your app
    participant valkey as Valkey
    Note left of app: now
    app->>valkey: SET ds:movie:603:title "The Matrix"
    valkey-->>app: OK
    Note left of app: now
    app->>valkey: COPY ds:movie:603:title ds:movie:603:title:backup
    valkey-->>app: (integer) 1
    Note left of app: now
    app->>valkey: RENAME …:backup ds:movie:603:title:old
    valkey-->>app: OK
    Note left of app: now
    app->>valkey: EXPIREAT ds:movie:603:title:old 1893456000
    valkey-->>app: (integer) 1
    Note over valkey: expires 2030-01-01 00:00 UTC
    Note left of app: now
    app->>valkey: EXPIRETIME ds:movie:603:title:old
    valkey-->>app: (integer) 1893456000
    Note left of app: 2030-01-01
    valkey->>valkey: 2030-01-01: key deleted
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations.mp4). Recorded with rrweb on the workshop instance.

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

2. Create a key and copy it:

```bash
SET ds:movie:603:title "The Matrix"
```

![What SET does: The original key](/static/diagrams/lessons/01-data-structures/key-operations/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/01.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/01.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=1)

</details>

```bash
COPY ds:movie:603:title ds:movie:603:title:backup
```

![What COPY does: COPY writes the same value under a second name; 1 means it copied](/static/diagrams/lessons/01-data-structures/key-operations/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/02.mp4" aria-label="Valkey Admin sending COPY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch COPY in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/02.mp4)

[Watch COPY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=2)

</details>

3. Rename the copy, and see that `RENAMENX` refuses to overwrite an existing key:

```bash
RENAME ds:movie:603:title:backup ds:movie:603:title:old
```

![What RENAME does: RENAME moves the value to a new name; the old name disappears](/static/diagrams/lessons/01-data-structures/key-operations/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/03.mp4" aria-label="Valkey Admin sending RENAME and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch RENAME in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/03.mp4)

[Watch RENAME in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=3)

</details>

```bash
RENAMENX ds:movie:603:title:old ds:movie:603:title
```

![What RENAMENX does: RENAMENX renames only if the target does not exist; it does, so nothing changes](/static/diagrams/lessons/01-data-structures/key-operations/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/04.mp4" aria-label="Valkey Admin sending RENAMENX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch RENAMENX in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/04.mp4)

[Watch RENAMENX in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=4)

</details>

4. Expire the old key at a fixed time (1 January 2030, as a Unix timestamp) instead of after a number of seconds:

```bash
EXPIREAT ds:movie:603:title:old 1893456000
```

![What EXPIREAT does: EXPIREAT stores an absolute expiry time](/static/diagrams/lessons/01-data-structures/key-operations/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/05.mp4" aria-label="Valkey Admin sending EXPIREAT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXPIREAT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/05.mp4)

[Watch EXPIREAT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=5)

</details>

```bash
EXPIRETIME ds:movie:603:title:old
```

![What EXPIRETIME does: EXPIRETIME returns that time; TTL would return the seconds left](/static/diagrams/lessons/01-data-structures/key-operations/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1893456000
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/06.mp4" aria-label="Valkey Admin sending EXPIRETIME and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXPIRETIME in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/06.mp4)

[Watch EXPIRETIME in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=6)

</details>

5. See when keys were last used. `TOUCH` counts as a use without reading the value:

```bash
TOUCH ds:movie:603:title ds:movie:603:title:old ds:movie:999:title
```

![What TOUCH does: TOUCH updates the last-access time of the keys that exist: 2 of 3](/static/diagrams/lessons/01-data-structures/key-operations/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/07.mp4" aria-label="Valkey Admin sending TOUCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TOUCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/07.mp4)

[Watch TOUCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=7)

</details>

```bash
OBJECT IDLETIME ds:movie:603:title
```

![What OBJECT does: Seconds since the key was last read or written; eviction uses it to find cold keys](/static/diagrams/lessons/01-data-structures/key-operations/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/08.mp4" aria-label="Valkey Admin sending OBJECT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch OBJECT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/08.mp4)

[Watch OBJECT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=8)

</details>

6. Find keys of one type. `SCAN … TYPE` filters on the server:

```bash
HSET ds:movie:603 title "The Matrix"
```

![What HSET does: A hash under a similar name](/static/diagrams/lessons/01-data-structures/key-operations/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/09.mp4" aria-label="Valkey Admin sending HSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/09.mp4)

[Watch HSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=9)

</details>

```bash
SCAN 0 MATCH ds:movie:603* TYPE string COUNT 1000
```

![What SCAN does: Only the string keys match](/static/diagrams/lessons/01-data-structures/key-operations/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "ds:movie:603:title"
   2) "ds:movie:603:title:old"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/10.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/10.mp4)

[Watch SCAN in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=10)

</details>

```bash
SCAN 0 MATCH ds:movie:603* TYPE hash COUNT 1000
```

![What SCAN does: Only the hash matches](/static/diagrams/lessons/01-data-structures/key-operations/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "ds:movie:603"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/11.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/11.mp4)

[Watch SCAN in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=11)

</details>

## Check

Remove the two extra keys:

```bash
DEL ds:movie:603:title:old ds:movie:603
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/12.mp4" aria-label="Valkey Admin sending DEL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch DEL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/12.mp4)

</details>

## Why it works

`COPY` and `RENAME` run on the server and never send the value to the client, so they cost the same for 10 bytes or 10 MB. `RENAME` overwrites an existing target (and in a cluster both names must be in the same hash slot); use `RENAMENX` or `COPY` without `REPLACE` when the target must not be lost. Valkey tracks the last access of every key; with an LRU eviction policy it evicts the keys with the highest `OBJECT IDLETIME` first. `SCAN … TYPE` still walks the whole keyspace, but it returns only the type you asked for.

## Next

[3. Key naming](../3-key-naming/)
