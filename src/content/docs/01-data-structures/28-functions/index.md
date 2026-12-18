---
title: 28. Functions
sidebar:
  order: 480
---

## Outcome

You can store a library of named Lua functions in Valkey, call them with `FCALL`, run read-only ones with `FCALL_RO`, and delete the library.

**Time:** 8 minutes

## Real-life use case

Scripts live in the client: every service that wants the "start a stream" rule ships its own copy. A function library is loaded into Valkey once, kept with the data (replicas and persistence included), and called by name, so every service uses the same version of the rule.

<!-- flix:start -->
**In Valkey Flix.** The same logic stored as a named function, so every app server calls it by name. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-28" title="Valkey Flix after lesson 28: the app reads 9 kinds of data structure from Valkey; this lesson adds ds:account:42:streams-left to the atomic · scripts" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-28">Open the animated diagram on its own page</a></figcaption></figure>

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

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions" title="The ds library with two functions; FCALL starts streams until none is left" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["FUNCTION LOAD REPLACE  (the file ds_functions.lua)<br/>→ 'ds'"]
    s2["FUNCTION LIST LIBRARYNAME ds<br/>→ 1) 1) 'library_name'"]
    s3["SET ds:account:42:streams-left 2<br/>→ OK"]
    s4["DEL ds:account:42:devices<br/>→ (integer) 1"]
    s5["FCALL ds_start_stream 2 ds:account:42:streams-left ds:account:42:devices tv<br/>→ (integer) 1"]
    s6["FCALL_RO ds_streams_left 1 ds:account:42:streams-left<br/>→ (integer) 1"]
    s7["FCALL_RO ds_start_stream 2 ds:account:42:streams-left ds:account:42:devices phone<br/>→ (error) ERR Can not execute a script with write flag using *_ro command."]
    s8["FCALL ds_start_stream 2 ds:account:42:streams-left ds:account:42:devices phone<br/>→ (integer) 1"]
    s9["FCALL ds_start_stream 2 ds:account:42:streams-left ds:account:42:devices laptop<br/>→ (integer) 0"]
    s10["FUNCTION DELETE ds<br/>→ OK"]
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

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions-sequence" title="A script is sent by every client on every call; a function is loaded into Valkey once and kept with the data, so clients only send its name and arguments" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant a as service A
    participant valkey as Valkey
    participant b as service B
    Note over a,b: A script lives in each client
    a->>valkey: EVAL "<40-line script>" 2 …
    valkey-->>a: (integer) 1
    b->>valkey: EVAL "<same 40 lines>" 2 …
    valkey-->>b: (integer) 1
    Note over a,b: A function is loaded once, called by name
    a->>valkey: FUNCTION LOAD "#35;!lua name=ds …"
    valkey-->>a: "ds"
    Note over valkey: library ds kept with the data
    a->>valkey: FCALL ds_start_stream 2 …left …devices tv
    valkey-->>a: (integer) 1
    b->>valkey: FCALL ds_start_stream 2 …left …devices phone
    valkey-->>b: (integer) 1
    Note over valkey: one round trip, nothing in between
```

</details>

## Do it

<!-- cli-only: FUNCTION LOAD needs a multi-line library, which Valkey Admin cannot send, so it is loaded from a file in the terminal -->

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/functions.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/functions.mp4). Recorded with rrweb on the workshop instance.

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

2. A library needs several lines, so you load it from a file. In a code-server terminal (not in `valkey-cli`), write the file:

Writes the library to a file in your home directory. This is plain Lua text and does not touch Valkey yet. The first line, `#!lua name=ds`, names the engine and the library. It defines `ds_start_stream`, the check-and-start logic from [lesson 27](../27-lua-scripts/), and `ds_streams_left`, which only reads and is registered with the `no-writes` flag.

```bash
cat > ~/workshop/ds_functions.lua <<'LUA'
#!lua name=ds

-- Start a stream on a device if the account has a stream left.
local function start_stream(keys, args)
  local left = tonumber(server.call('GET', keys[1]) or '0')
  if left <= 0 then return 0 end
  server.call('DECR', keys[1])
  server.call('SADD', keys[2], args[1])
  return 1
end

-- Read how many streams are left. Never writes, so FCALL_RO can run it.
local function streams_left(keys)
  return tonumber(server.call('GET', keys[1]) or '0')
end

server.register_function('ds_start_stream', start_stream)
server.register_function{function_name = 'ds_streams_left', callback = streams_left, flags = {'no-writes'}}
LUA
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(no output)
```

</details>

3. Load the library into Valkey. `-x` sends the file as the last argument; Valkey Admin cannot send a multi-line value, so this step runs in the terminal for everyone:

Sends the file as the last argument of `FUNCTION LOAD`. Valkey compiles the library, stores it and replies with its name, `ds`. `REPLACE` overwrites a library of the same name, so the step can be repeated after an edit; without it, loading an existing name fails. After this the file is no longer needed for calls.

```bash
docker exec -i valkey-bundle sh -c 'VALKEYCLI_AUTH="$VALKEY_PASSWORD" exec valkey-cli -x FUNCTION LOAD REPLACE' < ~/workshop/ds_functions.lua
```

<details class="vk-expand"><summary>Expected response</summary>

```text
"ds"
```

</details>

