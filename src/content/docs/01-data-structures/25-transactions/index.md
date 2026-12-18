---
title: "25. Transactions: MULTI and EXEC"
sidebar:
  order: 450
---

## Outcome

You can queue several commands and run them as one unit with `MULTI` / `EXEC`, cancel a queue with `DISCARD`, and tell a command error from a queuing error.

**Time:** 8 minutes

## Real-life use case

A play has to update three places at once: the view counter, the movie's hash and the weekly top list. If another client reads between those writes, it sees a half-counted play. A transaction runs the three commands back to back, with nothing from other clients in between.

<!-- flix:start -->
**In Valkey Flix.** **Play** in the app is one `MULTI`/`EXEC`: the view counter, the recently watched list, the trending score, the unique viewers and the event stream change together. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-25" title="Valkey Flix after lesson 25: the app reads 9 kinds of data structure from Valkey; this lesson adds ds:views:movie:603 to the atomic · scripts" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-25">Open the animated diagram on its own page</a></figcaption></figure>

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
    events[["Pub/Sub · Streams<br/>playback events"]]
    atomic[["Atomic · scripts<br/>one play, one device"]]
    viewer -->|"pages"| app
    app -->|"GLIDE"| valkey
    valkey --> strings
    valkey --> hashes
    valkey --> pathhash
    valkey --> lists
    valkey --> sets
    valkey --> zsets
    valkey --> counting
    valkey --> events
    valkey --> atomic
```

</details>

<!-- flix:end -->

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions" title="A transaction queue of three commands and their three results after EXEC" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["SET ds:views:movie:603 10<br/>→ OK"]
    s2["HSET ds:movie:603 title 'The Matrix' views 10<br/>→ (integer) 0"]
    s3["ZADD ds:top:week 120 603<br/>→ (integer) 0"]
    s4["MULTI<br/>→ OK"]
    s5["INCR ds:views:movie:603<br/>→ QUEUED"]
    s6["HINCRBY ds:movie:603 views 1<br/>→ QUEUED"]
    s7["ZINCRBY ds:top:week 1 603<br/>→ QUEUED"]
    s8["EXEC<br/>→ 1) (integer) 11"]
    s9["MULTI<br/>→ OK"]
    s10["INCR ds:views:movie:603<br/>→ QUEUED"]
    s11["DISCARD<br/>→ OK"]
    s12["GET ds:views:movie:603<br/>→ '11'"]
    s13["MULTI<br/>→ OK"]
    s14["INCR ds:views:movie:603<br/>→ QUEUED"]
    s15["HSET ds:views:movie:603 field value<br/>→ QUEUED"]
    s16["INCR ds:views:movie:603<br/>→ QUEUED"]
    s17["EXEC<br/>→ 1) (integer) 12"]
    s18["MULTI<br/>→ OK"]
    s19["INCR ds:views:movie:603<br/>→ QUEUED"]
    s20["INCRBY ds:views:movie:603<br/>→ (error) ERR wrong number of arguments for 'incrby' command"]
    s21["EXEC<br/>→ (error) EXECABORT Transaction discarded because of previous errors."]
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
    s17 --> s18
    s18 --> s19
    s19 --> s20
    s20 --> s21
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions-sequence" title="Between MULTI and EXEC the server only queues commands; EXEC runs them back to back with no other client in between" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant cli as Your connection
    participant valkey as Valkey
    participant other as Other client
    cli->>valkey: MULTI
    valkey-->>cli: OK
    cli->>valkey: INCR ds:views:movie:603
    valkey-->>cli: QUEUED
    cli->>valkey: HINCRBY ds:movie:603 views 1
    valkey-->>cli: QUEUED
    cli->>valkey: ZINCRBY ds:top:week 1 603
    valkey-->>cli: QUEUED
    other->>valkey: GET ds:views:movie:603
    valkey-->>other: "10"
    cli->>valkey: EXEC
    valkey-->>cli: 11, 11, 121
    Note over valkey: nothing else runs in between
```

</details>

## Do it

1. Open a console that keeps one connection for the whole transaction.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

Valkey Admin sends each command on its own, so the commands of a transaction do not stay on one connection. Run this lesson in the CLI tab.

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

2. Set up the three keys a play updates:

Creates the view counter for movie 603 at 10. A number written with `SET` is stored as an integer, so the `INCR` that is queued later can add to it directly.

```bash
SET ds:views:movie:603 10
```

![What SET does: SET stores 10 as an integer: the counter as it is before the play](/static/diagrams/lessons/01-data-structures/transactions/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=1)

</details>

Creates the movie hash with a title and a views field. `HSET` replies with the number of fields it created, not the number it wrote, so `0` means both fields already existed and were overwritten. A hash this small is a `listpack`.

```bash
HSET ds:movie:603 title "The Matrix" views 10
```

![What HSET does: HSET creates the hash; 0 new fields means title and views already existed](/static/diagrams/lessons/01-data-structures/transactions/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

[Watch HSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=2)

</details>

Puts movie 603 on this week's top list with a score of 120. `ZADD` replies with the number of members it added, so `0` means 603 was already on the list from [lesson 14](../14-sorted-sets/) and only its score was set.

```bash
ZADD ds:top:week 120 603
```

![What ZADD does: ZADD puts movie 603 on the weekly board with score 120](/static/diagrams/lessons/01-data-structures/transactions/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

[Watch ZADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=3)

</details>

3. Queue the three updates and run them together:

Starts a transaction on this connection. From here Valkey does not run your commands: it appends each one to a queue that belongs to this connection and answers `QUEUED`. Other clients are not affected and keep reading and writing as usual.

```bash
MULTI
```

![What MULTI does: MULTI opens an empty queue on this connection; no key is touched](/static/diagrams/lessons/01-data-structures/transactions/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch MULTI in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=4)

</details>

Queues the play count. `QUEUED` only says the command was accepted and parsed; the counter is still 10 and nothing has been counted yet.

```bash
INCR ds:views:movie:603
```

![What INCR does: INCR is queued, not run: the counter is still 10](/static/diagrams/lessons/01-data-structures/transactions/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch INCR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=5)

</details>

Queues the same play on the movie hash. Queuing changes no key, so the three updates of a play stay invisible until `EXEC`.

```bash
HINCRBY ds:movie:603 views 1
```

![What HINCRBY does: HINCRBY joins the queue; still nothing is applied](/static/diagrams/lessons/01-data-structures/transactions/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch HINCRBY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=6)

</details>

Queues a +1 on the weekly score of movie 603, the last of the three updates a play needs. A client that reads any of the three keys now still sees the values from before the play.

```bash
ZINCRBY ds:top:week 1 603
```

![What ZINCRBY does: ZINCRBY is the third queued command; the keys still hold their old values](/static/diagrams/lessons/01-data-structures/transactions/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch ZINCRBY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=7)

</details>

Runs the queue in order as one unit, and no command from another client runs between the three. The reply has one entry per queued command: the new counter, the new hash field, and the new score, which `ZINCRBY` returns as quoted text.

```bash
EXEC
```

![What EXEC does: EXEC runs the queue back to back: counter, hash field and score all move to 11, 11, 121](/static/diagrams/lessons/01-data-structures/transactions/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 11
2) (integer) 11
3) "121"
```

[Watch EXEC in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=8)

</details>

4. Cancel a transaction with `DISCARD`:

Starts a second queue. `EXEC` emptied the first one and left queuing mode, so every transaction needs its own `MULTI`.

```bash
MULTI
```

![What MULTI does: EXEC emptied the old queue, so MULTI starts a fresh one](/static/diagrams/lessons/01-data-structures/transactions/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch MULTI in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=9)

</details>

Queues one `INCR` so there is something to cancel. It has not run, so the counter is still 11.

```bash
INCR ds:views:movie:603
```

![What INCR does: INCR is queued: it has not run, so the counter is still 11](/static/diagrams/lessons/01-data-structures/transactions/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch INCR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=10)

</details>

Throws the queue away and leaves queuing mode. Nothing in it ever ran, so no key changed. Use it when the application decides halfway not to go ahead.

```bash
DISCARD
```

![What DISCARD does: DISCARD drops the queue unrun: no key changes](/static/diagrams/lessons/01-data-structures/transactions/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch DISCARD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=11)

</details>

Reads the counter outside any transaction. It is still 11, which shows that the queued `INCR` never ran.

```bash
GET ds:views:movie:603
```

![What GET does: GET still returns 11: the discarded INCR never ran](/static/diagrams/lessons/01-data-structures/transactions/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"11"
```

[Watch GET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=12)

</details>

5. A command that fails while running does not stop the others, and nothing is rolled back:

Starts a queue to show what happens when a command fails while it runs, as opposed to while it is queued.

```bash
MULTI
```

![What MULTI does: A new queue, to see what a failing command does](/static/diagrams/lessons/01-data-structures/transactions/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch MULTI in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=13)

</details>

Queues an increment that will work. It is the first of two `INCR`s on either side of a command that cannot.

```bash
INCR ds:views:movie:603
```

![What INCR does: The first INCR is queued](/static/diagrams/lessons/01-data-structures/transactions/step-14.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch INCR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=14)

</details>

Queues a hash command on a key that holds a string. Valkey checks the syntax now but the key's type only when the command runs, so it answers `QUEUED` even though this will fail.

```bash
HSET ds:views:movie:603 field value
```

![What HSET does: HSET on a string key is queued: types are checked only when a command runs](/static/diagrams/lessons/01-data-structures/transactions/step-15.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch HSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=15)

</details>

Queues a second increment after the bad command. The next step shows whether it still runs.

```bash
INCR ds:views:movie:603
```

![What INCR does: The second INCR is queued after the bad command](/static/diagrams/lessons/01-data-structures/transactions/step-16.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch INCR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=16)

</details>

Runs all three. The `HSET` fails with `WRONGTYPE`, and its error is the second entry of the reply, while both `INCR`s ran and stay applied: the counter goes from 11 to 13. There is no rollback, so read every entry of the reply.

```bash
EXEC
```

![What EXEC does: HSET fails with WRONGTYPE, but both INCRs ran: 13, and nothing is rolled back](/static/diagrams/lessons/01-data-structures/transactions/step-17.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 12
2) (error) WRONGTYPE Operation against a key holding the wrong kind of value
3) (integer) 13
```

[Watch EXEC in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=17)

</details>

6. A command with a syntax error is rejected while queuing, and then `EXEC` runs nothing:

Starts a queue to show the other kind of error, one that Valkey catches while the command is being queued.

```bash
MULTI
```

![What MULTI does: A new queue, to see an error that appears while queuing](/static/diagrams/lessons/01-data-structures/transactions/step-18.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch MULTI in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=18)

</details>

Queues a valid command first. It will be dropped along with the rest of the queue.

```bash
INCR ds:views:movie:603
```

![What INCR does: The valid INCR is queued](/static/diagrams/lessons/01-data-structures/transactions/step-19.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch INCR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=19)

</details>

`INCRBY` needs an amount and this one has none. Valkey finds the wrong argument count while queuing and answers with an error at once instead of `QUEUED`. The transaction is now marked as failed.

```bash
INCRBY ds:views:movie:603
```

![What INCRBY does: INCRBY without an amount is rejected at once and spoils the transaction](/static/diagrams/lessons/01-data-structures/transactions/step-20.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(error) ERR wrong number of arguments for 'incrby' command
```

[Watch INCRBY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=20)

</details>

Because a command was rejected while queuing, `EXEC` runs nothing and replies `EXECABORT`. The valid `INCR` before it is dropped too, so the counter keeps the value it had.

```bash
EXEC
```

![What EXEC does: EXECABORT: after a queuing error, EXEC drops the whole queue and nothing runs](/static/diagrams/lessons/01-data-structures/transactions/step-21.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(error) EXECABORT Transaction discarded because of previous errors.
```

[Watch EXEC in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=21)

</details>

## Check

The aborted transaction did not run its INCR:

```bash
GET ds:views:movie:603
```

<details class="vk-expand"><summary>Expected response</summary>

```text
"13"
```

</details>

## Why it works

`MULTI` switches the connection into queuing mode; `EXEC` runs the queue as one unit, and because Valkey runs one command at a time, no other client's command runs in between. There is no rollback: commands that ran stay applied even if a later one fails, so check replies. A transaction cannot read a value and decide what to write next (all replies arrive at `EXEC`); for that, use `WATCH` (next lesson) or a script. In application code, GLIDE sends a transaction as an atomic batch.

## Next

[26. Optimistic locking with WATCH](../26-optimistic-locking/)
