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

<!-- flix:start -->
**In Valkey Flix.** An account may stream on two devices at once; the check and the decrement must not be interleaved with another device's. The sidebar shows the streams left. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-26" title="Valkey Flix after lesson 26: the app reads 9 kinds of data structure from Valkey; this lesson adds ds:account:42:streams-left to the atomic · scripts" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-26">Open the animated diagram on its own page</a></figcaption></figure>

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
    a->>valkey: WATCH ds:account:42:streams-left
    valkey-->>a: OK
    a->>valkey: GET ds:account:42:streams-left
    valkey-->>a: "0"
    Note over a: 0 left: do not start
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

Gives account 42 two concurrent streams. The counter is an integer string, so `DECR` changes it in place, and every device of this account reads and writes this one key.

```bash
SET ds:account:42:streams-left 2
```

![What SET does: The counter holds 2: two streams are allowed](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=1)

</details>

Clears the set of devices that are streaming, so the lesson starts from nobody. The reply is the number of keys removed: `0` on a first run, `1` if the set was left over from an earlier run.

```bash
DEL ds:account:42:devices
```

![What DEL does: DEL clears the devices set; 1 means it existed from an earlier run](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

[Watch DEL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=2)

</details>

Asks Valkey to remember this key for this connection. If any command from any client changes it before `EXEC`, `EXEC` refuses to run. `WATCH` only registers the key; nothing is locked and other clients can write to it.

```bash
WATCH ds:account:42:streams-left
```

![What WATCH does: WATCH registers the key: if anyone writes it, this connection's EXEC will fail](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch WATCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=3)

</details>

Reads the counter in the ordinary way, so the application can decide: two streams are left, so the TV may start. The decision is made in the client, which is why the key had to be watched before this read.

```bash
GET ds:account:42:streams-left
```

![What GET does: GET returns 2: two streams are left, so the TV may start](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"2"
```

[Watch GET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=4)

</details>

Starts queuing the writes. `WATCH` has to come first because Valkey rejects it inside `MULTI`; the watch stays active while commands are queued.

```bash
MULTI
```

![What MULTI does: MULTI starts queuing; the watch stays active](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch MULTI in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=5)

</details>

Queues the decrement. `QUEUED` means accepted, not run: the counter is still 2.

```bash
DECR ds:account:42:streams-left
```

![What DECR does: DECR is queued: the counter is still 2](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch DECR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=6)

</details>

Queues adding the TV to the set of streaming devices. A set of a few short strings is stored as a `listpack`.

```bash
SADD ds:account:42:devices tv
```

![What SADD does: SADD is queued: the devices set does not exist yet](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch SADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=7)

</details>

Valkey first checks the watched key. It has not changed since `WATCH`, so both queued commands run as one unit and the reply has one entry for each. `EXEC` also clears every watch on the connection, so the next attempt must `WATCH` again.

```bash
EXEC
```

![What EXEC does: The key is unchanged, so EXEC applies both: 1 stream left, TV streaming, watch cleared](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 1
2) (integer) 1
```

[Watch EXEC in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=8)

</details>

3. Now the phone tries to start, but another device takes the last stream first. In console A, watch, read and queue:

Starts the phone's attempt. The `EXEC` above cleared the earlier watch, so the key is registered again. Keep this console open for the next steps.

```bash
WATCH ds:account:42:streams-left
```

![What WATCH does: The phone's attempt: WATCH again, because EXEC cleared the watch](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch WATCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=9)

</details>

Reads 1: one stream is left, so the phone may start. This is the read that the next step makes out of date.

```bash
GET ds:account:42:streams-left
```

![What GET does: GET returns 1: one stream is left, so the phone may start](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1"
```

[Watch GET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=10)

</details>

Starts queuing the phone's writes, just as for the TV.

```bash
MULTI
```

![What MULTI does: MULTI starts the phone's queue](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch MULTI in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=11)

</details>

Queues the decrement for the phone. Console A is acting on a value that is about to be stale.

```bash
DECR ds:account:42:streams-left
```

![What DECR does: DECR is queued; the counter is still 1](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch DECR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=12)

</details>

Queues adding the phone. Nothing has run, so the set still holds only the TV.

```bash
SADD ds:account:42:devices phone
```

![What SADD does: SADD is queued; the set still holds only the TV](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
QUEUED
```

[Watch SADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=13)

</details>

4. Before you run `EXEC`, use **console B** (Valkey Admin's Send Command, or a second terminal tab with the CLI command from step 1) to take the last stream:

Run this in console B, which is a different connection. It takes the last stream and writes to the watched key, which breaks console A's watch at once. Any write to the key breaks it, even one that stores the same value.

```bash
DECR ds:account:42:streams-left
```

![What console B's DECR does: Console B writes the watched key: the counter hits 0 and A's watch is broken](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-14.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

[Watch console B's DECR in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=14)

</details>

5. Back in console A, run the transaction:

Console A's `EXEC` finds its watch broken, so it runs nothing and replies `(nil)`. That is not an error and not a failed command: it means the transaction was not applied, and the application should go back to the read and try again.

```bash
EXEC
```

![What EXEC does: EXEC returns nil: the watch was broken, so neither queued command ran](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-15.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(nil)
```

[Watch EXEC in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/optimistic-locking&step=15)

</details>

Shows that only the TV is streaming, because the phone's `SADD` was in the dropped queue. A retry would now read 0 and refuse the phone.

```bash
SMEMBERS ds:account:42:devices
```

![What SMEMBERS does: Only the TV is streaming: the phone's SADD was never run](/static/diagrams/lessons/01-data-structures/optimistic-locking/step-16.svg)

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
