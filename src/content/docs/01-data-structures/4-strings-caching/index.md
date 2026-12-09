---
title: "4. Strings: caching values"
sidebar:
  order: 240
---

## Outcome

You can cache a JSON document with a TTL, extend or remove the TTL as you read, write several keys at once only if none exists, and swap a value while reading the old one.

**Time:** 8 minutes

## Real-life use case

A movie page shows the same details to millions of viewers. The service caches the rendered JSON for a few minutes, extends the lifetime of hot pages when they are read, and writes related keys together so a reader never sees half of them.

<!-- flix:start -->
**In Valkey Flix.** A movie page is rendered from a cached JSON string with a TTL, so a popular title costs one `GET` instead of a database query. The view counters you create feed the movie page. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-04" title="Valkey Flix after lesson 4: the app reads 1 kind of data structure from Valkey; this lesson adds ds:cache:movie:603 to the strings" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-04">Open the animated diagram on its own page</a></figcaption></figure>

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

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-caching" title="The cached JSON string with its TTL; GETEX extends the TTL from 300 to 600 seconds" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-caching">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["SET ds:cache:movie:603 '{'id':603,'title':'The Matrix'}' EX 300<br/>→ OK"]
    s2["GET ds:cache:movie:603<br/>→ '{'id':603,'title':'The Matrix'}'"]
    s3["GETEX ds:cache:movie:603 EX 600<br/>→ '{'id':603,'title':'The Matrix'}'"]
    s4["TTL ds:cache:movie:603<br/>→ (integer) 600"]
    s5["GETEX ds:cache:movie:603 PERSIST<br/>→ '{'id':603,'title':'The Matrix'}'"]
    s6["MSET ds:views:movie:604 7 ds:views:movie:605 3<br/>→ OK"]
    s7["MSETNX ds:views:movie:605 9 ds:views:movie:606 1<br/>→ (integer) 0"]
    s8["MGET ds:views:movie:604 ds:views:movie:605 ds:views:movie:606<br/>→ 1) '7'"]
    s9["SET ds:views:movie:604 0 GET<br/>→ '7'"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
    s6 --> s7
    s7 --> s8
    s8 --> s9
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-caching-sequence" title="Each GETEX read pushes the cache entry's expiry out again, so a page that keeps being read stays cached" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-caching-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant page as Movie page
    participant valkey as Valkey
    Note left of page: t = 0 s
    page->>valkey: SET ds:cache:movie:603 … EX 300
    valkey-->>page: OK
    Note over valkey: expires at t = 300 s
    Note left of page: t = 200 s
    page->>valkey: GETEX ds:cache:movie:603 EX 600
    valkey-->>page: the JSON
    Note over valkey: expires at t = 800 s
    Note left of page: t = 700 s
    page->>valkey: GET ds:cache:movie:603
    valkey-->>page: the JSON
    Note left of page: t = 800 s
    valkey->>valkey: TTL reaches 0: key deleted
    Note left of page: t = 801 s
    page->>valkey: GET ds:cache:movie:603
    valkey-->>page: (nil)
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-caching.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-caching.mp4). Recorded with rrweb on the workshop instance.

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

2. Cache the movie as JSON for 5 minutes:

Caches the movie page as one JSON string for 5 minutes. Valkey stores the text as opaque bytes and does not parse it. `EX 300` sets the TTL in the same command, so a cache entry never exists without an expiry. The backslashes only escape the quotes inside the command line. The diagram counts the TTL down in real time.

```bash
SET ds:cache:movie:603 "{\"id\":603,\"title\":\"The Matrix\"}" EX 300
```

![What SET does: SET EX stores the JSON as one string and its TTL in the same command](/static/diagrams/lessons/01-data-structures/strings-caching/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-caching/01.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-caching/01.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-caching&step=1)

</details>

A cache hit: the stored text comes back unchanged, and reading does not touch the TTL. After the TTL runs out the reply is `(nil)`, which the application treats as a miss and reloads from the database.

```bash
GET ds:cache:movie:603
```

![What GET does: GET returns the document in one round trip; reading does not change the TTL](/static/diagrams/lessons/01-data-structures/strings-caching/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"{\"id\":603,\"title\":\"The Matrix\"}"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-caching/02.mp4" aria-label="Valkey Admin sending GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-caching/02.mp4)

[Watch GET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-caching&step=2)

</details>

3. Read the page and extend its lifetime in the same command, then make it permanent:

Returns the page and resets its TTL to 600 seconds in one command, a sliding expiration. The new 600 replaces the 300 seconds that were left; it is not added to them. A page that keeps being read stays cached.

```bash
GETEX ds:cache:movie:603 EX 600
```

