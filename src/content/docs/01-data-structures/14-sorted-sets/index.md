---
title: "14. Sorted sets: ranking"
sidebar:
  order: 340
---

## Outcome

You can rank movies by plays, read the top N, find one movie's rank, and read a score range.

**Time:** 8 minutes

## Real-life use case

"Top 10 this week", "trending now" and game leaderboards are sorted sets: every play adds to a score, and the top of the list is always ready to read. The Leaderboards module builds a live game on the same commands.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets" title="The weekly top list as rank, member and score; ZINCRBY moves 605 up one place" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["ZADD ds:top:week 120 603 95 604 80 605 310 27205 260 157336 150 155<br/>→ (integer) 6"]
    s2["ZRANGE ds:top:week 0 2 REV WITHSCORES<br/>→ 1) '27205'"]
    s3["ZINCRBY ds:top:week 50 605<br/>→ '130'"]
    s4["ZREVRANK ds:top:week 605<br/>→ (integer) 3"]
    s5["ZRANGE ds:top:week 100 200 BYSCORE WITHSCORES<br/>→ 1) '603'"]
    s6["ZCOUNT ds:top:week 100 +inf<br/>→ (integer) 5"]
    s7["ZADD ds:top:week GT 100 603<br/>→ (integer) 0"]
    s8["ZADD ds:top:week GT 140 603<br/>→ (integer) 0"]
    s9["ZREM ds:top:week 604<br/>→ (integer) 1"]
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

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets.mp4). Recorded with rrweb on the workshop instance.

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

2. Load this week's play counts and read the top three:

```bash
ZADD ds:top:week 120 603 95 604 80 605 310 27205 260 157336 150 155
```

![What ZADD does: Six members, kept in score order](/static/diagrams/lessons/01-data-structures/sorted-sets/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 6
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets/01.mp4" aria-label="Valkey Admin sending ZADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets/01.mp4)

[Watch ZADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets&step=1)

</details>

```bash
ZRANGE ds:top:week 0 2 REV WITHSCORES
```

![What ZRANGE does: REV reads from the highest score: ranks 0 to 2](/static/diagrams/lessons/01-data-structures/sorted-sets/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "27205"
2) "310"
3) "157336"
4) "260"
5) "155"
6) "150"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets/02.mp4" aria-label="Valkey Admin sending ZRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets/02.mp4)

[Watch ZRANGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets&step=2)

</details>

3. Movie 605 gets 50 more plays. Read its score and its rank (0 is the top):

```bash
ZINCRBY ds:top:week 50 605
```

![What ZINCRBY does: ZINCRBY adds to the score and moves 605 past 603 and 604](/static/diagrams/lessons/01-data-structures/sorted-sets/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"130"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets/03.mp4" aria-label="Valkey Admin sending ZINCRBY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZINCRBY in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets/03.mp4)

[Watch ZINCRBY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets&step=3)

</details>

```bash
ZREVRANK ds:top:week 605
```

![What ZREVRANK does: Rank 3 from the top: fourth place](/static/diagrams/lessons/01-data-structures/sorted-sets/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets/04.mp4" aria-label="Valkey Admin sending ZREVRANK and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZREVRANK in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets/04.mp4)

[Watch ZREVRANK in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets&step=4)

</details>

4. Read by score instead of by rank:

```bash
ZRANGE ds:top:week 100 200 BYSCORE WITHSCORES
```

![What ZRANGE does: BYSCORE: members with scores from 100 to 200, lowest first](/static/diagrams/lessons/01-data-structures/sorted-sets/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "603"
2) "120"
3) "605"
4) "130"
5) "155"
6) "150"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets/05.mp4" aria-label="Valkey Admin sending ZRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets/05.mp4)

[Watch ZRANGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets&step=5)

</details>

```bash
ZCOUNT ds:top:week 100 +inf
```

![What ZCOUNT does: ZCOUNT counts a score range without reading it](/static/diagrams/lessons/01-data-structures/sorted-sets/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 5
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets/06.mp4" aria-label="Valkey Admin sending ZCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets/06.mp4)

[Watch ZCOUNT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets&step=6)

</details>

5. Only raise a score, never lower it (`GT`):

```bash
ZADD ds:top:week GT 100 603
```

![What ZADD does: 100 is lower than 120, so GT keeps 120](/static/diagrams/lessons/01-data-structures/sorted-sets/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets/07.mp4" aria-label="Valkey Admin sending ZADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets/07.mp4)

[Watch ZADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets&step=7)

</details>

```bash
ZADD ds:top:week GT 140 603
```

![What ZADD does: 140 is higher: 603 moves up (0 because no member was added)](/static/diagrams/lessons/01-data-structures/sorted-sets/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets/08.mp4" aria-label="Valkey Admin sending ZADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets/08.mp4)

[Watch ZADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets&step=8)

</details>

```bash
ZREM ds:top:week 604
```

![What ZREM does: ZREM removes a member](/static/diagrams/lessons/01-data-structures/sorted-sets/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets/09.mp4" aria-label="Valkey Admin sending ZREM and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZREM in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets/09.mp4)

[Watch ZREM in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets&step=9)

</details>

## Check

Five movies are left on the board:

```bash
ZCARD ds:top:week
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 5
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets/10.mp4" aria-label="Valkey Admin sending ZCARD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZCARD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets/10.mp4)

</details>

## Why it works

A sorted set keeps a hash table (member to score) and a skip list ordered by score, so reading a score is constant-time, and finding a rank or a range costs `O(log N)` plus the members returned. Members with the same score sort by name. A small sorted set is a `listpack`; past 128 members it converts. Scores are 64-bit floats, so they are exact for integers up to 2^53.

## Next

[15. Sorted sets: combine, pop and autocomplete](../15-sorted-sets-combine/)
