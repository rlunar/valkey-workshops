---
title: 1. Keys, TTL and lifecycle
sidebar:
  order: 210
---

## Outcome

You can store a value under a key, give it a lifetime, keep or clear that lifetime, and delete it.

**Time:** 7 minutes

## Real-life use case

A streaming service keeps promo banners, one-time codes and cached pages for minutes or hours, not forever. Giving each key a TTL lets Valkey delete it on time, so nobody runs a cleanup job and memory stays bounded.

<!-- flix:start -->
**In Valkey Flix.** The banner on the home page is a string with a TTL: it shows its remaining seconds and disappears when the TTL reaches 0. The movie page reads the title key you create here. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-01" title="Valkey Flix after lesson 1: the app reads 1 kind of data structure from Valkey; this lesson adds ds:promo:banner to the strings" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-01">Open the animated diagram on its own page</a></figcaption></figure>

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

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl" title="A key with its value and TTL badge; SET clears the TTL, KEEPTTL keeps it, and DEL removes the key" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["SET ds:movie:603:title 'The Matrix'<br/>→ OK"]
    s2["GET ds:movie:603:title<br/>→ 'The Matrix'"]
    s3["TYPE ds:movie:603:title<br/>→ string"]
    s4["EXISTS ds:movie:603:title ds:movie:999:title<br/>→ (integer) 1"]
    s5["EXPIRE ds:movie:603:title 120<br/>→ (integer) 1"]
    s6["TTL ds:movie:603:title<br/>→ (integer) 120"]
    s7["SET ds:movie:603:title 'The Matrix (1999)' KEEPTTL<br/>→ OK"]
    s8["TTL ds:movie:603:title<br/>→ (integer) 120"]
    s9["SET ds:movie:603:title 'The Matrix'<br/>→ OK"]
    s10["TTL ds:movie:603:title<br/>→ (integer) -1"]
    s11["SET ds:promo:banner 'Weekend sale' EX 5<br/>→ OK"]
    s12["PTTL ds:promo:banner<br/>→ (integer) 4964"]
    s13["DEL ds:movie:603:title<br/>→ (integer) 1"]
    s14["UNLINK ds:promo:banner<br/>→ (integer) 1"]
    s15["TTL ds:movie:603:title<br/>→ (integer) -2"]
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
    s14 --> s15
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl-sequence" title="A key lives until its TTL reaches 0; SET without KEEPTTL clears the TTL, and an expired key is gone" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant app as Your app
    participant valkey as Valkey
    Note left of app: t = 0 s
    app->>valkey: SET ds:movie:603:title "The Matrix"
    valkey-->>app: OK
    Note left of app: t = 0 s
    app->>valkey: EXPIRE ds:movie:603:title 120
    valkey-->>app: (integer) 1
    Note over valkey: expires at t = 120 s
    Note left of app: t = 20 s
    app->>valkey: TTL ds:movie:603:title
    valkey-->>app: (integer) 100
    Note left of app: t = 30 s
    app->>valkey: PERSIST ds:movie:603:title
    valkey-->>app: (integer) 1
    Note over valkey: no expiry
    Note left of app: t = 31 s
    app->>valkey: TTL ds:movie:603:title
    valkey-->>app: (integer) -1
    Note left of app: t = 40 s
    app->>valkey: EXPIRE ds:movie:603:title 60
    valkey-->>app: (integer) 1
    Note over valkey: expires at t = 100 s
    Note left of app: t = 50 s
    app->>valkey: SET ds:movie:603:title "The Matrix (1999)"
    valkey-->>app: OK
    Note over valkey: no expiry
    Note left of app: t = 60 s
    app->>valkey: EXPIRE ds:movie:603:title 10
    valkey-->>app: (integer) 1
    Note over valkey: expires at t = 70 s
    Note left of app: t = 70 s
    valkey->>valkey: TTL reaches 0: key deleted
    Note left of app: t = 71 s
    app->>valkey: GET ds:movie:603:title
    valkey-->>app: (nil)
    Note left of app: t = 71 s
    app->>valkey: TTL ds:movie:603:title
    valkey-->>app: (integer) -2
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/keys-and-ttl.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/keys-and-ttl.mp4). Recorded with rrweb on the workshop instance.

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

2. Store a movie title, read it back and check its type. Every key in this module starts with `ds:` so the last lesson can delete them all. If the **Workshop** connection is missing, add it as in [Connect to Valkey](../../00-getting-started/4-connect-to-valkey/).

