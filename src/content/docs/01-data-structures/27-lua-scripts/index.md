---
title: 27. Lua scripts
sidebar:
  order: 470
---

## Outcome

You can run a check-and-write as one Lua script on the server with `EVAL`, pass it keys and arguments, and call it by its SHA1 digest with `EVALSHA`.

**Time:** 8 minutes

## Real-life use case

The "one more stream?" check from the last lesson needs a read, a decision and two writes. As a script, it runs on the server in one round trip and nothing else runs in between, so there is no conflict and no retry. Rate limiters, inventory holds and idempotent updates are written the same way.

<!-- flix:start -->
**In Valkey Flix.** The same check-and-decrement as one Lua script on the server, so it needs one round trip and no retry. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-27" title="Valkey Flix after lesson 27: the app reads 9 kinds of data structure from Valkey; this lesson adds ds:account:42:streams-left to the atomic · scripts" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-27">Open the animated diagram on its own page</a></figcaption></figure>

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

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lua-scripts" title="The script checks streams-left, decrements it and adds the device in one step; the third device is refused" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lua-scripts">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["SET ds:account:42:streams-left 2<br/>→ OK"]
    s2["DEL ds:account:42:devices<br/>→ (integer) 1"]
    s3["EVAL 'return {KEYS[1], ARGV[1], ARGV[2]}' 1 ds:k a b<br/>→ 1) 'ds:k'"]
    s4["EVAL 'local left = tonumber(server.call('GET', KEYS[1]) or '0') if left <= 0 then return 0 end server.call('DECR', KEYS[1]) server.call('SADD', KEYS[2], ARGV[1]) return 1' 2 ds:account:42:streams-left ds:account:42:devices tv<br/>→ (integer) 1"]
    s5["EVAL 'local left = tonumber(server.call('GET', KEYS[1]) or '0') if left <= 0 then return 0 end server.call('DECR', KEYS[1]) server.call('SADD', KEYS[2], ARGV[1]) return 1' 2 ds:account:42:streams-left ds:account:42:devices phone<br/>→ (integer) 1"]
    s6["EVAL 'local left = tonumber(server.call('GET', KEYS[1]) or '0') if left <= 0 then return 0 end server.call('DECR', KEYS[1]) server.call('SADD', KEYS[2], ARGV[1]) return 1' 2 ds:account:42:streams-left ds:account:42:devices laptop<br/>→ (integer) 0"]
    s7["SCRIPT LOAD 'local left = tonumber(server.call('GET', KEYS[1]) or '0') if left <= 0 then return 0 end server.call('DECR', KEYS[1]) server.call('SADD', KEYS[2], ARGV[1]) return 1'<br/>→ 'af9379b8543978edbcabec62e9e5f34f36902307'"]
    s8["SET ds:account:42:streams-left 1<br/>→ OK"]
    s9["DEL ds:account:42:devices<br/>→ (integer) 1"]
    s10["EVALSHA af9379b8543978edbcabec62e9e5f34f36902307 2 ds:account:42:streams-left ds:account:42:devices tv<br/>→ (integer) 1"]
    s11["EVALSHA 0000000000000000000000000000000000000000 0<br/>→ (error) NOSCRIPT No matching script."]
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
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lua-scripts-sequence" title="Without a script the client makes three round trips and another client can take the last stream in between; EVAL runs the whole check-and-write on the server in one round trip, with nothing in between" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lua-scripts-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant w1 as worker A
    participant valkey as Valkey
    participant w2 as worker B
    Note over w1,w2: Without a script: 3 round trips, and a race
    w1->>valkey: GET ds:account:42:streams-left
    valkey-->>w1: "1"
    w2->>valkey: DECR ds:account:42:streams-left
    valkey-->>w2: (integer) 0
    Note over valkey: now 0 left
    w1->>valkey: DECR ds:account:42:streams-left
    valkey-->>w1: (integer) -1
    w1->>valkey: SADD ds:account:42:devices phone
    valkey-->>w1: (integer) 1
    Note over w1,w2: With EVAL: 1 round trip, atomic
    w1->>valkey: EVAL "if left>0 then DECR, SADD end" 2 …left …devices phone
    valkey-->>w1: (integer) 1
    valkey->>valkey: runs as one command
    Note over valkey: no other command in between
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lua-scripts.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/lua-scripts.mp4). Recorded with rrweb on the workshop instance.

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

