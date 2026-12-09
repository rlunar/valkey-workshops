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

```bash
docker exec -i valkey-bundle sh -c 'VALKEYCLI_AUTH="$VALKEY_PASSWORD" exec valkey-cli -x FUNCTION LOAD REPLACE' < ~/workshop/ds_functions.lua
```

<details class="vk-expand"><summary>Expected response</summary>

```text
"ds"
```

</details>

4. Open a console on the Workshop connection (Valkey Admin's Send Command, or the CLI command from lesson 1) and list the library:

```bash
FUNCTION LIST LIBRARYNAME ds
```

![What FUNCTION does: Two functions; ds_streams_left carries the no-writes flag](/static/diagrams/lessons/01-data-structures/functions/step-02.svg)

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

```bash
SET ds:account:42:streams-left 2
```

![What SET does: Two streams allowed](/static/diagrams/lessons/01-data-structures/functions/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/functions/02.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/functions/02.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions&step=3)

</details>

```bash
DEL ds:account:42:devices
```

![What DEL does: No device streaming (0 if the set did not exist)](/static/diagrams/lessons/01-data-structures/functions/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/functions/03.mp4" aria-label="Valkey Admin sending DEL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch DEL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/functions/03.mp4)

[Watch DEL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions&step=4)

</details>

```bash
FCALL ds_start_stream 2 ds:account:42:streams-left ds:account:42:devices tv
```

![What FCALL does: FCALL runs the stored function by name](/static/diagrams/lessons/01-data-structures/functions/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/functions/04.mp4" aria-label="Valkey Admin sending FCALL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FCALL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/functions/04.mp4)

[Watch FCALL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions&step=5)

</details>

```bash
FCALL_RO ds_streams_left 1 ds:account:42:streams-left
```

![What FCALL_RO does: FCALL_RO runs a no-writes function; replicas accept it too](/static/diagrams/lessons/01-data-structures/functions/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/functions/05.mp4" aria-label="Valkey Admin sending FCALL_RO and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FCALL_RO in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/functions/05.mp4)

[Watch FCALL_RO in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions&step=6)

</details>

```bash
FCALL_RO ds_start_stream 2 ds:account:42:streams-left ds:account:42:devices phone
```

![What FCALL_RO does: FCALL_RO refuses a function that may write](/static/diagrams/lessons/01-data-structures/functions/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(error) ERR Can not execute a script with write flag using *_ro command.
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/functions/06.mp4" aria-label="Valkey Admin sending FCALL_RO and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FCALL_RO in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/functions/06.mp4)

[Watch FCALL_RO in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions&step=7)

</details>

```bash
FCALL ds_start_stream 2 ds:account:42:streams-left ds:account:42:devices phone
```

![What FCALL does: With FCALL the phone starts: 0 left](/static/diagrams/lessons/01-data-structures/functions/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/functions/07.mp4" aria-label="Valkey Admin sending FCALL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FCALL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/functions/07.mp4)

[Watch FCALL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions&step=8)

</details>

```bash
FCALL ds_start_stream 2 ds:account:42:streams-left ds:account:42:devices laptop
```

![What FCALL does: No stream left: refused](/static/diagrams/lessons/01-data-structures/functions/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/functions/08.mp4" aria-label="Valkey Admin sending FCALL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FCALL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/functions/08.mp4)

[Watch FCALL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/functions&step=9)

</details>

6. Delete the library:

```bash
FUNCTION DELETE ds
```

![What FUNCTION does: The library and both functions are gone](/static/diagrams/lessons/01-data-structures/functions/step-10.svg)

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