4. Open a console on the Workshop connection (Valkey Admin's Send Command, or the CLI command from lesson 1) and list the library:

Lists the stored library with its engine and function names. Look for `no-writes` on `ds_streams_left`: that flag is what allows `FCALL_RO` to run it. The reply here is shortened with `…`.

```bash
FUNCTION LIST LIBRARYNAME ds
```

![What FUNCTION does: Two functions; only ds_streams_left carries no-writes, so only it can run with FCALL_RO](/static/diagrams/lessons/01-data-structures/functions/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "library_name"
   2) "ds"
   3) "engine"
   4) "LUA"
   5) "functions"
   6) 1) 1) "name"
         2) "ds_start_stream" …
      2) 1) "name"
         2) "ds_streams_left" …
         6) 1) no-writes
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/functions/01.mp4" aria-label="Valkey Admin sending FUNCTION and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FUNCTION in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/functions/01.mp4)

[Watch FUNCTION in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions&step=2)

</details>

5. Call the functions by name:

Resets the counter to two streams, as in [lesson 27](../27-lua-scripts/).

```bash
SET ds:account:42:streams-left 2
```

![What SET does: Two streams allowed: the counter the functions use](/static/diagrams/lessons/01-data-structures/functions/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/functions/02.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/functions/02.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions&step=3)

</details>

Empties the devices set. The reply is `1` if the set held a device from the earlier lesson.

```bash
DEL ds:account:42:devices
```

![What DEL does: DEL empties the devices set; 1 means it held a device from last time](/static/diagrams/lessons/01-data-structures/functions/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/functions/03.mp4" aria-label="Valkey Admin sending DEL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch DEL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/functions/03.mp4)

[Watch DEL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions&step=4)

</details>

Runs the stored function by name, so no code travels with the call. The `2` counts the key names that follow, as in `EVAL`, and `tv` is the argument. Two streams are left, so the TV starts and the counter drops to 1.

```bash
FCALL ds_start_stream 2 ds:account:42:streams-left ds:account:42:devices tv
```

![What FCALL does: FCALL runs ds_start_stream by name: tv starts, 1 stream left](/static/diagrams/lessons/01-data-structures/functions/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/functions/04.mp4" aria-label="Valkey Admin sending FCALL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FCALL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/functions/04.mp4)

[Watch FCALL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions&step=5)

</details>

Calls the read-only function. It returns the counter, 1, and cannot write. Because it carries `no-writes`, a replica may run it too.

```bash
FCALL_RO ds_streams_left 1 ds:account:42:streams-left
```

![What FCALL_RO does: FCALL_RO runs the no-writes function: it reads the counter, 1](/static/diagrams/lessons/01-data-structures/functions/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/functions/05.mp4" aria-label="Valkey Admin sending FCALL_RO and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FCALL_RO in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/functions/05.mp4)

[Watch FCALL_RO in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions&step=6)

</details>

Tries the read-only call on the function that writes. Valkey refuses before running anything, because `ds_start_stream` was registered without `no-writes`. Nothing changed: the counter is still 1.

```bash
FCALL_RO ds_start_stream 2 ds:account:42:streams-left ds:account:42:devices phone
```

![What FCALL_RO does: FCALL_RO refuses ds_start_stream: it may write, so nothing runs](/static/diagrams/lessons/01-data-structures/functions/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(error) ERR Can not execute a script with write flag using *_ro command.
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/functions/06.mp4" aria-label="Valkey Admin sending FCALL_RO and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FCALL_RO in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/functions/06.mp4)

[Watch FCALL_RO in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions&step=7)

</details>

The same call with `FCALL`, which allows writes. One stream is left, so the phone starts and the counter reaches 0.

```bash
FCALL ds_start_stream 2 ds:account:42:streams-left ds:account:42:devices phone
```

![What FCALL does: FCALL lets ds_start_stream write: the phone starts and the counter reaches 0](/static/diagrams/lessons/01-data-structures/functions/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/functions/07.mp4" aria-label="Valkey Admin sending FCALL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FCALL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/functions/07.mp4)

[Watch FCALL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions&step=8)

</details>

No stream is left, so the function returns `0` and writes nothing, as the script did in [lesson 27](../27-lua-scripts/).

```bash
FCALL ds_start_stream 2 ds:account:42:streams-left ds:account:42:devices laptop
```

![What FCALL does: No stream left: the function returns 0 and writes nothing](/static/diagrams/lessons/01-data-structures/functions/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/functions/08.mp4" aria-label="Valkey Admin sending FCALL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FCALL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/functions/08.mp4)

[Watch FCALL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions&step=9)

</details>

6. Delete the library:

Removes the library and both of its functions from Valkey. The file stays on disk, so `FUNCTION LOAD` can bring them back.

```bash
FUNCTION DELETE ds
```

![What FUNCTION does: FUNCTION DELETE removes the library and both functions](/static/diagrams/lessons/01-data-structures/functions/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/functions/09.mp4" aria-label="Valkey Admin sending FUNCTION and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FUNCTION in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/functions/09.mp4)

[Watch FUNCTION in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions&step=10)

</details>

## Check

The function no longer exists:

```bash
FCALL ds_streams_left 1 ds:account:42:streams-left
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(error) ERR Function not found
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/functions/10.mp4" aria-label="Valkey Admin sending FCALL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FCALL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/functions/10.mp4)

</details>

## Why it works

`FUNCTION LOAD` compiles the library and stores it with the data, so it is replicated, saved in RDB and AOF files, and still there after a restart; clients call functions by name and never send code. The first line names the engine and the library (`#!lua name=ds`), and `server.register_function` publishes each function. Flags describe what a function may do: `no-writes` lets `FCALL_RO` run it, also on replicas. Like a script, a function runs as one command with nothing in between.

## Next

[29. Batch commands and clean up](../29-batch-commands/)
