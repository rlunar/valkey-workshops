---
title: "5. Strings: counters and locks"
sidebar:
  order: 250
---

## Outcome

You can count with `INCR`, `INCRBY`, `DECR` and `INCRBYFLOAT` without read-modify-write races, and take a lock that only one worker gets and that expires on its own.

**Time:** 7 minutes

## Real-life use case

Every play increments a view counter from many servers at once, ratings add up as decimals, and an upload must start exactly one encoding job. Counters and `SET NX` locks cover all three without any locking in the application.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters" title="A view counter string going from 1 to 11 with INCR and INCRBY" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["INCR ds:views:movie:603<br/>→ (integer) 1"]
    s2["INCR ds:views:movie:603<br/>→ (integer) 2"]
    s3["INCRBY ds:views:movie:603 10<br/>→ (integer) 12"]
    s4["DECR ds:views:movie:603<br/>→ (integer) 11"]
    s5["SET ds:rating:sum:603 0<br/>→ OK"]
    s6["INCRBYFLOAT ds:rating:sum:603 4.5<br/>→ '4.5'"]
    s7["INCRBYFLOAT ds:rating:sum:603 3.75<br/>→ '8.25'"]
    s8["SET ds:lock:encode:603 worker-1 NX EX 30<br/>→ OK"]
    s9["SET ds:lock:encode:603 worker-2 NX EX 30<br/>→ (nil)"]
    s10["GETDEL ds:lock:encode:603<br/>→ 'worker-1'"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
    s6 --> s7
    s7 --> s8
    s8 --> s9
    s9 --> s10
```

</details>

**In time order**

![SET NX EX gives the lock to one worker; if that worker crashes, the TTL frees the lock for the next one](/static/diagrams/lessons/01-data-structures/strings-counters-sequence.svg)

[Open the animated sequence diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters-sequence)

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant w1 as worker-1
    participant valkey as Valkey
    participant w2 as worker-2
    Note left of w1: t = 0 s
    w1->>valkey: SET ds:lock:encode:603 worker-1 NX EX 30
    valkey-->>w1: OK
    Note left of w1: t = 1 s
    w2->>valkey: SET ds:lock:encode:603 worker-2 NX EX 30
    valkey-->>w2: (nil)
    Note left of w1: t = 5 s
    w1->>w1: crashes before GETDEL
    Note left of w1: t = 30 s
    valkey->>valkey: TTL reaches 0: lock released
    Note left of w1: t = 31 s
    w2->>valkey: SET ds:lock:encode:603 worker-2 NX EX 30
    valkey-->>w2: OK
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters.mp4). Recorded with rrweb on the workshop instance.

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

2. Count views. `INCR` adds 1, `INCRBY` adds any integer, `DECR` subtracts 1:

```bash
INCR ds:views:movie:603
```

![What INCR does: INCR on a missing key starts at 0 and adds 1](/static/diagrams/lessons/01-data-structures/strings-counters/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters/01.mp4" aria-label="Valkey Admin sending INCR and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch INCR in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters/01.mp4)

[Watch INCR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters&step=1)

</details>

```bash
INCR ds:views:movie:603
```

![What INCR does: INCR adds 1 to the stored integer](/static/diagrams/lessons/01-data-structures/strings-counters/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters/02.mp4" aria-label="Valkey Admin sending INCR and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch INCR in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters/02.mp4)

[Watch INCR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters&step=2)

</details>

```bash
INCRBY ds:views:movie:603 10
```

![What INCRBY does: INCRBY adds 10 in the same single step](/static/diagrams/lessons/01-data-structures/strings-counters/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 12
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters/03.mp4" aria-label="Valkey Admin sending INCRBY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch INCRBY in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters/03.mp4)

[Watch INCRBY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters&step=3)

</details>

```bash
DECR ds:views:movie:603
```

![What DECR does: DECR subtracts 1](/static/diagrams/lessons/01-data-structures/strings-counters/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 11
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters/04.mp4" aria-label="Valkey Admin sending DECR and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch DECR in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters/04.mp4)

[Watch DECR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters&step=4)

</details>

3. Add decimal ratings with `INCRBYFLOAT`:

```bash
SET ds:rating:sum:603 0
```

![What SET does: A rating sum](/static/diagrams/lessons/01-data-structures/strings-counters/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters/05.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters/05.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters&step=5)

</details>

```bash
INCRBYFLOAT ds:rating:sum:603 4.5
```

![What INCRBYFLOAT does: INCRBYFLOAT adds a decimal and stores the result as text](/static/diagrams/lessons/01-data-structures/strings-counters/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"4.5"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters/06.mp4" aria-label="Valkey Admin sending INCRBYFLOAT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch INCRBYFLOAT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters/06.mp4)

[Watch INCRBYFLOAT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters&step=6)

</details>

```bash
INCRBYFLOAT ds:rating:sum:603 3.75
```

![What INCRBYFLOAT does: Another rating](/static/diagrams/lessons/01-data-structures/strings-counters/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"8.25"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters/07.mp4" aria-label="Valkey Admin sending INCRBYFLOAT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch INCRBYFLOAT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters/07.mp4)

[Watch INCRBYFLOAT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters&step=7)

</details>

4. Take a lock that expires on its own after 30 seconds:

```bash
SET ds:lock:encode:603 worker-1 NX EX 30
```

![What SET NX does: NX: write only if the key does not exist; worker-1 gets the lock](/static/diagrams/lessons/01-data-structures/strings-counters/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters/08.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters/08.mp4)

[Watch SET NX in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters&step=8)

</details>

```bash
SET ds:lock:encode:603 worker-2 NX EX 30
```

![What the second SET NX does: The key exists, so worker-2 gets nil and no lock](/static/diagrams/lessons/01-data-structures/strings-counters/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(nil)
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters/09.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters/09.mp4)

[Watch the second SET NX in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters&step=9)

</details>

```bash
GETDEL ds:lock:encode:603
```

![What GETDEL does: GETDEL returns the owner and releases the lock in one step](/static/diagrams/lessons/01-data-structures/strings-counters/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"worker-1"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters/10.mp4" aria-label="Valkey Admin sending GETDEL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GETDEL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters/10.mp4)

[Watch GETDEL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters&step=10)

</details>

## Check

The counter kept every increment:

```bash
GET ds:views:movie:603
```

<details class="vk-expand"><summary>Expected response</summary>

```text
"11"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters/11.mp4" aria-label="Valkey Admin sending GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters/11.mp4)

</details>

## Why it works

Valkey runs one command at a time, so `INCR` reads, adds and writes in one step: two servers incrementing together never lose a count, and the client needs no read-modify-write round trip. Integer counters are 64-bit; `INCRBYFLOAT` uses long doubles and stores the result as text, so prefer integers (cents, tenths of a star) when you can. `SET … NX EX` creates the key only if it is missing and sets its TTL in the same command, so a crashed worker cannot hold the lock forever. Releasing with `GETDEL` lets the worker check that it still owned the lock; a script (lesson 27) can check and delete in one step.

## Next

[6. Strings: SET, APPEND and byte ranges](../6-string-encodings/)
