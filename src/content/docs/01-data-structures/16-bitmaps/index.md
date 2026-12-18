---
title: "16. Bitmaps: daily active users"
sidebar:
  order: 360
---

## Outcome

You can record daily active users with one bit each, count and search bit ranges, and combine days with `BITOP`.

**Time:** 9 minutes

## Real-life use case

Product teams track daily and weekly active users, and retention ("active yesterday and today"). With numeric user ids, a bitmap per day stores one bit per user: 10 million users fit in 1.25 MB per day, and combining days is one command.

<!-- flix:start -->
**In Valkey Flix.** One bit per user and day records who opened the app; the sidebar shows the day's count. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-16" title="Valkey Flix after lesson 16: the app reads 7 kinds of data structure from Valkey; this lesson adds ds:active:2026-11-27 to the bitmaps · hll · geo" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-16">Open the animated diagram on its own page</a></figcaption></figure>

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

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps" title="Two daily bitmaps with the user ids as bit offsets" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["SETBIT ds:active:2026-11-26 42 1<br/>→ (integer) 0"]
    s2["SETBIT ds:active:2026-11-26 7 1<br/>→ (integer) 0"]
    s3["SETBIT ds:active:2026-11-26 1000000 1<br/>→ (integer) 0"]
    s4["SETBIT ds:active:2026-11-27 42 1<br/>→ (integer) 0"]
    s5["SETBIT ds:active:2026-11-27 99 1<br/>→ (integer) 0"]
    s6["GETBIT ds:active:2026-11-27 42<br/>→ (integer) 1"]
    s7["BITCOUNT ds:active:2026-11-26<br/>→ (integer) 3"]
    s8["BITOP AND ds:active:both ds:active:2026-11-26 ds:active:2026-11-27<br/>→ (integer) 125001"]
    s9["BITCOUNT ds:active:both<br/>→ (integer) 1"]
    s10["BITOP OR ds:active:any ds:active:2026-11-26 ds:active:2026-11-27<br/>→ (integer) 125001"]
    s11["BITCOUNT ds:active:any<br/>→ (integer) 4"]
    s12["BITCOUNT ds:active:2026-11-26 40 50 BIT<br/>→ (integer) 1"]
    s13["BITOP XOR ds:active:changed ds:active:2026-11-26 ds:active:2026-11-27<br/>→ (integer) 125001"]
    s14["BITCOUNT ds:active:changed<br/>→ (integer) 3"]
    s15["BITPOS ds:active:2026-11-27 1 50 -1 BIT<br/>→ (integer) 99"]
    s16["BITFIELD ds:user:42:stars SET u4 #603 5 SET u4 #604 3<br/>→ 1) (integer) 0"]
    s17["BITFIELD ds:user:42:stars GET u4 #603 GET u4 #604 INCRBY u4 #604 1<br/>→ 1) (integer) 5"]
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
    s16 --> s17
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps.mp4). Recorded with rrweb on the workshop instance.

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

2. Mark users active. The offset is the user id:

Valkey has no bitmap type: a bitmap is a string, and `SETBIT` sets one bit in it. Offset 42 is user 42, and because the key is missing, Valkey creates a string just long enough to hold that bit (6 bytes) with every other bit 0. The reply is the bit's previous value, so `0` means user 42 had not been marked.

```bash
SETBIT ds:active:2026-11-26 42 1
```

![What SETBIT does: SETBIT creates the string and sets bit 42; the reply is the old bit, 0](/static/diagrams/lessons/01-data-structures/bitmaps/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/01.mp4" aria-label="Valkey Admin sending SETBIT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SETBIT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/01.mp4)

[Watch SETBIT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=1)

</details>

Offset 7 is in the first byte, which the string already has, so it does not grow. The reply is the old bit again: a `1` here would mean the user was already counted today, so `SETBIT` marks and checks in one step.

```bash
SETBIT ds:active:2026-11-26 7 1
```

![What SETBIT does: Bit 7 is in the first byte, so the string does not grow; the old bit was 0](/static/diagrams/lessons/01-data-structures/bitmaps/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/02.mp4" aria-label="Valkey Admin sending SETBIT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SETBIT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/02.mp4)

[Watch SETBIT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=2)

</details>

Offset 1,000,000 is in byte 125,000, so Valkey extends the string to 125,001 bytes and fills the gap with zeros. The size follows the highest offset, not the number of users marked (see "Why it works").

```bash
SETBIT ds:active:2026-11-26 1000000 1
```

