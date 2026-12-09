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

```bash
SET ds:views:movie:603 10
```

![What SET does: The view counter](/static/diagrams/lessons/01-data-structures/transactions/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=1)

</details>

```bash
HSET ds:movie:603 title "The Matrix" views 10
```

![What HSET does: The movie hash (0: the fields may already exist from lesson 7)](/static/diagrams/lessons/01-data-structures/transactions/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

[Watch HSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=2)

</details>

```bash
ZADD ds:top:week 120 603
```

![What ZADD does: The weekly board](/static/diagrams/lessons/01-data-structures/transactions/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

[Watch ZADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=3)

</details>

3. Queue the three updates and run them together:

```bash
MULTI
```

![What MULTI does: MULTI: from now on this connection queues commands](/static/diagrams/lessons/01-data-structures/transactions/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch MULTI in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=4)

</details>

```bash
INCR ds:views:movie:603
```

![What INCR does: Queued, not run](/static/diagrams/lessons/01-data-structures/transactions/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch INCR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=5)

</details>

```bash
HINCRBY ds:movie:603 views 1
```

![What HINCRBY does: Queued](/static/diagrams/lessons/01-data-structures/transactions/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch HINCRBY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=6)

</details>

```bash
ZINCRBY ds:top:week 1 603
```

![What ZINCRBY does: Queued](/static/diagrams/lessons/01-data-structures/transactions/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch ZINCRBY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=7)

</details>

```bash
EXEC
```

![What EXEC does: EXEC runs all three back to back and returns one reply per command](/static/diagrams/lessons/01-data-structures/transactions/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 11
2) (integer) 11
3) "121"
```

[Watch EXEC in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=8)

</details>

4. Cancel a transaction with `DISCARD`:

```bash
MULTI
```

![What MULTI does: Start a new queue](/static/diagrams/lessons/01-data-structures/transactions/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch MULTI in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=9)

</details>

```bash
INCR ds:views:movie:603
```

![What INCR does: Queued](/static/diagrams/lessons/01-data-structures/transactions/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch INCR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=10)

</details>

```bash
DISCARD
```

![What DISCARD does: DISCARD drops the queue; nothing ran](/static/diagrams/lessons/01-data-structures/transactions/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch DISCARD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=11)

</details>

```bash
GET ds:views:movie:603
```

![What GET does: Still 11](/static/diagrams/lessons/01-data-structures/transactions/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"11"
```

[Watch GET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=12)

</details>

5. A command that fails while running does not stop the others, and nothing is rolled back:

```bash
MULTI
```

![What MULTI does: Start a queue](/static/diagrams/lessons/01-data-structures/transactions/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch MULTI in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=13)

</details>

```bash
INCR ds:views:movie:603
```

![What INCR does: Queued](/static/diagrams/lessons/01-data-structures/transactions/step-14.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch INCR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=14)

</details>

```bash
HSET ds:views:movie:603 field value
```

![What HSET does: Queued: the server does not check types until the command runs](/static/diagrams/lessons/01-data-structures/transactions/step-15.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch HSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=15)

</details>

```bash
INCR ds:views:movie:603
```

![What INCR does: Queued](/static/diagrams/lessons/01-data-structures/transactions/step-16.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch INCR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=16)

</details>

```bash
EXEC
```

![What EXEC does: The HSET fails on a string key; both INCRs still ran](/static/diagrams/lessons/01-data-structures/transactions/step-17.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 12
2) (error) WRONGTYPE Operation against a key holding the wrong kind of value
3) (integer) 13
```

[Watch EXEC in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=17)

</details>

6. A command with a syntax error is rejected while queuing, and then `EXEC` runs nothing:

```bash
MULTI
```

![What MULTI does: Start a queue](/static/diagrams/lessons/01-data-structures/transactions/step-18.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch MULTI in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=18)

</details>

```bash
INCR ds:views:movie:603
```

![What INCR does: Queued](/static/diagrams/lessons/01-data-structures/transactions/step-19.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch INCR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=19)

</details>

```bash
INCRBY ds:views:movie:603
```

![What INCRBY does: INCRBY without an amount is rejected at once](/static/diagrams/lessons/01-data-structures/transactions/step-20.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(error) ERR wrong number of arguments for 'incrby' command
```

[Watch INCRBY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/transactions&step=20)

</details>

```bash
EXEC
```

![What EXEC does: EXECABORT: the whole queue is dropped](/static/diagrams/lessons/01-data-structures/transactions/step-21.svg)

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
