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

```bash
SETBIT ds:active:2026-11-26 42 1
```

![What SETBIT does: Bit 42 goes from 0 to 1; SETBIT returns the old bit](/static/diagrams/lessons/01-data-structures/bitmaps/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/01.mp4" aria-label="Valkey Admin sending SETBIT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SETBIT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/01.mp4)

[Watch SETBIT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=1)

</details>

```bash
SETBIT ds:active:2026-11-26 7 1
```

![What SETBIT does: User 7 is active too](/static/diagrams/lessons/01-data-structures/bitmaps/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/02.mp4" aria-label="Valkey Admin sending SETBIT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SETBIT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/02.mp4)

[Watch SETBIT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=2)

</details>

```bash
SETBIT ds:active:2026-11-26 1000000 1
```

![What SETBIT does: Offset 1,000,000 grows the string to 125,001 bytes](/static/diagrams/lessons/01-data-structures/bitmaps/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/03.mp4" aria-label="Valkey Admin sending SETBIT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SETBIT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/03.mp4)

[Watch SETBIT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=3)

</details>

```bash
SETBIT ds:active:2026-11-27 42 1
```

![What SETBIT does: The next day, user 42 again](/static/diagrams/lessons/01-data-structures/bitmaps/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/04.mp4" aria-label="Valkey Admin sending SETBIT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SETBIT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/04.mp4)

[Watch SETBIT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=4)

</details>

```bash
SETBIT ds:active:2026-11-27 99 1
```

![What SETBIT does: and user 99](/static/diagrams/lessons/01-data-structures/bitmaps/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/05.mp4" aria-label="Valkey Admin sending SETBIT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SETBIT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/05.mp4)

[Watch SETBIT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=5)

</details>

3. Read bits and count them:

```bash
GETBIT ds:active:2026-11-27 42
```

![What GETBIT does: User 42 was active on the 27th](/static/diagrams/lessons/01-data-structures/bitmaps/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/06.mp4" aria-label="Valkey Admin sending GETBIT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GETBIT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/06.mp4)

[Watch GETBIT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=6)

</details>

```bash
BITCOUNT ds:active:2026-11-26
```

![What BITCOUNT does: BITCOUNT counts the 1 bits: three users](/static/diagrams/lessons/01-data-structures/bitmaps/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/07.mp4" aria-label="Valkey Admin sending BITCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/07.mp4)

[Watch BITCOUNT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=7)

</details>

4. Users active on both days, and on either day:

```bash
BITOP AND ds:active:both ds:active:2026-11-26 ds:active:2026-11-27
```

![What BITOP does: AND keeps a bit only if it is 1 in both days; the reply is the result's length in bytes](/static/diagrams/lessons/01-data-structures/bitmaps/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 125001
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/08.mp4" aria-label="Valkey Admin sending BITOP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITOP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/08.mp4)

[Watch BITOP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=8)

</details>

```bash
BITCOUNT ds:active:both
```

![What BITCOUNT does: Only user 42 was active on both days](/static/diagrams/lessons/01-data-structures/bitmaps/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/09.mp4" aria-label="Valkey Admin sending BITCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/09.mp4)

[Watch BITCOUNT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=9)

</details>

```bash
BITOP OR ds:active:any ds:active:2026-11-26 ds:active:2026-11-27
```

![What BITOP does: OR keeps a bit if it is 1 on either day](/static/diagrams/lessons/01-data-structures/bitmaps/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 125001
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/10.mp4" aria-label="Valkey Admin sending BITOP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITOP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/10.mp4)

[Watch BITOP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=10)

</details>

```bash
BITCOUNT ds:active:any
```

![What BITCOUNT does: Four users were active at least once](/static/diagrams/lessons/01-data-structures/bitmaps/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/11.mp4" aria-label="Valkey Admin sending BITCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/11.mp4)

[Watch BITCOUNT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=11)

</details>

5. Count and search within a range of bits, and find the users whose activity changed:

```bash
BITCOUNT ds:active:2026-11-26 40 50 BIT
```

![What BITCOUNT does: BIT: count only bits 40 to 50 (without BIT the range is in bytes)](/static/diagrams/lessons/01-data-structures/bitmaps/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/12.mp4" aria-label="Valkey Admin sending BITCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/12.mp4)

[Watch BITCOUNT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=12)

</details>

```bash
BITOP XOR ds:active:changed ds:active:2026-11-26 ds:active:2026-11-27
```

![What BITOP does: XOR keeps a bit if it differs between the days](/static/diagrams/lessons/01-data-structures/bitmaps/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 125001
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/13.mp4" aria-label="Valkey Admin sending BITOP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITOP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/13.mp4)

[Watch BITOP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=13)

</details>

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

```bash
BITPOS ds:active:2026-11-27 1 50 -1 BIT
```

![What BITPOS does: BITPOS finds the first 1 bit from offset 50: user 99](/static/diagrams/lessons/01-data-structures/bitmaps/step-15.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 99
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/15.mp4" aria-label="Valkey Admin sending BITPOS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITPOS in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/15.mp4)

[Watch BITPOS in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=15)

</details>

6. Pack small numbers into one string with `BITFIELD`: a 4-bit star rating (0-15) per movie, at position `#603` (603 × 4 bits):

```bash
BITFIELD ds:user:42:stars SET u4 #603 5 SET u4 #604 3
```

![What BITFIELD does: Two 4-bit fields; each SET returns the old value](/static/diagrams/lessons/01-data-structures/bitmaps/step-16.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 0
2) (integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/bitmaps/16.mp4" aria-label="Valkey Admin sending BITFIELD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch BITFIELD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/bitmaps/16.mp4)

[Watch BITFIELD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/bitmaps&step=16)

</details>

```bash
BITFIELD ds:user:42:stars GET u4 #603 GET u4 #604 INCRBY u4 #604 1
```

![What BITFIELD does: Read both ratings and add 1 to the second, in one command](/static/diagrams/lessons/01-data-structures/bitmaps/step-17.svg)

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
