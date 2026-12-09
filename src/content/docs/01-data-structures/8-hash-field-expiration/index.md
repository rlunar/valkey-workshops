---
title: 8. Hash field expiration
sidebar:
  order: 280
---

## Outcome

You can give each field of a hash its own TTL, read a field's remaining time, and remove or keep a field's expiry.

**Time:** 7 minutes

## Real-life use case

A viewer rents several movies, each for 48 hours from the moment of rental. With field expiration (Valkey 9.0 and later), one hash per user holds all rentals and each one disappears on time; before, you needed one key per rental or a cleanup job.

<!-- flix:start -->
**In Valkey Flix.** A rental is one field of the user's rentals hash with its own 48-hour TTL; the movie page counts it down. **Rent for 48 h** in the app does the same with `HSETEX`. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-08" title="Valkey Flix after lesson 8: the app reads 2 kinds of data structure from Valkey; this lesson adds ds:user:42:rentals to the hashes" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-08">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    viewer(["Viewer<br/>browser"])
    app["Valkey Flix<br/>Streamlit app"]
    valkey[("Valkey Bundle<br/>127.0.0.1:16379")]
    strings[["Strings<br/>titles · views · locks"]]
    hashes[["Hashes<br/>movies · rentals"]]
    viewer -->|"pages"| app
    app -->|"GLIDE"| valkey
    valkey --> strings
    valkey --> hashes