Creates the movie title as a string key. A plain `SET` gives it no expiry, so it stays until something deletes it. Short text like this is stored as `embstr`, in one allocation together with the key name.

```bash
SET ds:movie:603:title "The Matrix"
```

![What SET does: SET creates the key with no expiry; short text is stored as embstr](/static/diagrams/lessons/01-data-structures/keys-and-ttl/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/keys-and-ttl/01.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/keys-and-ttl/01.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl&step=1)

</details>

Reads the title back. A read does not change the value or the TTL. A missing key would return `(nil)`, which is different from an empty string.

```bash
GET ds:movie:603:title
```

![What GET does: GET only reads the value; it does not touch the TTL](/static/diagrams/lessons/01-data-structures/keys-and-ttl/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"The Matrix"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/keys-and-ttl/02.mp4" aria-label="Valkey Admin sending GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/keys-and-ttl/02.mp4)

[Watch GET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl&step=2)

</details>

Asks which data structure the key holds. Later lessons store hashes, lists and sets under the same naming scheme, and `TYPE` tells them apart. A missing key reports `none`.

```bash
TYPE ds:movie:603:title
```

![What TYPE does: TYPE reports the structure under the key; a missing key would report none](/static/diagrams/lessons/01-data-structures/keys-and-ttl/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
string
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/keys-and-ttl/03.mp4" aria-label="Valkey Admin sending TYPE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TYPE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/keys-and-ttl/03.mp4)

[Watch TYPE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl&step=3)

</details>

Counts how many of the named keys exist, so one existing title and one missing title give 1, not a list of names. A key named twice is counted twice.

```bash
EXISTS ds:movie:603:title ds:movie:999:title
```

![What EXISTS does: EXISTS counts the keys that exist: 1 of the 2 names given](/static/diagrams/lessons/01-data-structures/keys-and-ttl/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/keys-and-ttl/04.mp4" aria-label="Valkey Admin sending EXISTS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXISTS in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/keys-and-ttl/04.mp4)

[Watch EXISTS in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl&step=4)

</details>

3. Give the key a lifetime of 120 seconds and read it:

Gives the title a lifetime of 120 seconds. Valkey stores an expiry time next to the key and removes the key once that time has passed. The reply 1 means the TTL was set; a missing key would return 0. The diagram counts the TTL down in real time.

```bash
EXPIRE ds:movie:603:title 120
```

![What EXPIRE does: EXPIRE stores an expiry time next to the key; the bar counts down live](/static/diagrams/lessons/01-data-structures/keys-and-ttl/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/keys-and-ttl/05.mp4" aria-label="Valkey Admin sending EXPIRE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXPIRE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/keys-and-ttl/05.mp4)

[Watch EXPIRE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl&step=5)

</details>

Returns the whole seconds left, so the number is at most 120 and falls as time passes. Two special replies matter later: -1 means the key has no expiry and -2 means there is no such key.

```bash
TTL ds:movie:603:title
```

![What TTL does: TTL returns the whole seconds left; the countdown keeps running](/static/diagrams/lessons/01-data-structures/keys-and-ttl/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 120
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/keys-and-ttl/06.mp4" aria-label="Valkey Admin sending TTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/keys-and-ttl/06.mp4)

[Watch TTL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl&step=6)

</details>

4. Overwrite the value twice: once keeping the TTL, once without:

Replaces the title with a longer one and keeps the countdown running. Without `KEEPTTL`, `SET` discards the expiry, as the step after next shows.

```bash
SET ds:movie:603:title "The Matrix (1999)" KEEPTTL
```

![What SET does: KEEPTTL replaces the value and leaves the countdown running](/static/diagrams/lessons/01-data-structures/keys-and-ttl/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/keys-and-ttl/07.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/keys-and-ttl/07.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl&step=7)

</details>

Reads the TTL again to confirm the countdown did not restart. It continues from where it was, a little under 120 if you were slow, and does not go back to 120.

```bash
TTL ds:movie:603:title
```

![What TTL does: The TTL did not restart: KEEPTTL kept it](/static/diagrams/lessons/01-data-structures/keys-and-ttl/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 120
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/keys-and-ttl/08.mp4" aria-label="Valkey Admin sending TTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/keys-and-ttl/08.mp4)

[Watch TTL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl&step=8)

</details>

A plain `SET` replaces the value and also clears the TTL. The reply is `OK` either way, so a cached value rewritten like this silently becomes permanent. `PERSIST` removes a TTL on purpose without touching the value; the time-order diagram above shows both.