2. Reset the account to two streams:

Resets the counter to two streams, the same starting point as [lesson 26](../26-optimistic-locking/). The script below reads and writes this key.

```bash
SET ds:account:42:streams-left 2
```

![What SET does: Two streams allowed: the counter the script will check and decrement](/static/diagrams/lessons/01-data-structures/lua-scripts/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lua-scripts/01.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lua-scripts/01.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lua-scripts&step=1)

</details>

Empties the devices set. The reply is the number of keys removed: `1` if the TV was left in it from the last lesson, `0` otherwise.

```bash
DEL ds:account:42:devices
```

![What DEL does: DEL empties the devices set; 1 means it held the TV from last time](/static/diagrams/lessons/01-data-structures/lua-scripts/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lua-scripts/02.mp4" aria-label="Valkey Admin sending DEL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch DEL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lua-scripts/02.mp4)

[Watch DEL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lua-scripts&step=2)

</details>

3. See how a script receives its input. `1` is the number of key names; the rest are arguments:

Shows how a script receives its input. The `1` says that one argument after it is a key name; that one goes into `KEYS` and the remaining ones into `ARGV`. The script returns them as a Lua table, which comes back as an array. Declaring key names apart from other arguments is what lets a cluster route a script to the right node.

```bash
EVAL "return {KEYS[1], ARGV[1], ARGV[2]}" 1 ds:k a b
```

![What EVAL does: KEYS gets the key name, ARGV the rest: the script's whole input](/static/diagrams/lessons/01-data-structures/lua-scripts/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "ds:k"
2) "a"
3) "b"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lua-scripts/03.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lua-scripts/03.mp4)

[Watch EVAL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lua-scripts&step=3)

</details>

4. Run the check-and-start script for three devices. It returns 1 if the device started and 0 if no stream was left:

Reads the counter, returns `0` when no stream is left, and otherwise decrements it and adds the device, all as one server command, so nothing can change the counter between the read and the writes. The `or '0'` covers a missing key, because `GET` on a missing key gives `false` in Lua. Reply `1`: the TV started.

```bash
EVAL "local left = tonumber(server.call('GET', KEYS[1]) or '0') if left <= 0 then return 0 end server.call('DECR', KEYS[1]) server.call('SADD', KEYS[2], ARGV[1]) return 1" 2 ds:account:42:streams-left ds:account:42:devices tv
```

![What EVAL for tv does: Two streams left: the script decrements and adds tv as one command](/static/diagrams/lessons/01-data-structures/lua-scripts/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lua-scripts/04.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lua-scripts/04.mp4)

[Watch EVAL for tv in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lua-scripts&step=4)

</details>

The same script with another device. One stream is left, so the phone starts and the counter reaches 0. Compare with [lesson 26](../26-optimistic-locking/): no `WATCH`, no `EXEC` that can fail, no retry.

```bash
EVAL "local left = tonumber(server.call('GET', KEYS[1]) or '0') if left <= 0 then return 0 end server.call('DECR', KEYS[1]) server.call('SADD', KEYS[2], ARGV[1]) return 1" 2 ds:account:42:streams-left ds:account:42:devices phone
```

![What EVAL for phone does: One stream left: the phone starts and the counter reaches 0](/static/diagrams/lessons/01-data-structures/lua-scripts/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lua-scripts/05.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lua-scripts/05.mp4)

[Watch EVAL for phone in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lua-scripts&step=5)

</details>

No stream is left, so the script returns `0` before it writes anything: the counter stays at 0 and the laptop is not added. A refusal is a normal return value here, not an error.

```bash
EVAL "local left = tonumber(server.call('GET', KEYS[1]) or '0') if left <= 0 then return 0 end server.call('DECR', KEYS[1]) server.call('SADD', KEYS[2], ARGV[1]) return 1" 2 ds:account:42:streams-left ds:account:42:devices laptop
```

