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

<!-- flix:start -->
**In Valkey Flix.** The home page's **Recently watched** and **Up next** rows are these two lists, newest first. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-11" title="Valkey Flix after lesson 11: the app reads 4 kinds of data structure from Valkey; this lesson adds ds:user:42:recent to the lists" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-11">Open the animated diagram on its own page</a></figcaption></figure>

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
    viewer -->|"pages"| app
    app -->|"GLIDE"| valkey
    valkey --> strings
    valkey --> hashes
    valkey --> pathhash
    valkey --> lists
```

</details>

<!-- flix:end -->

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists" title="The recently watched list from head to tail after LPUSH and LTRIM" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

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

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists-sequence" title="Each play is pushed to the head and the list is trimmed to three, so the home page reads a short, newest-first row" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant player as Player
    participant valkey as Valkey
    participant home as Home page
    player->>valkey: LPUSH ds:user:42:recent 603 604 605
    valkey-->>player: (integer) 3
    Note over valkey: head 605, 604, 603 tail
    player->>valkey: LPUSH ds:user:42:recent 27205
    valkey-->>player: (integer) 4
    Note over valkey: head 27205, 605, 604, 603 tail
    player->>valkey: LREM ds:user:42:recent 0 603
    valkey-->>player: (integer) 1
    Note over valkey: head 27205, 605, 604 tail
    player->>valkey: LPUSH ds:user:42:recent 603
    valkey-->>player: (integer) 4
    Note over valkey: head 603, 27205, 605, 604 tail
    player->>valkey: LTRIM ds:user:42:recent 0 2
    valkey-->>player: OK
    Note over valkey: head 603, 27205, 605 tail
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

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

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

Each play is pushed at the head of the user's list, one id at a time, so the ids end up in the reverse order of the arguments and 605 is first. The first push creates the key. The reply is the new length of the list, not the ids.

```bash
LPUSH ds:user:42:recent 603 604 605
```

![What LPUSH does: LPUSH pushes each id at the head in turn, so the last one, 605, ends up first](/static/diagrams/lessons/01-data-structures/lists/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists/01.mp4" aria-label="Valkey Admin sending LPUSH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LPUSH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/01.mp4)

[Watch LPUSH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=1)

</details>

The newest play goes to the head and the older ones shift one position towards the tail. A push at either end is O(1) and does not touch the other items, so it stays cheap however long the list grows.

```bash
LPUSH ds:user:42:recent 27205
```

![What LPUSH does: LPUSH puts the newest play, 27205, at the head and the older ones shift right](/static/diagrams/lessons/01-data-structures/lists/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists/02.mp4" aria-label="Valkey Admin sending LPUSH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LPUSH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/02.mp4)

[Watch LPUSH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=2)

</details>

`LRANGE` reads positions from the head to the tail without removing anything, and `-1` means the last element, so `0 -1` is the whole list. The reply is newest first, the order the home page shows. For a long list, ask for a window such as `0 9`.

```bash
LRANGE ds:user:42:recent 0 -1
```

![What LRANGE does: LRANGE 0 -1 reads from head to tail, newest first, and changes nothing](/static/diagrams/lessons/01-data-structures/lists/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "27205"
2) "605"
3) "604"
4) "603"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists/03.mp4" aria-label="Valkey Admin sending LRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/03.mp4)

[Watch LRANGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=3)

</details>

3. The user plays 603 again: remove the old entry, push it to the front, and keep only the three newest:

The user played 603 before, so the old entry has to go before 603 is pushed again, or it would show twice. With count `0`, `LREM` walks the whole list and removes every match, which is O(N) in the length of the list. The reply is how many entries it removed.

```bash
LREM ds:user:42:recent 0 603
```

![What LREM does: LREM 0 walks the list and deletes every 603; the count 0 means all of them](/static/diagrams/lessons/01-data-structures/lists/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists/04.mp4" aria-label="Valkey Admin sending LREM and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LREM in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/04.mp4)

[Watch LREM in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=4)

</details>

603 goes back to the head and is the newest play again. Removing and pushing are two commands, so another client could read the list between them; a transaction makes them one step (see [lesson 25](../25-transactions/)).

```bash
LPUSH ds:user:42:recent 603
```

![What LPUSH does: LPUSH puts 603 back at the head: it is the newest play again](/static/diagrams/lessons/01-data-structures/lists/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists/05.mp4" aria-label="Valkey Admin sending LPUSH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LPUSH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/05.mp4)

[Watch LPUSH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=5)

</details>

`LTRIM` keeps only positions 0 to 2 and deletes the rest, here 604 at the tail. Positions count from the head, so the trim drops the oldest plays. Run after every push, it caps the list at three items and keeps the memory per user fixed.

```bash
LTRIM ds:user:42:recent 0 2
```

![What LTRIM does: LTRIM 0 2 keeps three positions and drops 604 off the tail, so the list stays capped](/static/diagrams/lessons/01-data-structures/lists/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists/06.mp4" aria-label="Valkey Admin sending LTRIM and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LTRIM in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/06.mp4)

[Watch LTRIM in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=6)

</details>

One read returns the three plays that are left, newest first, which is the whole Continue watching row. 604 is gone and 603 sits at the head.

```bash
LRANGE ds:user:42:recent 0 -1
```

![What LRANGE does: Three items, newest first: one LRANGE is the whole home-page row](/static/diagrams/lessons/01-data-structures/lists/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "603"
2) "27205"
3) "605"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists/07.mp4" aria-label="Valkey Admin sending LRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/07.mp4)

[Watch LRANGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=7)

</details>

4. Insert at the tail, before a value, or at a position. A second list, the user's queue, gets the movies to watch next:

This starts a second list, the movies the user wants to watch next. `RPUSH` adds at the tail, so items keep their arrival order and 157336 is first in line. The reply is the new length.

```bash
RPUSH ds:user:42:queue 157336 155
```

![What RPUSH does: RPUSH adds at the tail, so the queue keeps arrival order: 157336 is first in line](/static/diagrams/lessons/01-data-structures/lists/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists/08.mp4" aria-label="Valkey Admin sending RPUSH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch RPUSH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/08.mp4)

[Watch RPUSH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=8)

</details>

`LPUSH` on the queue puts 603 in front of the items already waiting, so it is served first. Use `RPUSH` to join the back of the line and `LPUSH` to jump ahead.

```bash
LPUSH ds:user:42:queue 603
```

![What LPUSH does: LPUSH adds 603 at the head, so it jumps ahead of the items already waiting](/static/diagrams/lessons/01-data-structures/lists/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists/09.mp4" aria-label="Valkey Admin sending LPUSH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LPUSH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/09.mp4)

[Watch LPUSH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=9)

</details>

`LINSERT` walks from the head to the first 155 and inserts 27205 just before it, so it is O(N). The reply is the new length. It is `-1` when the pivot is not in the list and `0` when the key does not exist.

```bash
LINSERT ds:user:42:queue BEFORE 155 27205
```

![What LINSERT does: LINSERT BEFORE walks from the head to 155 and inserts 27205 in front of it](/static/diagrams/lessons/01-data-structures/lists/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists/10.mp4" aria-label="Valkey Admin sending LINSERT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LINSERT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/10.mp4)

[Watch LINSERT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=10)

</details>

`LSET` replaces the item at an index in place, here the head 603 with 604, and the length does not change. An index past the end is an error, not a silent no-op, and so is a missing key.

```bash
LSET ds:user:42:queue 0 604
```

![What LSET does: LSET replaces the item at position 0 in place; the length stays the same](/static/diagrams/lessons/01-data-structures/lists/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists/11.mp4" aria-label="Valkey Admin sending LSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/11.mp4)

[Watch LSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=11)

</details>

`LMOVE` pops the head of the queue (the first `LEFT`) and pushes it onto the head of the recent list (the second `LEFT`) as one step, so no other client sees the item in both lists or in neither. The reply is the moved item: 604 leaves the queue and becomes the newest play.

```bash
LMOVE ds:user:42:queue ds:user:42:recent LEFT LEFT
```

![What LMOVE does: LMOVE pops the queue's head and pushes it to the head of recent, as one step](/static/diagrams/lessons/01-data-structures/lists/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"604"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists/12.mp4" aria-label="Valkey Admin sending LMOVE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LMOVE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/12.mp4)

[Watch LMOVE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=12)

</details>

With a count, `LPOP` removes that many items from the head and returns them head first: 157336, then 27205. If the list holds fewer items it returns what is there. Only 155 is left in the queue.

```bash
LPOP ds:user:42:queue 2
```

![What LPOP does: LPOP with a count removes two items from the head and returns them head first](/static/diagrams/lessons/01-data-structures/lists/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "157336"
2) "27205"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists/13.mp4" aria-label="Valkey Admin sending LPOP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LPOP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/13.mp4)

[Watch LPOP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=13)

</details>

5. Read single positions and take the oldest item:

`LINDEX` reads one position without removing it: 0 is the head and `-1` is the tail. Both ends are cheap to reach; an index in the middle of a long list is O(N). An index past the end replies nil.

```bash
LINDEX ds:user:42:recent 0
```

![What LINDEX does: LINDEX 0 reads the head without removing it](/static/diagrams/lessons/01-data-structures/lists/step-14.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"604"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists/14.mp4" aria-label="Valkey Admin sending LINDEX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LINDEX in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/14.mp4)

[Watch LINDEX in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=14)

</details>

`LPOS` scans from the head and returns the index of the first match, 2 here, or nil when the value is not in the list. The `RANK` and `COUNT` options find later matches or all of them. Like `LREM`, it reads the list item by item.

```bash
LPOS ds:user:42:recent 27205
```

![What LPOS does: LPOS walks from the head and returns the index of the first match: 2](/static/diagrams/lessons/01-data-structures/lists/step-15.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists/15.mp4" aria-label="Valkey Admin sending LPOS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LPOS in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/15.mp4)

[Watch LPOS in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lists&step=15)

</details>

`RPOP` removes the tail, which is the oldest play, and returns it. A push at one end with a pop at the other makes a queue, and a push and a pop at the same end make a stack. A list that loses its last item is deleted.

```bash
RPOP ds:user:42:recent
```

![What RPOP does: RPOP removes the tail, which is the oldest item: 605](/static/diagrams/lessons/01-data-structures/lists/step-16.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"605"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists/16.mp4" aria-label="Valkey Admin sending RPOP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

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

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lists/17.mp4" aria-label="Valkey Admin sending LRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lists/17.mp4)

</details>

## Why it works

A list is ordered by insertion, not by value, and pushing or popping at either end is constant-time. Reading by position (`LINDEX`, `LPOS`, `LREM`) walks the list, which is fine for a list of 10 and slow for a list of a million. Small lists are stored as a `listpack`. Lists also make simple queues (`LPUSH` + `BRPOP`); delivery guarantees for queues are covered in the Queues module.

## Next

[12. Lists: blocking pops and moves](../12-lists-blocking/)