```bash
SET ds:movie:603:title "The Matrix"
```

![What SET does: A plain SET replaces the value and clears the TTL: the key is now permanent](/static/diagrams/lessons/01-data-structures/keys-and-ttl/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/keys-and-ttl/09.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/keys-and-ttl/09.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl&step=9)

</details>

The -1 is the proof that the previous `SET` cleared the TTL: the key exists and never expires.

```bash
TTL ds:movie:603:title
```

![What TTL does: TTL -1: the key exists and never expires](/static/diagrams/lessons/01-data-structures/keys-and-ttl/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) -1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/keys-and-ttl/10.mp4" aria-label="Valkey Admin sending TTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/keys-and-ttl/10.mp4)

[Watch TTL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl&step=10)

</details>

5. Set a value and its lifetime in one command, then read the time left in milliseconds:

Writes the value and a 5-second TTL in one atomic command. With `SET` followed by `EXPIRE`, a client that crashed in between would leave a banner that never expires. The diagram holds on this step so you can watch the key expire.

```bash
SET ds:promo:banner "Weekend sale" EX 5
```

![What SET does: SET EX writes value and TTL in one step; watch the key expire after 5 s](/static/diagrams/lessons/01-data-structures/keys-and-ttl/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/keys-and-ttl/11.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/keys-and-ttl/11.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl&step=11)

</details>

Same as `TTL`, but in milliseconds, so the reply is a little under 5000 because time has passed since the `SET`. If more than 5 seconds have passed, the key is already gone and the reply is -2.

```bash
PTTL ds:promo:banner
```

![What PTTL does: PTTL is TTL in milliseconds; a few ms of the 5000 have already passed](/static/diagrams/lessons/01-data-structures/keys-and-ttl/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4964
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/keys-and-ttl/12.mp4" aria-label="Valkey Admin sending PTTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PTTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/keys-and-ttl/12.mp4)

[Watch PTTL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl&step=12)

</details>

6. Delete both keys and check the TTL of a key that no longer exists:

Deletes the title and returns 1, the number of keys removed. On Valkey 9.2 `lazyfree-lazy-user-del` is `yes`, so `DEL` frees a large value in the background just like `UNLINK`; the reply comes back at once either way.

```bash
DEL ds:movie:603:title
```

![What DEL does: DEL removes the key and returns how many keys it removed](/static/diagrams/lessons/01-data-structures/keys-and-ttl/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/keys-and-ttl/13.mp4" aria-label="Valkey Admin sending DEL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch DEL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/keys-and-ttl/13.mp4)

[Watch DEL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl&step=13)

</details>

Deletes the banner and returns 1 if it still existed. If more than 5 seconds have passed since the `SET ... EX 5` in step 5, the banner has already expired and the reply is 0.

```bash
UNLINK ds:promo:banner
```

![What UNLINK does: UNLINK removes the key at once and frees large values in the background](/static/diagrams/lessons/01-data-structures/keys-and-ttl/step-14.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/keys-and-ttl/14.mp4" aria-label="Valkey Admin sending UNLINK and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch UNLINK in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/keys-and-ttl/14.mp4)

[Watch UNLINK in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl&step=14)

</details>

The title key was deleted two commands ago. A key that expired or was never created gives the same -2, so `TTL` cannot tell you why a key is missing.

```bash
TTL ds:movie:603:title
```

![What TTL does: TTL -2: no such key, whether deleted, expired or never created](/static/diagrams/lessons/01-data-structures/keys-and-ttl/step-15.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) -2
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/keys-and-ttl/15.mp4" aria-label="Valkey Admin sending TTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/keys-and-ttl/15.mp4)

[Watch TTL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/keys-and-ttl&step=15)

</details>

## Check

Both keys are gone:

```bash
EXISTS ds:movie:603:title ds:promo:banner
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/keys-and-ttl/16.mp4" aria-label="Valkey Admin sending EXISTS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXISTS in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/keys-and-ttl/16.mp4)

</details>

## Why it works

Valkey keeps an expiry time next to each key that has one. It deletes an expired key when a client touches it, and a background job samples keys with a TTL and deletes the expired ones, so an expired key never comes back. Valkey Admin shows the same replies without the `(integer)` label and the quotes, an empty reply for `nil` and `0`, and errors as *An error was signalled by the server*.

## Next

[2. Copy, rename and find keys](../2-key-operations/)
