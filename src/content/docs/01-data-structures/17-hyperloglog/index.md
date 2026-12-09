---
title: "17. HyperLogLog: count unique viewers"
sidebar:
  order: 370
---

## Outcome

You can count distinct viewers in about 12 KB per counter, merge counters, and compare the error and the memory with a set.

**Time:** 7 minutes

## Real-life use case

"Unique viewers per title per day" across thousands of titles would need millions of set members. A HyperLogLog gives the count within about 1% for 12 KB, whatever the number of viewers. The Real-time analytics module uses it on the streaming data.

<!-- flix:start -->
**In Valkey Flix.** The movie page shows about how many different people watched a title, from a HyperLogLog of at most 12 KB. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-17" title="Valkey Flix after lesson 17: the app reads 7 kinds of data structure from Valkey; this lesson adds ds:uniq:movie:603:2026-11-27 to the bitmaps · hll · geo" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-17">Open the animated diagram on its own page</a></figcaption></figure>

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
    viewer -->|"pages"| app
    app -->|"GLIDE"| valkey
    valkey --> strings
    valkey --> hashes
    valkey --> pathhash
    valkey --> lists
    valkey --> sets
    valkey --> zsets
    valkey --> counting
```

</details>

<!-- flix:end -->

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hyperloglog" title="A HyperLogLog and a set after 100,000 viewers: 14 KB and an estimate, against 2.9 MB and the exact count" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hyperloglog">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["PFADD ds:uniq:movie:603:2026-11-27 user:1 user:2 user:3 user:2<br/>→ (integer) 1"]
    s2["PFCOUNT ds:uniq:movie:603:2026-11-27<br/>→ (integer) 3"]
    s3["EVAL 'for i = 1, 100000 do server.call('PFADD', KEYS[1], 'user:' .. i) end return server.call('PFCOUNT', KEYS[1])' 1 ds:uniq:movie:27205:2026-11-27<br/>→ (integer) 99471"]
    s4["EVAL 'for i = 1, 100000 do server.call('SADD', KEYS[1], 'user:' .. i) end return server.call('SCARD', KEYS[1])' 1 ds:viewers:movie:27205:2026-11-27<br/>→ (integer) 100000"]
    s5["MEMORY USAGE ds:uniq:movie:27205:2026-11-27<br/>→ (integer) 14392"]
    s6["MEMORY USAGE ds:viewers:movie:27205:2026-11-27<br/>→ (integer) 2936328"]
    s7["EVAL 'for i = 50001, 150000 do server.call('PFADD', KEYS[1], 'user:' .. i) end return server.call('PFCOUNT', KEYS[1])' 1 ds:uniq:movie:27205:2026-11-28<br/>→ (integer) 100329"]
    s8["PFMERGE ds:uniq:movie:27205:week ds:uniq:movie:27205:2026-11-27 ds:uniq:movie:27205:2026-11-28<br/>→ OK"]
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

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hyperloglog.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/hyperloglog.mp4). Recorded with rrweb on the workshop instance.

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

2. Add viewers. Adding the same one twice does not change the count:

`PFADD` hashes each member and updates one of 16,384 registers; it never stores the member. The second `user:2` hashes to the same register and changes nothing, so three viewers count. Reply `1` means the estimate changed (`0` means it did not). A counter this small is kept in the sparse form, 27 bytes here.

```bash
PFADD ds:uniq:movie:603:2026-11-27 user:1 user:2 user:3 user:2
```

![What PFADD does: PFADD hashes each member into a register; 1 means the estimate changed](/static/diagrams/lessons/01-data-structures/hyperloglog/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hyperloglog/01.mp4" aria-label="Valkey Admin sending PFADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PFADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hyperloglog/01.mp4)

[Watch PFADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hyperloglog&step=1)

</details>

`PFCOUNT` computes the estimate from the registers. With three viewers the answer is exact; the 0.81% standard error shows only at larger counts. A missing key counts as 0, and several keys give the count of their union without storing anything.

```bash
PFCOUNT ds:uniq:movie:603:2026-11-27
```

![What PFCOUNT does: PFCOUNT reads the estimate from the registers: 3 viewers, user:2 counted once](/static/diagrams/lessons/01-data-structures/hyperloglog/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hyperloglog/02.mp4" aria-label="Valkey Admin sending PFCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PFCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hyperloglog/02.mp4)

[Watch PFCOUNT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hyperloglog&step=2)

</details>

3. Add 100,000 viewers to a HyperLogLog and to a set. A short Lua script loops on the server, so each command takes well under a second:

The Lua script runs on the server and adds 100,000 distinct viewers, so there are no round trips. Past 3,000 bytes (`hll-sparse-max-bytes`) the sparse form is converted to the dense one, a fixed 12,304 bytes. The reply is an estimate, a little below 100,000, and not an exact count.

```bash
EVAL "for i = 1, 100000 do server.call('PFADD', KEYS[1], 'user:' .. i) end return server.call('PFCOUNT', KEYS[1])" 1 ds:uniq:movie:27205:2026-11-27
```

![What the PFADD loop does: 100,000 viewers estimated as 99,471 (0.5% low); the string is now dense and fixed in size](/static/diagrams/lessons/01-data-structures/hyperloglog/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 99471
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hyperloglog/03.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hyperloglog/03.mp4)

[Watch the PFADD loop in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hyperloglog&step=3)

</details>

The same 100,000 viewers go into a set for comparison. A set stores each member in full, so `SCARD` is exact. With this many members it uses the `hashtable` encoding.

```bash
EVAL "for i = 1, 100000 do server.call('SADD', KEYS[1], 'user:' .. i) end return server.call('SCARD', KEYS[1])" 1 ds:viewers:movie:27205:2026-11-27
```

![What the SADD loop does: The set keeps every member, so its count is exact: 100,000](/static/diagrams/lessons/01-data-structures/hyperloglog/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 100000
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hyperloglog/04.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hyperloglog/04.mp4)

[Watch the SADD loop in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hyperloglog&step=4)

</details>

`MEMORY USAGE` reports the bytes the key takes, including allocator and key overhead on top of the 12,304-byte value. The exact figure varies a little with the key name and version. It does not grow with more viewers.

```bash
MEMORY USAGE ds:uniq:movie:27205:2026-11-27
```

![What MEMORY does: The HyperLogLog costs 14 KB of memory, whatever the number of viewers](/static/diagrams/lessons/01-data-structures/hyperloglog/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 14392
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hyperloglog/05.mp4" aria-label="Valkey Admin sending MEMORY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch MEMORY in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hyperloglog/05.mp4)

[Watch MEMORY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hyperloglog&step=5)

</details>

The set takes about 2.9 MB for the same viewers, roughly 200 times the HyperLogLog. A set also grows with every new viewer; the HyperLogLog does not.

```bash
MEMORY USAGE ds:viewers:movie:27205:2026-11-27
```

![What MEMORY does: The set costs 2.9 MB: about 200 times more](/static/diagrams/lessons/01-data-structures/hyperloglog/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2936328
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hyperloglog/06.mp4" aria-label="Valkey Admin sending MEMORY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch MEMORY in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hyperloglog/06.mp4)

[Watch MEMORY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hyperloglog&step=6)

</details>

4. A second day has users 50,001 to 150,000. 50,000 of them watched on both days, so the true weekly count is 150,000:

Day two is a separate HyperLogLog with 100,000 distinct viewers, 50,000 of whom also watched on day one. Each counter knows nothing about the other, and its estimate is slightly high this time, which is the error at work in both directions.

```bash
EVAL "for i = 50001, 150000 do server.call('PFADD', KEYS[1], 'user:' .. i) end return server.call('PFCOUNT', KEYS[1])" 1 ds:uniq:movie:27205:2026-11-28
```

![What the second PFADD loop does: Day two: 100,000 viewers, estimate 100,329 (0.3% high)](/static/diagrams/lessons/01-data-structures/hyperloglog/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 100329
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hyperloglog/07.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hyperloglog/07.mp4)

[Watch the second PFADD loop in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hyperloglog&step=7)

</details>

`PFMERGE` writes a new HyperLogLog whose registers are the larger of each pair, so it counts the union of the two days and the 50,000 repeat viewers count once. Adding the two daily `PFCOUNT` values would give about 200,000 and be wrong. The reply is just `OK`; count the result in the Check below.

```bash
PFMERGE ds:uniq:movie:27205:week ds:uniq:movie:27205:2026-11-27 ds:uniq:movie:27205:2026-11-28
```

![What PFMERGE does: PFMERGE keeps the larger register of each pair: viewers on both days count once](/static/diagrams/lessons/01-data-structures/hyperloglog/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hyperloglog/08.mp4" aria-label="Valkey Admin sending PFMERGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PFMERGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hyperloglog/08.mp4)

[Watch PFMERGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/hyperloglog&step=8)

</details>

## Check

The week's estimate is 149,696 for 150,000 (0.2% low):

```bash
PFCOUNT ds:uniq:movie:27205:week
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 149696
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/hyperloglog/09.mp4" aria-label="Valkey Admin sending PFCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PFCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/hyperloglog/09.mp4)

</details>

## Why it works

A HyperLogLog hashes each member and keeps, in 16,384 registers, the longest run of zero bits seen in the hashes. Long runs are rare, so they reveal how many distinct values went in, with a standard error of 0.81%. It never stores members, so you cannot list or remove them, only count. Small counters use a sparse encoding; above a few thousand members it switches to the dense 12 KB form. It is a string underneath, so `TYPE` says `string`.

## Next

[18. Geospatial: nearby airports](../18-geospatial/)