![What GETEX does: GETEX returns the value and resets the TTL to 600 s: a hot page stays cached](/static/diagrams/lessons/01-data-structures/strings-caching/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"{\"id\":603,\"title\":\"The Matrix\"}"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-caching/03.mp4" aria-label="Valkey Admin sending GETEX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GETEX in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-caching/03.mp4)

[Watch GETEX in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-caching&step=3)

</details>

Confirms the new lifetime. The reply is 600 or a few seconds below it, not 300 plus anything, which shows `GETEX` replaced the TTL.

```bash
TTL ds:cache:movie:603
```

![What TTL does: TTL confirms the new lifetime: 600 s replaced the 300 s, it was not added to them](/static/diagrams/lessons/01-data-structures/strings-caching/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 600
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-caching/04.mp4" aria-label="Valkey Admin sending TTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-caching/04.mp4)

[Watch TTL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-caching&step=4)

</details>

Reads the page and removes its TTL, so the entry is permanent from now on. `TTL` would now return -1. Use this for an entry that should stop expiring, such as a page you pin.

```bash
GETEX ds:cache:movie:603 PERSIST
```

![What GETEX does: GETEX PERSIST reads the value and removes the TTL: the entry is now permanent](/static/diagrams/lessons/01-data-structures/strings-caching/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"{\"id\":603,\"title\":\"The Matrix\"}"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-caching/05.mp4" aria-label="Valkey Admin sending GETEX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GETEX in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-caching/05.mp4)

[Watch GETEX in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-caching&step=5)

</details>

4. Write several keys at once with `MSET`, or only if none of them exists with `MSETNX`:

Writes both view counters in one atomic command, so no other client can see one key set and the other not. The reply is always `OK`, and existing keys are overwritten. Whole numbers are stored as `int`.

```bash
MSET ds:views:movie:604 7 ds:views:movie:605 3
```

![What MSET does: MSET writes both keys in one atomic command: no client sees only one of them](/static/diagrams/lessons/01-data-structures/strings-caching/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-caching/06.mp4" aria-label="Valkey Admin sending MSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch MSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-caching/06.mp4)

[Watch MSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-caching&step=6)

</details>

Writes only if none of the keys exists. `ds:views:movie:605` was just created, so the whole command is refused and the reply is 0. The other key, 606, is not written either.

```bash
MSETNX ds:views:movie:605 9 ds:views:movie:606 1
```

![What MSETNX does: 605 exists, so MSETNX writes neither key: all or nothing](/static/diagrams/lessons/01-data-structures/strings-caching/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-caching/07.mp4" aria-label="Valkey Admin sending MSETNX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch MSETNX in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-caching/07.mp4)

[Watch MSETNX in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-caching&step=7)

</details>

Reads three keys in one round trip. Replies come in the order of the names, and a missing key gives nil in its place: here 606, which confirms that `MSETNX` wrote nothing.

```bash
MGET ds:views:movie:604 ds:views:movie:605 ds:views:movie:606
```

![What MGET does: MGET reads all three in one round trip, in order; nil marks 606, which was never written](/static/diagrams/lessons/01-data-structures/strings-caching/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "7"
2) "3"
3) (nil)
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-caching/08.mp4" aria-label="Valkey Admin sending MGET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch MGET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-caching/08.mp4)

[Watch MGET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-caching&step=8)

</details>

5. Reset a value and get the old one back in the same command:

Sets the counter to 0 and returns the old value, 7, as one atomic step. This is how a worker can take the count and reset it without losing an increment in between. On a missing key the reply is `(nil)`. A plain `SET` clears a TTL, with or without `GET`; this key has none.

```bash
SET ds:views:movie:604 0 GET
```

![What SET does: SET … GET writes 0 and returns the old 7 in one step; nothing can change it in between](/static/diagrams/lessons/01-data-structures/strings-caching/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"7"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-caching/09.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-caching/09.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-caching&step=9)

</details>

## Check

The counter was reset:

```bash
GET ds:views:movie:604
```

<details class="vk-expand"><summary>Expected response</summary>

```text
"0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-caching/10.mp4" aria-label="Valkey Admin sending GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-caching/10.mp4)

</details>

## Why it works

A string stores any bytes under one key, so a cached response goes in and out with one command. `GETEX` changes the TTL as it reads, which keeps frequently read keys cached without a second command (a sliding expiration). `MSET` and `MSETNX` are atomic: other clients see all the keys or none of them. `SET … GET` swaps a value and returns the old one in one step, so nothing can change it in between. The Caching module builds cache-aside on top of these commands.

## Next

[5. Strings: counters and locks](../5-strings-counters/)
