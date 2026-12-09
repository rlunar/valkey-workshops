---
title: 26. Optimistic locking with WATCH
sidebar:
  order: 460
---

## Outcome

You can read a value, decide, and write only if nobody changed the value in between, with `WATCH`, `MULTI` and `EXEC`.

**Time:** 8 minutes

## Real-life use case

A plan allows two streams at once. When a phone and a TV start at the same moment, both read "1 stream left" and both start: the account now streams three times. `WATCH` makes the second `EXEC` fail, so the app retries, reads 0 and refuses.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking" title="The streams-left counter: another client's DECR between WATCH and EXEC makes this connection's EXEC return nil" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["SET ds:account:42:streams-left 2<br/>→ OK"]
    s2["DEL ds:account:42:devices<br/>→ (integer) 0"]
    s3["WATCH ds:account:42:streams-left<br/>→ OK"]
    s4["GET ds:account:42:streams-left<br/>→ '2'"]
    s5["MULTI<br/>→ OK"]
    s6["DECR ds:account:42:streams-left<br/>→ QUEUED"]
    s7["SADD ds:account:42:devices tv<br/>→ QUEUED"]
    s8["EXEC<br/>→ 1) (integer) 1"]
    s9["WATCH ds:account:42:streams-left<br/>→ OK"]
    s10["GET ds:account:42:streams-left<br/>→ '1'"]
    s11["MULTI<br/>→ OK"]
    s12["DECR ds:account:42:streams-left<br/>→ QUEUED"]
    s13["SADD ds:account:42:devices phone<br/>→ QUEUED"]
    s14["DECR ds:account:42:streams-left<br/>→ (integer) 0"]
    s15["EXEC<br/>→ (nil)"]
    s16["SMEMBERS ds:account:42:devices<br/>→ 1) 'tv'"]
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

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking-sequence" title="WATCH marks the key; another client's change before EXEC makes EXEC return nil, so the app retries" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant a as Console A
    participant valkey as Valkey
    participant b as Console B
    a->>valkey: WATCH ds:account:42:streams-left
    valkey-->>a: OK
    a->>valkey: GET ds:account:42:streams-left
    valkey-->>a: "1"
    a->>valkey: MULTI
    valkey-->>a: OK
    a->>valkey: DECR ds:account:42:streams-left
    valkey-->>a: QUEUED
    b->>valkey: DECR ds:account:42:streams-left
    valkey-->>b: (integer) 0
    Note over valkey: watched key changed
    a->>valkey: EXEC
    valkey-->>a: (nil)
```

</details>

## Do it

1. Open the console this lesson calls **console A**. It must keep one connection, so it runs in the terminal.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

Valkey Admin sends each command on its own, so `WATCH` would not stay on the connection that runs `EXEC`. Use the CLI tab for console A; you can use Valkey Admin as console B in step 5.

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

</div>

</div>

2. In console A, give account 42 two streams and start one on the TV with a checked write:

```bash
SET ds:account:42:streams-left 2
```

![What SET does: Two streams allowed](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=1)

</details>

```bash
DEL ds:account:42:devices
```

![What DEL does: No device is streaming yet (1 if you ran this lesson before)](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

[Watch DEL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=2)

</details>

```bash
WATCH ds:account:42:streams-left
```

![What WATCH does: WATCH: EXEC will fail if anyone changes this key](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch WATCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=3)

</details>

```bash
GET ds:account:42:streams-left
```

![What GET does: Read the value and decide: 2 > 0, so start a stream](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"2"
```

[Watch GET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=4)

</details>

```bash
MULTI
```

![What MULTI does: Queue the writes](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch MULTI in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=5)

</details>

```bash
DECR ds:account:42:streams-left
```

![What DECR does: Queued](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch DECR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=6)

</details>

```bash
SADD ds:account:42:devices tv
```

![What SADD does: Queued](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch SADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=7)

</details>

```bash
EXEC
```

![What EXEC does: Nobody changed the key, so EXEC runs both: 1 stream left, tv streaming](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 1
2) (integer) 1
```

[Watch EXEC in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=8)

</details>

3. Now the phone tries to start, but another device takes the last stream first. In console A, watch, read and queue:

```bash
WATCH ds:account:42:streams-left
```

![What WATCH does: Watch again: EXEC clears all watches](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch WATCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=9)

</details>

```bash
GET ds:account:42:streams-left
```

![What GET does: 1 stream left, so the phone may start](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1"
```

[Watch GET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=10)

</details>

```bash
MULTI
```

![What MULTI does: Start queuing](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch MULTI in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=11)

</details>

```bash
DECR ds:account:42:streams-left
```

![What DECR does: Queued](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch DECR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=12)

</details>

```bash
SADD ds:account:42:devices phone
```

![What SADD does: Queued](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch SADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=13)

</details>

4. Before you run `EXEC`, use **console B** (Valkey Admin's Send Command, or a second terminal tab with the CLI command from step 1) to take the last stream:

```bash
DECR ds:account:42:streams-left
```

![What console B's DECR does: Console B changes the watched key](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-14.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

[Watch console B's DECR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=14)

</details>

5. Back in console A, run the transaction:

```bash
EXEC
```

![What EXEC does: The watched key changed, so EXEC returns nil and runs nothing](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-15.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(nil)
```

[Watch EXEC in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=15)

</details>

```bash
SMEMBERS ds:account:42:devices
```

![What SMEMBERS does: The phone did not start](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-16.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "tv"
```

[Watch SMEMBERS in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=16)

</details>

## Check

Console A's queued `DECR` did not run; only console B's did:

```bash
GET ds:account:42:streams-left
```

<details class="vk-expand"><summary>Expected response</summary>

```text
"0"
```

</details>

## Why it works

`WATCH` makes the next `EXEC` on this connection check whether any watched key changed since the `WATCH`. If one did, `EXEC` returns `nil` and runs nothing, and the application retries from the read. Nothing is locked, so other clients never wait; that is why it is called optimistic. It works best when conflicts are rare. When the read and the write can run together on the server, a Lua script (next lesson) does the same in one round trip and never needs a retry.

## Next

[27. Lua scripts](../27-lua-scripts/)
