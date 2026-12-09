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

<!-- flix:start -->
**In Valkey Flix.** Every play increments a counter, and the movie page shows it. The encoding lock you take here is listed on the movie page while it exists, with its seconds left. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-05" title="Valkey Flix after lesson 5: the app reads 1 kind of data structure from Valkey; this lesson adds ds:views:movie:603 to the strings" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-05">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    viewer(["Viewer<br/>browser"])
    app["Valkey Flix<br/>Streamlit app"]
    valkey[("Valkey Bundle<br/>127.0.0.1:16379")]
    strings[["Strings<br/>titles · views · locks"]]
    viewer -->|"pages"| app
    app -->|"GLIDE"| valkey
    valkey --> strings
```

</details>

<!-- flix:end -->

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

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters-sequence" title="SET NX EX gives the lock to one worker; if that worker crashes, the TTL frees the lock for the next one" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters-sequence">Open the animated diagram on its own page</a></figcaption></figure>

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

The key does not exist yet. `INCR` treats a missing key as 0, adds 1 and creates it, so a counter needs no setup. Valkey stores the result as a 64-bit integer (encoding `int`), not as text, which is why adding to it is cheap.

```bash
INCR ds:views:movie:603
```

![What INCR does: INCR on a missing key starts at 0, adds 1 and creates the key](/static/diagrams/lessons/01-data-structures/strings-counters/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters/01.mp4" aria-label="Valkey Admin sending INCR and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch INCR in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters/01.mp4)

[Watch INCR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters&step=1)

</details>

Run it again. Valkey reads the number, adds 1 and writes it back as one command, and it runs one command at a time. Two servers counting the same play at the same moment therefore never lose an increment, and neither needs a `GET` first.

```bash
INCR ds:views:movie:603
```

![What INCR does: INCR adds 1 to the stored integer: read, add and write in one step](/static/diagrams/lessons/01-data-structures/strings-counters/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters/02.mp4" aria-label="Valkey Admin sending INCR and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch INCR in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters/02.mp4)

[Watch INCR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters&step=2)

</details>

`INCRBY` adds any whole number in the same single step, for example ten plays that a player reports in one batch. A negative argument subtracts.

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

`DECR` subtracts 1, for example to undo a play counted twice. Valkey does not stop at zero: a counter can go negative, so check the reply when that matters.

```bash
DECR ds:views:movie:603
```

![What DECR does: DECR subtracts 1; a counter may go below 0](/static/diagrams/lessons/01-data-structures/strings-counters/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 11
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters/04.mp4" aria-label="Valkey Admin sending DECR and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch DECR in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters/04.mp4)

[Watch DECR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters&step=4)

</details>

3. Add decimal ratings with `INCRBYFLOAT`:

Start a rating total at 0. To Valkey a number is a string it can parse, so `SET` and `INCR` work on the same key. `0` is a whole number, so it is stored as an integer.

```bash
SET ds:rating:sum:603 0
```

![What SET does: SET 0 starts a rating sum; a number is still a string to Valkey](/static/diagrams/lessons/01-data-structures/strings-counters/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters/05.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters/05.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters&step=5)

</details>

`INCRBYFLOAT` adds a decimal. The result cannot stay an integer, so Valkey stores it as text, and the reply is quoted. Each call parses that text, adds and writes new text.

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

A second rating: 4.5 + 3.75 = 8.25. Decimals add rounding error over many calls; for money or stars, count whole units (cents, tenths of a star) with `INCRBY` instead.

```bash
INCRBYFLOAT ds:rating:sum:603 3.75
```

![What INCRBYFLOAT does: Another rating: 4.5 + 3.75 = 8.25](/static/diagrams/lessons/01-data-structures/strings-counters/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"8.25"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters/07.mp4" aria-label="Valkey Admin sending INCRBYFLOAT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch INCRBYFLOAT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters/07.mp4)

[Watch INCRBYFLOAT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters&step=7)

</details>

4. Take a lock that expires on its own after 30 seconds:

Take the lock for encoding movie 603. `NX` writes only if the key is missing, and `EX 30` gives it a 30-second TTL in the same command. `OK` means worker-1 owns the lock; if worker-1 crashes, Valkey deletes the key when the TTL reaches 0, so the job is never blocked for good. The diagram counts the TTL down in real time.

```bash
SET ds:lock:encode:603 worker-1 NX EX 30
```

![What SET NX does: NX writes only if the key is missing: worker-1 gets the lock, and EX 30 starts its countdown](/static/diagrams/lessons/01-data-structures/strings-counters/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters/08.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters/08.mp4)

[Watch SET NX in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters&step=8)

</details>

A second worker asks for the same lock. The key exists, so `NX` refuses: nothing is written, the TTL keeps running, and the reply is `(nil)`. worker-2 must not start the encoding job.

```bash
SET ds:lock:encode:603 worker-2 NX EX 30
```

![What the second SET NX does: The key exists, so NX refuses: worker-2 gets nil, and the lock keeps its owner and TTL](/static/diagrams/lessons/01-data-structures/strings-counters/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(nil)
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/strings-counters/09.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/strings-counters/09.mp4)

[Watch the second SET NX in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/strings-counters&step=9)

</details>

worker-1 has finished. `GETDEL` returns the value and deletes the key in one step, so worker-1 sees that it still owned the lock as it frees it. The next upload can take the lock straight away.

```bash
GETDEL ds:lock:encode:603
```

![What GETDEL does: GETDEL returns the owner and deletes the key in one step: the lock is free](/static/diagrams/lessons/01-data-structures/strings-counters/step-10.svg)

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