![What SETBIT does: Offset 1,000,000 is in byte 125,000: the string grows to 125,001 bytes, zero-filled](/static/diagrams/lessons/01-data-structures/bitmaps/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/03.mp4" aria-label="Valkey Admin sending SETBIT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SETBIT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/03.mp4)

[Watch SETBIT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=3)

</details>

Each day is its own key. User 42 is bit 42 here too, which is what lines the days up for `BITOP` later. This string is 6 bytes, because its highest offset is still 42.

```bash
SETBIT ds:active:2026-11-27 42 1
```

![What SETBIT does: A new key for the 27th: user 42 is bit 42 here too, so the days line up](/static/diagrams/lessons/01-data-structures/bitmaps/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/04.mp4" aria-label="Valkey Admin sending SETBIT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SETBIT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/04.mp4)

[Watch SETBIT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=4)

</details>

Offset 99 is in byte 12, so the 27th's string grows from 6 to 13 bytes. The reply `0` is the old bit: user 99 had not been marked on this day.

```bash
SETBIT ds:active:2026-11-27 99 1
```

![What SETBIT does: Bit 99 extends the 27th's string to 13 bytes](/static/diagrams/lessons/01-data-structures/bitmaps/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/05.mp4" aria-label="Valkey Admin sending SETBIT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SETBIT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/05.mp4)

[Watch SETBIT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=5)

</details>

3. Read bits and count them:

`GETBIT` reads one bit in constant time, so a per-user "was active?" check costs the same at any size. A `1` means active. An offset past the end of the string, or a missing key, reads as `0` and is not an error.

```bash
GETBIT ds:active:2026-11-27 42
```

![What GETBIT does: GETBIT reads one bit: user 42 was active on the 27th](/static/diagrams/lessons/01-data-structures/bitmaps/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/06.mp4" aria-label="Valkey Admin sending GETBIT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GETBIT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/06.mp4)

[Watch GETBIT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=6)

</details>

`BITCOUNT` counts the bits set to 1 in the whole string, here users 7, 42 and 1,000,000. It scans the string, so it takes time proportional to the 125,001 bytes, not to the three users.

```bash
BITCOUNT ds:active:2026-11-26
```

![What BITCOUNT does: BITCOUNT counts the 1 bits in the whole string: users 7, 42 and 1,000,000](/static/diagrams/lessons/01-data-structures/bitmaps/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/07.mp4" aria-label="Valkey Admin sending BITCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/07.mp4)

[Watch BITCOUNT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=7)

</details>

4. Users active on both days, and on either day:

`BITOP AND` combines the two days bit by bit and stores the result in a new key. A bit stays 1 only if it is 1 on both days. The shorter string counts as zero-padded, so the result is as long as the longest input. The reply is that length in bytes, not a number of users.

```bash
BITOP AND ds:active:both ds:active:2026-11-26 ds:active:2026-11-27
```

![What BITOP does: AND keeps bits set on both days; the reply is the result's length in bytes](/static/diagrams/lessons/01-data-structures/bitmaps/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 125001
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/08.mp4" aria-label="Valkey Admin sending BITOP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITOP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/08.mp4)

[Watch BITOP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=8)

</details>

Counting the result gives the users who came back. Only user 42 was active on both days, so the reply is 1.

```bash
BITCOUNT ds:active:both
```

![What BITCOUNT does: Only user 42 is set in the AND result: active on both days](/static/diagrams/lessons/01-data-structures/bitmaps/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/09.mp4" aria-label="Valkey Admin sending BITCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/09.mp4)

[Watch BITCOUNT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=9)

</details>

`OR` keeps a bit that is 1 on either day, which is the union of the two days. The result is 125,001 bytes again, the length of the 26th.

```bash
BITOP OR ds:active:any ds:active:2026-11-26 ds:active:2026-11-27
```

![What BITOP does: OR keeps bits set on either day](/static/diagrams/lessons/01-data-structures/bitmaps/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 125001
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/10.mp4" aria-label="Valkey Admin sending BITOP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITOP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/10.mp4)

[Watch BITOP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=10)

</details>

Four distinct users were active on at least one of the two days. User 42 appears on both days and still counts once.

```bash
BITCOUNT ds:active:any
```

![What BITCOUNT does: Four distinct users were active on at least one day](/static/diagrams/lessons/01-data-structures/bitmaps/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/11.mp4" aria-label="Valkey Admin sending BITCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/11.mp4)

[Watch BITCOUNT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=11)

</details>

5. Count and search within a range of bits, and find the users whose activity changed:

The range of `BITCOUNT` is in bytes unless you add `BIT`. With `BIT` it counts only offsets 40 to 50, which hold user 42. Without it the same numbers would mean bytes 40 to 50, a different range that has no bits set here.

```bash
BITCOUNT ds:active:2026-11-26 40 50 BIT
```

![What BITCOUNT does: BIT makes the range bits 40 to 50, not bytes: it holds user 42 only](/static/diagrams/lessons/01-data-structures/bitmaps/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/12.mp4" aria-label="Valkey Admin sending BITCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/12.mp4)

[Watch BITCOUNT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=12)

</details>

`XOR` keeps a bit that is 1 on exactly one of the two days. User 42, active on both, is cleared to 0, so the result lists the users whose activity differs between the days. The reply is again the result's length in bytes.

```bash
BITOP XOR ds:active:changed ds:active:2026-11-26 ds:active:2026-11-27
```

![What BITOP does: XOR keeps bits set on exactly one day, so user 42 is cleared](/static/diagrams/lessons/01-data-structures/bitmaps/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 125001
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/13.mp4" aria-label="Valkey Admin sending BITOP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITOP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/13.mp4)

[Watch BITOP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=13)

</details>

Users 7, 99 and 1,000,000 were active on only one of the two days. User 42 is not counted, because XOR cleared it.

```bash
BITCOUNT ds:active:changed
```

![What BITCOUNT does: Users 7, 99 and 1,000,000 were active on only one of the days](/static/diagrams/lessons/01-data-structures/bitmaps/step-14.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/14.mp4" aria-label="Valkey Admin sending BITCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/14.mp4)

[Watch BITCOUNT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=14)

</details>

`BITPOS` returns the offset of the first bit with the given value inside the range. Here it looks for a `1` from bit 50 to the end of the string (`-1`), with `BIT` making the range count bits. The reply is the first active user above id 50. If no bit matches, the reply is `-1`.

```bash
BITPOS ds:active:2026-11-27 1 50 -1 BIT
```

![What BITPOS does: BITPOS scans bits from offset 50 for the first 1: user 99](/static/diagrams/lessons/01-data-structures/bitmaps/step-15.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 99
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/15.mp4" aria-label="Valkey Admin sending BITPOS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITPOS in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/15.mp4)

[Watch BITPOS in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=15)

</details>

6. Pack small numbers into one string with `BITFIELD`: a 4-bit star rating (0-15) per movie, at position `#603` (603 × 4 bits):

`BITFIELD` reads the same kind of string as a series of fixed-width integers. `u4` is an unsigned 4-bit integer (0 to 15), and `#603` means field number 603, at bit 603 × 4, so neighbouring fields never overlap. The key is created as 303 bytes, and each `SET` returns the old value, `0` for a field not written before.

```bash
BITFIELD ds:user:42:stars SET u4 #603 5 SET u4 #604 3
```

![What BITFIELD does: Two 4-bit fields at #603 and #604; each SET returns the old value](/static/diagrams/lessons/01-data-structures/bitmaps/step-16.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 0
2) (integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/16.mp4" aria-label="Valkey Admin sending BITFIELD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITFIELD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/16.mp4)

[Watch BITFIELD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=16)

</details>

The three operations run in order as one command: two reads, then an increment that returns the new value. Past 15 a `u4` field wraps around to 0 by default (15 + 1 gives 0); put `OVERFLOW SAT` or `OVERFLOW FAIL` before `INCRBY` to cap it at 15 or return nil instead.

```bash
BITFIELD ds:user:42:stars GET u4 #603 GET u4 #604 INCRBY u4 #604 1
```

![What BITFIELD does: Both GETs read the stored ratings; INCRBY adds 1 to #604 and returns 4](/static/diagrams/lessons/01-data-structures/bitmaps/step-17.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 5
2) (integer) 3
3) (integer) 4
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/17.mp4" aria-label="Valkey Admin sending BITFIELD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITFIELD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/17.mp4)

[Watch BITFIELD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=17)

</details>

## Check

One bit per user up to the highest id:

```bash
STRLEN ds:active:2026-11-26
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 125001
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/18.mp4" aria-label="Valkey Admin sending STRLEN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch STRLEN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/18.mp4)

</details>

## Why it works

A bitmap uses `ceil(highest id / 8)` bytes no matter how many bits are set: perfect for dense ids, wasteful for a few large ids (user 1,000,000 alone costs 125 KB). For sparse or text ids, use a set, or a HyperLogLog when an estimate is enough (next lesson). `BITCOUNT` and `BITOP` run in time proportional to the string length.

## Next

[17. HyperLogLog: count unique viewers](../17-hyperloglog/)
