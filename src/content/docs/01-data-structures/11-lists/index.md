---
title: "11. Lists: recently watched"
sidebar:
  order: 310
---

## Outcome

You can keep a fixed-length, newest-first list per user, insert at either end or in the middle, and move items between lists.

**Time:** 9 minutes

## Real-life use case

Every streaming home page has a "Continue watching" row. A list per user gets the newest movie pushed to the front and trimmed to a few items, so the row is one read and the memory per user stays fixed.

## Diagram

![The recently watched list from head to tail after LPUSH and LTRIM](/static/diagrams/lessons/01-data-structures/lists.svg)

[Open the animated diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists): one step per command in this lesson.

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["LPUSH ds:user:42:recent 603 604 605<br/>→ (integer) 3"]
    s2["LPUSH ds:user:42:recent 27205<br/>→ (integer) 4"]
    s3["LRANGE ds:user:42:recent 0 -1<br/>→ 1) '27205'"]
    s4["LREM ds:user:42:recent 0 603<br/>→ (integer) 1"]
    s5["LPUSH ds:user:42:recent 603<br/>→ (integer) 4"]
    s6["LTRIM ds:user:42:recent 0 2<br/>→ OK"]
    s7["LRANGE ds:user:42:recent 0 -1<br/>→ 1) '603'"]
    s8["RPUSH ds:user:42:queue 157336 155<br/>→ (integer) 2"]
    s9["LPUSH ds:user:42:queue 603<br/>→ (integer) 3"]
    s10["LINSERT ds:user:42:queue BEFORE 155 27205<br/>→ (integer) 4"]
    s11["LSET ds:user:42:queue 0 604<br/>→ OK"]
    s12["LMOVE ds:user:42:queue ds:user:42:recent LEFT LEFT<br/>→ '604'"]
    s13["LPOP ds:user:42:queue 2<br/>→ 1) '157336'"]
    s14["LINDEX ds:user:42:recent 0<br/>→ '604'"]
    s15["LPOS ds:user:42:recent 27205<br/>→ (integer) 2"]
    s16["RPOP ds:user:42:recent<br/>→ '605'"]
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

**In time order**

![Each play is pushed to the head and the list is trimmed to three, so the home page reads a short, newest-first row](/static/diagrams/lessons/01-data-structures/lists-sequence.svg)

[Open the animated sequence diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists-sequence)

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant player as Player
    participant valkey as Valkey
    participant home as Home page
    player->>valkey: LPUSH ds:user:42:recent 603 604 605
    valkey-->>player: (integer) 3
    player->>valkey: LPUSH ds:user:42:recent 27205
    valkey-->>player: (integer) 4
    player->>valkey: LREM ds:user:42:recent 0 603
    valkey-->>player: (integer) 1
    player->>valkey: LPUSH ds:user:42:recent 603
    valkey-->>player: (integer) 4
    player->>valkey: LTRIM ds:user:42:recent 0 2
    valkey-->>player: OK
    Note over valkey: 603, 27205, 605
    home->>valkey: LRANGE ds:user:42:recent 0 -1
    valkey-->>home: 603, 27205, 605
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<img src="/static/recordings/lessons/01-data-structures/lists.gif" alt="Valkey Admin Send Command running each command of this lesson in order" width="800" loading="lazy" decoding="async" />

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/lists.mp4). Recorded with rrweb on the workshop instance.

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

2. Push four plays. Each `LPUSH` adds at the head (the left):

```bash
LPUSH ds:user:42:recent 603 604 605
```

