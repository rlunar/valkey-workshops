---
title: "7. Hashes: objects"
sidebar:
  order: 270
---

## Outcome

You can store a movie as a hash, read only the fields you need, update or add one field without rewriting the others, and scan a large hash.

**Time:** 9 minutes

## Real-life use case

Profiles, carts and catalog entries are objects with fields that change separately: the view count every second, the title almost never. A hash keeps them under one key, so a counter update sends a few bytes instead of the whole JSON document.

<!-- flix:start -->
**In Valkey Flix.** Each movie in the catalog is a hash: the movie page reads only the fields it shows. The fields you add to `ds:movie:603` appear in its **From your lessons** table. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-07" title="Valkey Flix after lesson 7: the app reads 2 kinds of data structure from Valkey; this lesson adds ds:movie:603 to the hashes" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-07">Open the animated diagram on its own page</a></figcaption></figure>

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

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes" title="The movie hash as a field and value table; HINCRBY adds a views field" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["HSET ds:movie:603 title 'The Matrix' year 1999 rating 8.2 runtime 136<br/>→ (integer) 4"]
    s2["HGET ds:movie:603 title<br/>→ 'The Matrix'"]
    s3["HMGET ds:movie:603 title year missing<br/>→ 1) 'The Matrix'"]
    s4["HGETALL ds:movie:603<br/>→ 1) 'title'"]
    s5["HINCRBY ds:movie:603 views 1<br/>→ (integer) 1"]
    s6["HINCRBYFLOAT ds:movie:603 rating 0.1<br/>→ '8.3'"]
    s7["HDEL ds:movie:603 runtime<br/>→ (integer) 1"]
    s8["HLEN ds:movie:603<br/>→ (integer) 4"]
    s9["HSETNX ds:movie:603 year 2003<br/>→ (integer) 0"]
    s10["HSETNX ds:movie:603 director 'The Wachowskis'<br/>→ (integer) 1"]
    s11["HVALS ds:movie:603<br/>→ 1) 'The Matrix'"]
    s12["HSTRLEN ds:movie:603 title<br/>→ (integer) 10"]
    s13["HSCAN ds:movie:603 0 MATCH t* COUNT 100<br/>→ 1) '0'"]
    s14["HRANDFIELD ds:movie:603 2<br/>→ 1) 'rating'"]
    s15["OBJECT ENCODING ds:movie:603<br/>→ 'listpack'"]
    s16["MEMORY USAGE ds:movie:603<br/>→ (integer) 128"]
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
    s15 --> s16