```

</details>

<!-- flix:end -->

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hash-field-expiration" title="The rentals hash with a TTL column: one field expires while the others stay" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hash-field-expiration">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["HSETEX ds:user:42:rentals EX 172800 FIELDS 2 movie:603 HD movie:604 4K<br/>→ (integer) 1"]
    s2["HSET ds:user:42:rentals movie:605 SD<br/>→ (integer) 1"]
    s3["HTTL ds:user:42:rentals FIELDS 3 movie:603 movie:604 movie:605<br/>→ 1) (integer) 172800"]
    s4["HEXPIRE ds:user:42:rentals 60 FIELDS 1 movie:605<br/>→ 1) (integer) 1"]
    s5["HGETEX ds:user:42:rentals PERSIST FIELDS 1 movie:603<br/>→ 1) 'HD'"]
    s6["HPEXPIRE ds:user:42:rentals 1 FIELDS 1 movie:604<br/>→ 1) (integer) 1"]
    s7["HGETALL ds:user:42:rentals<br/>→ 1) 'movie:603'"]
    s8["TTL ds:user:42:rentals<br/>→ (integer) -1"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
    s6 --> s7
    s7 --> s8
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hash-field-expiration-sequence" title="Each field of the rentals hash has its own expiry; expired fields disappear while the hash and the other fields stay" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hash-field-expiration-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant svc as Rental service
    participant valkey as Valkey
    Note left of svc: t = 0 s
    svc->>valkey: HSETEX ds:user:42:rentals EX 172800 FIELDS 2 movie:603 HD movie:604 4K
    valkey-->>svc: (integer) 1
    Note left of svc: t = 0 s
    svc->>valkey: HSET ds:user:42:rentals movie:605 SD
    valkey-->>svc: (integer) 1
    Note left of svc: t = 1 s
    svc->>valkey: HEXPIRE … 60 FIELDS 1 movie:605
    valkey-->>svc: 1) (integer) 1
    Note left of svc: t = 2 s
    svc->>valkey: HPEXPIRE … 1 FIELDS 1 movie:604
    valkey-->>svc: 1) (integer) 1
    Note left of svc: t = 2 s
    valkey->>valkey: field movie:604 deleted
    Note left of svc: t = 3 s
    svc->>valkey: HGETALL ds:user:42:rentals
    valkey-->>svc: movie:603 HD, movie:605 SD
    Note left of svc: t = 61 s
    valkey->>valkey: field movie:605 deleted
    Note left of svc: t = 62 s
    svc->>valkey: HGETALL ds:user:42:rentals
    valkey-->>svc: movie:603 HD
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hash-field-expiration.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/hash-field-expiration.mp4). Recorded with rrweb on the workshop instance.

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

2. Rent two movies for 48 hours (172,800 seconds) and add one without a TTL:

`HSETEX` writes two rentals and gives both fields a 48-hour TTL (`EX 172800`, in seconds) in one command, so a field is never stored without its expiry. The reply `1` means all fields were set; the hash key itself gets no TTL.

```bash
HSETEX ds:user:42:rentals EX 172800 FIELDS 2 movie:603 HD movie:604 4K
```

![What HSETEX does: HSETEX writes both fields and a 48-hour TTL together; 1 means all were set](/static/diagrams/lessons/01-data-structures/hash-field-expiration/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hash-field-expiration/01.mp4" aria-label="Valkey Admin sending HSETEX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSETEX in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hash-field-expiration/01.mp4)

[Watch HSETEX in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hash-field-expiration&step=1)

</details>

A plain `HSET` adds `movie:605` with no TTL, so this rental would stay until something deletes it. The same plain `HSET` on an existing field also clears that field's TTL, so rewrite a rental with `HSETEX ... KEEPTTL` if it must keep its expiry.

```bash
HSET ds:user:42:rentals movie:605 SD
```

![What HSET does: A plain HSET adds movie:605 with no TTL, so it never expires](/static/diagrams/lessons/01-data-structures/hash-field-expiration/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hash-field-expiration/02.mp4" aria-label="Valkey Admin sending HSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hash-field-expiration/02.mp4)

[Watch HSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hash-field-expiration&step=2)

</details>

`HTTL` reads the remaining seconds of several fields in one call, in the order you list them. `-1` means the field exists without a TTL, and `-2` would mean the field does not exist; the first two values are 172800 only because they were just set, and they count down from there.

```bash
HTTL ds:user:42:rentals FIELDS 3 movie:603 movie:604 movie:605
```

![What HTTL does: HTTL returns each field's seconds left; -1 means the field has no TTL](/static/diagrams/lessons/01-data-structures/hash-field-expiration/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 172800
2) (integer) 172800
3) (integer) -1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hash-field-expiration/03.mp4" aria-label="Valkey Admin sending HTTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HTTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hash-field-expiration/03.mp4)

[Watch HTTL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hash-field-expiration&step=3)

</details>

3. Change field lifetimes: give `movie:605` 60 seconds, keep `movie:603` forever, end `movie:604` now (1 millisecond):

`HEXPIRE` sets a TTL on fields that already exist and replies with one code per field: `1` means the TTL was set, `-2` means the field is missing. From now on `movie:605` is deleted 60 seconds later while the rest of the hash stays.

```bash
HEXPIRE ds:user:42:rentals 60 FIELDS 1 movie:605
```

![What HEXPIRE does: HEXPIRE gives movie:605 a 60 s TTL; only this field is affected](/static/diagrams/lessons/01-data-structures/hash-field-expiration/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hash-field-expiration/04.mp4" aria-label="Valkey Admin sending HEXPIRE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HEXPIRE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hash-field-expiration/04.mp4)

[Watch HEXPIRE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hash-field-expiration&step=4)

</details>

`HGETEX` returns the value and changes the TTL in the same step; `PERSIST` removes the expiry, so `movie:603` becomes a permanent rental. The reply is the value, `HD`, not a status code.

```bash
HGETEX ds:user:42:rentals PERSIST FIELDS 1 movie:603
```

![What HGETEX does: HGETEX PERSIST returns HD and removes the TTL: movie:603 is kept for good](/static/diagrams/lessons/01-data-structures/hash-field-expiration/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "HD"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hash-field-expiration/05.mp4" aria-label="Valkey Admin sending HGETEX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HGETEX in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hash-field-expiration/05.mp4)

[Watch HGETEX in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hash-field-expiration&step=5)

</details>

`HPEXPIRE` is `HEXPIRE` in milliseconds, so a 1 ms TTL ends the rental of `movie:604` almost immediately. The reply `1` only says the TTL was set; the deletion happens right after, when the field is next touched or by the background expiry.

```bash
HPEXPIRE ds:user:42:rentals 1 FIELDS 1 movie:604
```

![What HPEXPIRE does: HPEXPIRE 1 ms ends movie:604 at once; the other fields are untouched](/static/diagrams/lessons/01-data-structures/hash-field-expiration/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hash-field-expiration/06.mp4" aria-label="Valkey Admin sending HPEXPIRE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HPEXPIRE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hash-field-expiration/06.mp4)

[Watch HPEXPIRE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hash-field-expiration&step=6)

</details>

`HGETALL` shows the hash after the expiry: `movie:604` is gone and `movie:603` and `movie:605` remain. An expired field is never returned, even if the background job has not freed it yet, and the hash is not deleted while other fields remain.

```bash
HGETALL ds:user:42:rentals
```

![What HGETALL does: The expired field is not returned; movie:603 and movie:605 stay](/static/diagrams/lessons/01-data-structures/hash-field-expiration/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "movie:603"
2) "HD"
3) "movie:605"
4) "SD"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hash-field-expiration/07.mp4" aria-label="Valkey Admin sending HGETALL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HGETALL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hash-field-expiration/07.mp4)

[Watch HGETALL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hash-field-expiration&step=7)

</details>

4. Check that the key itself has no TTL:

`TTL` on the hash key replies `-1`: the key has no expiry, because only fields carry one. The key is removed on its own only when its last field expires or is deleted.

```bash
TTL ds:user:42:rentals
```

![What TTL does: TTL is -1: the hash has no expiry, only its fields do](/static/diagrams/lessons/01-data-structures/hash-field-expiration/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) -1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hash-field-expiration/08.mp4" aria-label="Valkey Admin sending TTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hash-field-expiration/08.mp4)

[Watch TTL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hash-field-expiration&step=8)

</details>

## Check

The server counts the hash among the keys with expiring fields (`keys_with_volatile_items`); the other numbers depend on what else you stored:

```bash
INFO keyspace
```

<details class="vk-expand"><summary>Expected response</summary>

```text
# Keyspace
db0:keys=…,expires=…,avg_ttl=…,keys_with_volatile_items=1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hash-field-expiration/09.mp4" aria-label="Valkey Admin sending INFO and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch INFO in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hash-field-expiration/09.mp4)

</details>

## Why it works

Valkey stores an expiry time per field and deletes expired fields the same way it deletes expired keys: on access, and in a background job. The commands follow the key commands with an `H` in front: `HEXPIRE` / `HPEXPIRE` set, `HTTL` / `HPTTL` read, `HPERSIST` clears; `HSETEX` and `HGETEX` write or read and set the TTL in one step. Valkey Admin shows `HTTL` replies as a numbered list (`0`, `172800`, `1`, `172800`). Sessions with per-device tokens are another common use; the Sessions module builds them.

## Next

[9. Path Hash: paths with fields](../9-path-hash-paths/)
