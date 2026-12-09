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

<!-- flix:start -->
**In Valkey Flix.** **This week's top 10** on the home page is this sorted set, highest score first. The **Popular** row ranks the whole catalog the same way. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-14" title="Valkey Flix after lesson 14: the app reads 6 kinds of data structure from Valkey; this lesson adds ds:top:week to the sorted sets" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-14">Open the animated diagram on its own page</a></figcaption></figure>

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
    viewer -->|"pages"| app
    app -->|"GLIDE"| valkey
    valkey --> strings
    valkey --> hashes
    valkey --> pathhash
    valkey --> lists
    valkey --> sets
    valkey --> zsets
```

</details>

<!-- flix:end -->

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

**How the sorted set is stored**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-sequence" title="Equal scores sort by name; a sorted set is a listpack up to 128 members of 64 bytes and a btree beyond" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant app as Application
    participant valkey as Valkey
    Note over app,valkey: Order for equal scores
    app->>valkey: ZADD ds:demo:ties 5 b 5 a 5 c
    valkey-->>app: (integer) 3
    Note over valkey: listpack
    app->>valkey: ZRANGE ds:demo:ties 0 -1 WITHSCORES
    valkey-->>app: a, 5, b, 5, c, 5
    Note over valkey: order: a, b, c
    Note over app,valkey: Growing
    app->>valkey: ZADD ds:demo:board (128 members)
    valkey-->>app: (integer) 128
    Note over valkey: listpack
    app->>valkey: ZADD ds:demo:board (member 129)
    valkey-->>app: (integer) 1
    Note over valkey: btree
    app->>valkey: ZADD ds:demo:long (65-byte member)
    valkey-->>app: (integer) 1
    Note over valkey: btree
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

`ZADD` takes score and member pairs, score first, and replies with how many members were new. Each member is stored once with its score and kept in score order, so the application never sorts. A small sorted set is a `listpack`; past 128 members, or with a member over 64 bytes, it becomes a `btree` (see the second diagram).

```bash
ZADD ds:top:week 120 603 95 604 80 605 310 27205 260 157336 150 155
```

![What ZADD does: ZADD keeps members ordered by score; the table lists them from the highest, as REV reads](/static/diagrams/lessons/01-data-structures/sorted-sets/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 6
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets/01.mp4" aria-label="Valkey Admin sending ZADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets/01.mp4)

[Watch ZADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets&step=1)

</details>

`ZRANGE` reads by rank, and `REV` counts from the highest score, so ranks 0 to 2 are the three most played movies. `WITHSCORES` makes the reply alternate member and score. The cost is O(log N) to find the start plus the members returned.

```bash
ZRANGE ds:top:week 0 2 REV WITHSCORES
```

![What ZRANGE does: ZRANGE REV 0 2 reads ranks 0 to 2, counted from the highest score](/static/diagrams/lessons/01-data-structures/sorted-sets/step-02.svg)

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

`ZINCRBY` adds to a score in one step, creates the member at the increment if it is missing, and replies with the new score as text. 605 goes from 80 to 130 and moves past 604 and 603 without any sorting in the application. Decimal and negative increments work too.

```bash
ZINCRBY ds:top:week 50 605
```

![What ZINCRBY does: ZINCRBY adds 50: 605 goes from 80 to 130 and moves up past 604 and 603](/static/diagrams/lessons/01-data-structures/sorted-sets/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"130"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets/03.mp4" aria-label="Valkey Admin sending ZINCRBY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZINCRBY in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets/03.mp4)

[Watch ZINCRBY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets&step=3)

</details>

`ZREVRANK` returns the position counted from the highest score, where 0 is the top. Three movies score higher than 605, so the reply is 3. `ZRANK` counts from the lowest score instead, and both reply nil for a member that is not in the set.

```bash
ZREVRANK ds:top:week 605
```

![What ZREVRANK does: ZREVRANK counts from the top: three movies score higher than 605, so its rank is 3](/static/diagrams/lessons/01-data-structures/sorted-sets/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets/04.mp4" aria-label="Valkey Admin sending ZREVRANK and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZREVRANK in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets/04.mp4)

[Watch ZREVRANK in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets&step=4)

</details>

4. Read by score instead of by rank:

`BYSCORE` makes the two numbers score bounds, both included, instead of ranks, and the reply runs from the lowest score to the highest. Here that is every movie with 100 to 200 plays. Write `(100` to exclude a bound.

```bash
ZRANGE ds:top:week 100 200 BYSCORE WITHSCORES
```

![What ZRANGE does: BYSCORE returns the members scoring 100 to 200, lowest first, whatever their rank](/static/diagrams/lessons/01-data-structures/sorted-sets/step-05.svg)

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

`ZCOUNT` counts the members in a score range and returns only the number, so no members cross the network. `+inf` means no upper bound. Five movies have 100 plays or more.

```bash
ZCOUNT ds:top:week 100 +inf
```

![What ZCOUNT does: ZCOUNT counts the members scoring 100 or more, five of them, without returning them](/static/diagrams/lessons/01-data-structures/sorted-sets/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 5
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets/06.mp4" aria-label="Valkey Admin sending ZCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets/06.mp4)

[Watch ZCOUNT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets&step=6)

</details>

5. Only raise a score, never lower it (`GT`):

`GT` makes `ZADD` update an existing member only when the new score is higher. 100 is below 120, so nothing changes and the reply is 0. It keeps a best score safe when updates arrive out of order.

```bash
ZADD ds:top:week GT 100 603
```

![What ZADD does: GT only accepts a higher score: 100 is below 120, so 603 keeps 120](/static/diagrams/lessons/01-data-structures/sorted-sets/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets/07.mp4" aria-label="Valkey Admin sending ZADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets/07.mp4)

[Watch ZADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets&step=7)

</details>

140 is higher than 120, so 603 is updated and moves up one place, past 605. The reply is still 0 because `ZADD` counts only new members by default; add `CH` to count changed scores as well.

```bash
ZADD ds:top:week GT 140 603
```

![What ZADD does: 140 is above 120, so GT updates 603; the reply is 0 because no member was added](/static/diagrams/lessons/01-data-structures/sorted-sets/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets/08.mp4" aria-label="Valkey Admin sending ZADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets/08.mp4)

[Watch ZADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets&step=8)

</details>

`ZREM` deletes members by name, needs no score, and replies with how many it removed. Removing the last member of a sorted set deletes the key.

```bash
ZREM ds:top:week 604
```

![What ZREM does: ZREM deletes 604 by member name; its score is not needed](/static/diagrams/lessons/01-data-structures/sorted-sets/step-09.svg)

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

A sorted set keeps every member with its score in score order, so reading a score is a lookup and finding a rank or a range costs `O(log N)` plus the members returned. Members with the same score sort by name, byte by byte. A small sorted set is a `listpack`; in Valkey 9.2 it converts to a `btree` past 128 members or when a member is longer than 64 bytes. Scores are 64-bit floats, so they are exact for integers up to 2^53.

## Next

[15. Sorted sets: combine, pop and autocomplete](../15-sorted-sets-combine/)