![What LPUSH does: LPUSH pushes one id at a time, so 605 ends up at the head](/static/diagrams/lessons/01-data-structures/lists/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<img src="/static/recordings/lessons/01-data-structures/lists/01.gif" alt="Valkey Admin sending LPUSH and showing the response" width="800" loading="lazy" decoding="async" />

[Watch LPUSH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/01.mp4)

[Watch LPUSH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=1)

</details>

```bash
LPUSH ds:user:42:recent 27205
```

![What LPUSH does: The newest play goes to the head](/static/diagrams/lessons/01-data-structures/lists/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4
```

<img src="/static/recordings/lessons/01-data-structures/lists/02.gif" alt="Valkey Admin sending LPUSH and showing the response" width="800" loading="lazy" decoding="async" />

[Watch LPUSH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/02.mp4)

[Watch LPUSH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=2)

</details>

```bash
LRANGE ds:user:42:recent 0 -1
```

![What LRANGE does: LRANGE 0 -1 reads from the head to the tail (-1 is the last element)](/static/diagrams/lessons/01-data-structures/lists/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "27205"
2) "605"
3) "604"
4) "603"
```

<img src="/static/recordings/lessons/01-data-structures/lists/03.gif" alt="Valkey Admin sending LRANGE and showing the response" width="800" loading="lazy" decoding="async" />

[Watch LRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/03.mp4)

[Watch LRANGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=3)

</details>

3. The user plays 603 again: remove the old entry, push it to the front, and keep only the three newest:

```bash
LREM ds:user:42:recent 0 603
```

![What LREM does: LREM removes every 603 (count 0 means all)](/static/diagrams/lessons/01-data-structures/lists/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<img src="/static/recordings/lessons/01-data-structures/lists/04.gif" alt="Valkey Admin sending LREM and showing the response" width="800" loading="lazy" decoding="async" />

[Watch LREM in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/04.mp4)

[Watch LREM in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=4)

</details>

```bash
LPUSH ds:user:42:recent 603
```

![What LPUSH does: 603 is now the newest](/static/diagrams/lessons/01-data-structures/lists/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4
```

<img src="/static/recordings/lessons/01-data-structures/lists/05.gif" alt="Valkey Admin sending LPUSH and showing the response" width="800" loading="lazy" decoding="async" />

[Watch LPUSH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/05.mp4)

[Watch LPUSH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=5)

</details>

```bash
LTRIM ds:user:42:recent 0 2
```

![What LTRIM does: LTRIM keeps positions 0 to 2; 604 falls off the tail](/static/diagrams/lessons/01-data-structures/lists/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<img src="/static/recordings/lessons/01-data-structures/lists/06.gif" alt="Valkey Admin sending LTRIM and showing the response" width="800" loading="lazy" decoding="async" />

[Watch LTRIM in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/06.mp4)

[Watch LTRIM in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=6)

</details>

```bash
LRANGE ds:user:42:recent 0 -1
```

![What LRANGE does: Three items, newest first](/static/diagrams/lessons/01-data-structures/lists/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "603"
2) "27205"
3) "605"
```

<img src="/static/recordings/lessons/01-data-structures/lists/07.gif" alt="Valkey Admin sending LRANGE and showing the response" width="800" loading="lazy" decoding="async" />

[Watch LRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/07.mp4)

[Watch LRANGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=7)

</details>

4. Insert at the tail, before a value, or at a position. A second list, the user's queue, gets the movies to watch next:

```bash
RPUSH ds:user:42:queue 157336 155
```

![What RPUSH does: RPUSH adds at the tail (the right)](/static/diagrams/lessons/01-data-structures/lists/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<img src="/static/recordings/lessons/01-data-structures/lists/08.gif" alt="Valkey Admin sending RPUSH and showing the response" width="800" loading="lazy" decoding="async" />

[Watch RPUSH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/08.mp4)

[Watch RPUSH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=8)

</details>

```bash
LPUSH ds:user:42:queue 603
```

![What LPUSH does: LPUSH adds at the head](/static/diagrams/lessons/01-data-structures/lists/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<img src="/static/recordings/lessons/01-data-structures/lists/09.gif" alt="Valkey Admin sending LPUSH and showing the response" width="800" loading="lazy" decoding="async" />

[Watch LPUSH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/09.mp4)

[Watch LPUSH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=9)

</details>

```bash
LINSERT ds:user:42:queue BEFORE 155 27205
```

![What LINSERT does: LINSERT finds 155 and inserts in front of it](/static/diagrams/lessons/01-data-structures/lists/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4
```

<img src="/static/recordings/lessons/01-data-structures/lists/10.gif" alt="Valkey Admin sending LINSERT and showing the response" width="800" loading="lazy" decoding="async" />

[Watch LINSERT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/10.mp4)

[Watch LINSERT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=10)

</details>

```bash
LSET ds:user:42:queue 0 604
```

![What LSET does: LSET overwrites position 0](/static/diagrams/lessons/01-data-structures/lists/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<img src="/static/recordings/lessons/01-data-structures/lists/11.gif" alt="Valkey Admin sending LSET and showing the response" width="800" loading="lazy" decoding="async" />

[Watch LSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/11.mp4)

[Watch LSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=11)

</details>

```bash
LMOVE ds:user:42:queue ds:user:42:recent LEFT LEFT
```

![What LMOVE does: LMOVE pops the queue's head and pushes it to the recent list's head, in one step](/static/diagrams/lessons/01-data-structures/lists/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"604"
```

<img src="/static/recordings/lessons/01-data-structures/lists/12.gif" alt="Valkey Admin sending LMOVE and showing the response" width="800" loading="lazy" decoding="async" />

[Watch LMOVE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/12.mp4)

[Watch LMOVE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=12)

</details>

```bash
LPOP ds:user:42:queue 2
```

![What LPOP does: LPOP with a count removes and returns several items](/static/diagrams/lessons/01-data-structures/lists/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "157336"
2) "27205"
```

<img src="/static/recordings/lessons/01-data-structures/lists/13.gif" alt="Valkey Admin sending LPOP and showing the response" width="800" loading="lazy" decoding="async" />

[Watch LPOP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/13.mp4)

[Watch LPOP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=13)

</details>

5. Read single positions and take the oldest item:

```bash
LINDEX ds:user:42:recent 0
```

![What LINDEX does: LINDEX reads one position](/static/diagrams/lessons/01-data-structures/lists/step-14.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"604"
```

<img src="/static/recordings/lessons/01-data-structures/lists/14.gif" alt="Valkey Admin sending LINDEX and showing the response" width="800" loading="lazy" decoding="async" />

[Watch LINDEX in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/14.mp4)

[Watch LINDEX in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=14)

</details>

```bash
LPOS ds:user:42:recent 27205
```

![What LPOS does: LPOS finds the position of a value](/static/diagrams/lessons/01-data-structures/lists/step-15.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<img src="/static/recordings/lessons/01-data-structures/lists/15.gif" alt="Valkey Admin sending LPOS and showing the response" width="800" loading="lazy" decoding="async" />

[Watch LPOS in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/15.mp4)

[Watch LPOS in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=15)

</details>

```bash
RPOP ds:user:42:recent
```

![What RPOP does: RPOP removes and returns the tail](/static/diagrams/lessons/01-data-structures/lists/step-16.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"605"
```

<img src="/static/recordings/lessons/01-data-structures/lists/16.gif" alt="Valkey Admin sending RPOP and showing the response" width="800" loading="lazy" decoding="async" />

[Watch RPOP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/16.mp4)

[Watch RPOP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=16)

</details>

## Check

Three items are left, newest first:

```bash
LRANGE ds:user:42:recent 0 -1
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "604"
2) "603"
3) "27205"
```

<img src="/static/recordings/lessons/01-data-structures/lists/17.gif" alt="Valkey Admin sending LRANGE and showing the response" width="800" loading="lazy" decoding="async" />

[Watch LRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/17.mp4)

</details>

## Why it works

A list is ordered by insertion, not by value, and pushing or popping at either end is constant-time. Reading by position (`LINDEX`, `LPOS`, `LREM`) walks the list, which is fine for a list of 10 and slow for a list of a million. Small lists are stored as a `listpack`. Lists also make simple queues (`LPUSH` + `BRPOP`); delivery guarantees for queues are covered in the Queues module.

## Next

[12. Lists: blocking pops and moves](../12-lists-blocking/)
