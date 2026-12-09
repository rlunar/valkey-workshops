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

<!-- flix:start -->
**In Valkey Flix.** Before an editor changes a title, the service copies the key; renaming is how a new version replaces the old one in one step. The movie page reads `ds:movie:603:title`. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-02" title="Valkey Flix after lesson 2: the app reads 1 kind of data structure from Valkey; this lesson adds ds:movie:603:title to the strings" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-02">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    viewer(["Viewer<br/>browser"])
    app["Valkey Flix<br/>Streamlit app"]
    valkey[("Valkey Bundle<br/>127.0.0.1:16379")]
    strings[["Strings<br/>titles · views · locks"]]
    viewer -->|"pages"| app
    app -->|"GLIDE"| valkey
    valkey --> strings
```

</details>

<!-- flix:end -->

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

Creates the movie title that the rest of the lesson copies and renames. It is a plain string with no TTL.

```bash
SET ds:movie:603:title "The Matrix"
```

![What SET does: SET creates the title as a plain string with no expiry](/static/diagrams/lessons/01-data-structures/key-operations/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/01.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/01.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=1)

</details>

Duplicates the value on the server under a backup name, so the value never travels to the client. The reply 1 means the copy was made; 0 would mean the target already existed (`REPLACE` overwrites it). A TTL on the source would be copied as well.

```bash
COPY ds:movie:603:title ds:movie:603:title:backup
```

![What COPY does: COPY writes the same value under a second name on the server; 1 means it copied](/static/diagrams/lessons/01-data-structures/key-operations/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/02.mp4" aria-label="Valkey Admin sending COPY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch COPY in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/02.mp4)

[Watch COPY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=2)

</details>

3. Rename the copy, and see that `RENAMENX` refuses to overwrite an existing key:

Moves the backup to a new name in one step: the old name stops existing and the key keeps its value and its TTL. `RENAME` replaces a key that already has the new name without asking, which the next command guards against.

```bash
RENAME ds:movie:603:title:backup ds:movie:603:title:old
```

![What RENAME does: RENAME moves the value to a new name in one step; the old name disappears](/static/diagrams/lessons/01-data-structures/key-operations/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/03.mp4" aria-label="Valkey Admin sending RENAME and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch RENAME in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/03.mp4)

[Watch RENAME in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=3)

</details>

Tries to rename the old key back onto the live title. That name is taken, so `NX` refuses: the reply is 0 and both keys are unchanged. Plain `RENAME` here would have overwritten the live title.

```bash
RENAMENX ds:movie:603:title:old ds:movie:603:title
```

![What RENAMENX does: RENAMENX refuses because the target exists: 0, and both keys stay as they were](/static/diagrams/lessons/01-data-structures/key-operations/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/04.mp4" aria-label="Valkey Admin sending RENAMENX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch RENAMENX in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/04.mp4)

[Watch RENAMENX in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=4)

</details>

4. Expire the old key at a fixed time (1 January 2030, as a Unix timestamp) instead of after a number of seconds:

Sets an absolute expiry: Unix time 1893456000 is 1 January 2030, 00:00 UTC. Unlike `EXPIRE`, the deadline does not depend on when the command runs. The reply 1 means the TTL was set.

```bash
EXPIREAT ds:movie:603:title:old 1893456000
```

![What EXPIREAT does: EXPIREAT stores an absolute expiry time: 1 January 2030, 00:00 UTC](/static/diagrams/lessons/01-data-structures/key-operations/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/05.mp4" aria-label="Valkey Admin sending EXPIREAT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXPIREAT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/05.mp4)

[Watch EXPIREAT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=5)

</details>

Returns the stored deadline itself, not the seconds left; `TTL` gives the seconds left. -1 would mean the key has no expiry and -2 that it does not exist.

```bash
EXPIRETIME ds:movie:603:title:old
```

![What EXPIRETIME does: EXPIRETIME returns that moment; TTL would return the seconds left](/static/diagrams/lessons/01-data-structures/key-operations/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1893456000
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/06.mp4" aria-label="Valkey Admin sending EXPIRETIME and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXPIRETIME in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/06.mp4)

[Watch EXPIRETIME in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=6)

</details>

5. See when keys were last used. `TOUCH` counts as a use without reading the value:

Marks keys as just used without reading their values. The reply counts the keys that exist, 2 of the 3 names, because the movie 999 key was never created.

```bash
TOUCH ds:movie:603:title ds:movie:603:title:old ds:movie:999:title
```

![What TOUCH does: TOUCH resets the idle time of the 2 keys that exist without reading their values](/static/diagrams/lessons/01-data-structures/key-operations/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/07.mp4" aria-label="Valkey Admin sending TOUCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TOUCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/07.mp4)

[Watch TOUCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=7)

</details>

Returns the seconds since the key was last read or written. Right after the `TOUCH` it is 0 or 1. With an LRU `maxmemory-policy`, eviction removes the keys with the highest idle time first.

```bash
OBJECT IDLETIME ds:movie:603:title
```

![What OBJECT does: OBJECT IDLETIME is the seconds since the last access, the number LRU eviction uses](/static/diagrams/lessons/01-data-structures/key-operations/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/08.mp4" aria-label="Valkey Admin sending OBJECT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch OBJECT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/08.mp4)

[Watch OBJECT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=8)

</details>

6. Find keys of one type. `SCAN … TYPE` filters on the server:

Creates a hash named `ds:movie:603`, next to the string keys that start with the same text. The reply 1 is the number of fields added. The next two scans must tell the types apart.

```bash
HSET ds:movie:603 title "The Matrix"
```

![What HSET does: HSET adds a hash whose name matches the same pattern as the two strings](/static/diagrams/lessons/01-data-structures/key-operations/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-operations/09.mp4" aria-label="Valkey Admin sending HSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-operations/09.mp4)

[Watch HSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-operations&step=9)

</details>

Returns a cursor and the matching keys; cursor 0 means the scan is complete. `MATCH` filters by name and `TYPE string` keeps only strings, so the hash is left out although its name fits the pattern.

```bash
SCAN 0 MATCH ds:movie:603* TYPE string COUNT 1000
```

![What SCAN does: TYPE string keeps the two strings; the hash is skipped even though its name matches](/static/diagrams/lessons/01-data-structures/key-operations/step-10.svg)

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

The same pattern with `TYPE hash` returns only `ds:movie:603`. Both scans still walk the whole keyspace in batches; the filter only decides what is returned.

```bash
SCAN 0 MATCH ds:movie:603* TYPE hash COUNT 1000
```

![What SCAN does: TYPE hash keeps only ds:movie:603](/static/diagrams/lessons/01-data-structures/key-operations/step-11.svg)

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