![What EVAL for laptop does: No stream left: the script returns 0 and writes nothing](/static/diagrams/lessons/01-data-structures/lua-scripts/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lua-scripts/06.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lua-scripts/06.mp4)

[Watch EVAL for laptop in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lua-scripts&step=6)

</details>

5. Load the script once and call it by its SHA1 digest, so the client sends 40 bytes instead of the whole script:

Caches the script text on the server and returns its SHA1 digest without running it. The digest is a hash of the text, so the same text gives the same digest everywhere. `EVAL` caches the script it runs as well, so this digest would already have worked; `SCRIPT LOAD` makes the caching explicit.

```bash
SCRIPT LOAD "local left = tonumber(server.call('GET', KEYS[1]) or '0') if left <= 0 then return 0 end server.call('DECR', KEYS[1]) server.call('SADD', KEYS[2], ARGV[1]) return 1"
```

![What SCRIPT does: SCRIPT LOAD caches the text and returns its SHA1 without running it](/static/diagrams/lessons/01-data-structures/lua-scripts/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"af9379b8543978edbcabec62e9e5f34f36902307"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lua-scripts/07.mp4" aria-label="Valkey Admin sending SCRIPT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCRIPT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lua-scripts/07.mp4)

[Watch SCRIPT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lua-scripts&step=7)

</details>

Gives the account one stream so the next call has something to do. The script cache is not part of the keyspace, so resetting keys leaves the cached script alone.

```bash
SET ds:account:42:streams-left 1
```

![What SET does: Give the account one stream back so the cached script has work](/static/diagrams/lessons/01-data-structures/lua-scripts/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lua-scripts/08.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lua-scripts/08.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lua-scripts&step=8)

</details>

Empties the devices set again. The reply is `1` because the phone was added in step 4.

```bash
DEL ds:account:42:devices
```

![What DEL does: DEL empties the devices set again](/static/diagrams/lessons/01-data-structures/lua-scripts/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lua-scripts/09.mp4" aria-label="Valkey Admin sending DEL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch DEL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lua-scripts/09.mp4)

[Watch DEL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lua-scripts&step=9)

</details>

Calls the cached script by its digest. The client sends 40 characters instead of the whole script, and the script runs as before: one stream is left, so the TV starts.

```bash
EVALSHA af9379b8543978edbcabec62e9e5f34f36902307 2 ds:account:42:streams-left ds:account:42:devices tv
```

![What EVALSHA does: EVALSHA runs the cached script by digest: the TV starts](/static/diagrams/lessons/01-data-structures/lua-scripts/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lua-scripts/10.mp4" aria-label="Valkey Admin sending EVALSHA and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVALSHA in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lua-scripts/10.mp4)

[Watch EVALSHA in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lua-scripts&step=10)

</details>

A digest that is not in the cache returns `NOSCRIPT` and runs nothing. The cache lives in memory only, so this also happens after a restart, and a client then sends the full text with `EVAL` once.

```bash
EVALSHA 0000000000000000000000000000000000000000 0
```

![What EVALSHA does: An unknown digest returns NOSCRIPT and runs nothing; the client then sends EVAL](/static/diagrams/lessons/01-data-structures/lua-scripts/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(error) NOSCRIPT No matching script.
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lua-scripts/11.mp4" aria-label="Valkey Admin sending EVALSHA and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVALSHA in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lua-scripts/11.mp4)

[Watch EVALSHA in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/lua-scripts&step=11)

</details>

## Check

Only the TV is streaming:

```bash
SMEMBERS ds:account:42:devices
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "tv"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/lua-scripts/12.mp4" aria-label="Valkey Admin sending SMEMBERS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SMEMBERS in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/lua-scripts/12.mp4)

</details>

## Why it works

A script runs inside the server as one command: no other client's command runs until it returns, so the read and the writes cannot interleave, and there is nothing to retry. Pass every key it touches in `KEYS` (a cluster uses them to route the script; they must share a hash slot) and everything else in `ARGV`. Keep scripts short, because the server does nothing else while one runs. Valkey caches scripts in memory only; after a restart, `EVALSHA` returns `NOSCRIPT`, and clients such as GLIDE send the script again. Functions (next lesson) are stored with the data instead.

## Next

[28. Functions](../28-functions/)