```

</details>

**When a hash outgrows its listpack**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes-sequence" title="A hash is a listpack up to 512 fields; the 513th field converts it to a hashtable, and deleting fields does not convert it back" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant svc as Catalog service
    participant valkey as Valkey
    Note left of svc: t = 0 s
    svc->>valkey: HSET ds:movie:603 f1 v … f512 v
    valkey-->>svc: (integer) 512
    Note left of svc: t = 1 s
    svc->>valkey: OBJECT ENCODING ds:movie:603
    valkey-->>svc: "listpack"
    Note left of svc: t = 2 s
    svc->>valkey: HSET ds:movie:603 f513 v
    valkey-->>svc: (integer) 1
    Note left of svc: t = 2 s
    valkey->>valkey: listpack converted to hashtable
    Note left of svc: t = 3 s
    svc->>valkey: OBJECT ENCODING ds:movie:603
    valkey-->>svc: "hashtable"
    Note left of svc: t = 4 s
    svc->>valkey: HDEL ds:movie:603 f513
    valkey-->>svc: (integer) 1
    Note left of svc: t = 5 s
    svc->>valkey: OBJECT ENCODING ds:movie:603
    valkey-->>svc: "hashtable"
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hashes.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/hashes.mp4). Recorded with rrweb on the workshop instance.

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

2. Store the movie's fields and read them back:

`HSET` creates the movie as one key with four fields and replies with the number of fields it added, not with the total. While the hash stays small, Valkey keeps it as a `listpack`, one compact block of field-value pairs, so it costs far less memory than four separate string keys.

```bash
HSET ds:movie:603 title "The Matrix" year 1999 rating 8.2 runtime 136
```

![What HSET does: HSET writes four fields in one call and returns how many are new](/static/diagrams/lessons/01-data-structures/hashes/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hashes/01.mp4" aria-label="Valkey Admin sending HSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hashes/01.mp4)

[Watch HSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes&step=1)

</details>

`HGET` finds one field and returns only its value, so a page that needs the title does not download the year, rating and runtime. In a `listpack` the lookup scans the pairs, which is fast because there are so few.

```bash
HGET ds:movie:603 title
```

![What HGET does: HGET returns one value and leaves the other fields alone](/static/diagrams/lessons/01-data-structures/hashes/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"The Matrix"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hashes/02.mp4" aria-label="Valkey Admin sending HGET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HGET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hashes/02.mp4)

[Watch HGET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes&step=2)

</details>

`HMGET` reads several fields in one round trip and returns the values in the order you asked for. The field `missing` does not exist, so its slot is nil: a missing field is not an error and not an empty string.

```bash
HMGET ds:movie:603 title year missing
```

![What HMGET does: HMGET returns values in the order asked; the missing field gives nil](/static/diagrams/lessons/01-data-structures/hashes/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "The Matrix"
2) "1999"
3) (nil)
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hashes/03.mp4" aria-label="Valkey Admin sending HMGET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HMGET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hashes/03.mp4)

[Watch HMGET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes&step=3)

</details>

`HGETALL` returns every field followed by its value, in the order they were written while the hash is a `listpack`. Its cost grows with the number of fields, so use it on small objects like this one and prefer `HSCAN` (below) on big hashes.

```bash
HGETALL ds:movie:603
```

![What HGETALL does: HGETALL reads every field and value; its cost grows with the field count](/static/diagrams/lessons/01-data-structures/hashes/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "title"
2) "The Matrix"
3) "year"
4) "1999"
5) "rating"
6) "8.2"
7) "runtime"
8) "136"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hashes/04.mp4" aria-label="Valkey Admin sending HGETALL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HGETALL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hashes/04.mp4)

[Watch HGETALL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes&step=4)

</details>

3. Update single fields:

`HINCRBY` adds an integer to one field and creates the field at 0 if it is missing, so `views` starts at 1 without a setup step. The other fields are untouched, and a view counter that changes every second never rewrites the title.

```bash
HINCRBY ds:movie:603 views 1
```

![What HINCRBY does: HINCRBY creates views at 0 and adds 1 without touching other fields](/static/diagrams/lessons/01-data-structures/hashes/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hashes/05.mp4" aria-label="Valkey Admin sending HINCRBY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HINCRBY in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hashes/05.mp4)

[Watch HINCRBY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes&step=5)

</details>

`HINCRBYFLOAT` does the same with decimals and replies with the new value as text. The reply is `8.3`, not `8.299999`, because Valkey formats the result as a decimal string instead of printing a raw binary float.

```bash
HINCRBYFLOAT ds:movie:603 rating 0.1
```

![What HINCRBYFLOAT does: HINCRBYFLOAT changes only rating: 8.2 becomes 8.3](/static/diagrams/lessons/01-data-structures/hashes/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"8.3"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hashes/06.mp4" aria-label="Valkey Admin sending HINCRBYFLOAT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HINCRBYFLOAT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hashes/06.mp4)

[Watch HINCRBYFLOAT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes&step=6)

</details>

`HDEL` removes one field and replies with how many fields it actually removed: 1 here, 0 if `runtime` had already been gone. The rest of the hash stays, and the key itself disappears only when its last field is deleted.

```bash
HDEL ds:movie:603 runtime
```

![What HDEL does: HDEL removes only runtime; the other fields stay](/static/diagrams/lessons/01-data-structures/hashes/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hashes/07.mp4" aria-label="Valkey Admin sending HDEL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HDEL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hashes/07.mp4)

[Watch HDEL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes&step=7)

</details>

`HLEN` returns the number of fields in constant time, without reading them. After the delete it is 4: `title`, `year`, `rating` and `views`.

```bash
HLEN ds:movie:603
```

![What HLEN does: HLEN counts the four remaining fields without reading them](/static/diagrams/lessons/01-data-structures/hashes/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hashes/08.mp4" aria-label="Valkey Admin sending HLEN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HLEN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hashes/08.mp4)

[Watch HLEN in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes&step=8)

</details>

4. Write a field only if it is missing, and read values, lengths and a sample:

`HSETNX` writes a field only if it does not exist yet, as one atomic check-and-write. `year` already exists, so the reply is 0 and the stored 1999 is not overwritten, which makes it safe for defaults that must not clobber real data.

```bash
HSETNX ds:movie:603 year 2003
```

![What HSETNX does: year exists, so HSETNX changes nothing and returns 0](/static/diagrams/lessons/01-data-structures/hashes/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hashes/09.mp4" aria-label="Valkey Admin sending HSETNX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSETNX in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hashes/09.mp4)

[Watch HSETNX in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes&step=9)

</details>

The same command on a field that is missing writes it and replies 1. Check the reply to know whether you won the write: this is the hash version of `SET ... NX` (see [lesson 5](../5-strings-counters/)).

```bash
HSETNX ds:movie:603 director "The Wachowskis"
```

![What HSETNX does: director is missing, so HSETNX writes it and returns 1](/static/diagrams/lessons/01-data-structures/hashes/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hashes/10.mp4" aria-label="Valkey Admin sending HSETNX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSETNX in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hashes/10.mp4)

[Watch HSETNX in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes&step=10)

</details>

`HVALS` returns the values without the field names, in the same order as the fields. It is the cheap choice when the position of each value is enough for you, and like `HGETALL` it reads the whole hash.

```bash
HVALS ds:movie:603
```

![What HVALS does: HVALS returns the values only, in field order](/static/diagrams/lessons/01-data-structures/hashes/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "The Matrix"
2) "1999"
3) "8.3"
4) "1"
5) "The Wachowskis"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hashes/11.mp4" aria-label="Valkey Admin sending HVALS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HVALS in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hashes/11.mp4)

[Watch HVALS in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes&step=11)

</details>

`HSTRLEN` returns the length of one value in bytes without sending the value. `The Matrix` is 10 bytes; a text with non-ASCII characters counts bytes, not characters.

```bash
HSTRLEN ds:movie:603 title
```

![What HSTRLEN does: HSTRLEN returns the 10 bytes of The Matrix without sending the text](/static/diagrams/lessons/01-data-structures/hashes/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 10
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hashes/12.mp4" aria-label="Valkey Admin sending HSTRLEN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSTRLEN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hashes/12.mp4)

[Watch HSTRLEN in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes&step=12)

</details>

`HSCAN` walks a hash in steps with a cursor, and `MATCH t*` keeps only the fields whose names start with `t`. A small `listpack` hash comes back in one call, so the returned cursor is `0` (done) and `COUNT` has no effect here. On a large hash the cursor tells you where to continue.

```bash
HSCAN ds:movie:603 0 MATCH t* COUNT 100
```

![What HSCAN does: HSCAN returns this small hash in one call; MATCH t* keeps only title](/static/diagrams/lessons/01-data-structures/hashes/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "title"
   2) "The Matrix"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hashes/13.mp4" aria-label="Valkey Admin sending HSCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hashes/13.mp4)

[Watch HSCAN in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes&step=13)

</details>

`HRANDFIELD` with a count returns that many distinct random fields, and the count is the maximum if the hash is smaller. Your reply will differ from the expected one, because the choice is random.

```bash
HRANDFIELD ds:movie:603 2
```

![What HRANDFIELD does: HRANDFIELD picks two random fields; yours can differ](/static/diagrams/lessons/01-data-structures/hashes/step-14.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "rating"
2) "director"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hashes/14.mp4" aria-label="Valkey Admin sending HRANDFIELD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HRANDFIELD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hashes/14.mp4)

[Watch HRANDFIELD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes&step=14)

</details>

5. Check how it is stored and how much memory it uses:

`OBJECT ENCODING` shows how Valkey stores the key right now. A hash is a `listpack` while it has at most 512 fields and every field name and value is at most 64 bytes (`hash-max-listpack-entries` and `hash-max-listpack-value`); past either limit it becomes a `hashtable`.

```bash
OBJECT ENCODING ds:movie:603
```

![What OBJECT does: A small hash is one compact listpack block](/static/diagrams/lessons/01-data-structures/hashes/step-15.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"listpack"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hashes/15.mp4" aria-label="Valkey Admin sending OBJECT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch OBJECT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hashes/15.mp4)

[Watch OBJECT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes&step=15)

</details>

`MEMORY USAGE` returns the bytes used by the key and its value, including overhead. Five short fields fit in 128 bytes because the `listpack` has no per-field pointers or hash buckets; your number can differ slightly by version.

```bash
MEMORY USAGE ds:movie:603
```

![What MEMORY does: MEMORY USAGE: five short fields take 128 bytes in the listpack](/static/diagrams/lessons/01-data-structures/hashes/step-16.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 128
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hashes/16.mp4" aria-label="Valkey Admin sending MEMORY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch MEMORY in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hashes/16.mp4)

[Watch MEMORY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hashes&step=16)

</details>

In Valkey Admin's **Key Browser**, expand **ds** > **movie** and select **603** to see the fields as a table.

<img src="/static/img/en/01-data-structures/admin/key-browser-hash.png" alt="Valkey Admin Key Browser showing hash ds:movie:603 with fields title, year, rating and views" width="800" loading="lazy" decoding="async" />

## Check

The hash has five fields; `runtime` is gone:

```bash
HKEYS ds:movie:603
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "title"
2) "year"
3) "rating"
4) "views"
5) "director"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hashes/17.mp4" aria-label="Valkey Admin sending HKEYS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HKEYS in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hashes/17.mp4)

</details>

## Why it works

A small hash is stored as a `listpack`: one compact block of field-value pairs, which is why five small fields cost 128 bytes. Past 512 fields or 64-byte values (the `hash-max-listpack-entries` and `hash-max-listpack-value` settings) it converts to a hash table, which uses more memory but keeps each field lookup constant-time. The conversion is one-way: deleting fields later does not turn the hash back into a `listpack`. Every field command is atomic, so two servers can update different fields of the same movie at the same time.

## Next

[8. Hash field expiration](../8-hash-field-expiration/)
