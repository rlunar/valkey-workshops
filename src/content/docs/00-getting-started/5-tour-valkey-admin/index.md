---
title: 5. Tour Valkey Admin
sidebar:
  order: 150
---

## Outcome

You can find a key, its type and its memory, check the server's memory, and look for slow commands, in Valkey Admin and with the matching commands.

**Time:** 8 minutes

## Real-life use case

"Which keys use the memory?" and "what made the app slow at 3 a.m.?" are the two most common Valkey questions on call. The answers come from the same few commands every time: `INFO`, `SCAN`, `MEMORY USAGE`, and the command log. Valkey Admin runs them for you and draws the results.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/00-getting-started/tour-valkey-admin" title="Each Valkey Admin page shows what a Valkey command returns: INFO for the dashboard, SCAN and TYPE for the key browser, COMMANDLOG for activity" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/00-getting-started/tour-valkey-admin">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    admin["Valkey Admin"]
    dash[["Dashboard<br/>INFO"]]
    keys[["Key Browser<br/>SCAN · TYPE"]]
    act[["Activity<br/>COMMANDLOG"]]
    valkey[("valkey-bundle<br/>127.0.0.1:16379")]
    admin --> dash
    admin --> keys
    admin --> act
    dash --> valkey
    keys --> valkey
    act --> valkey
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin, open the **Workshop** connection. The **Dashboard** shows memory, clients, and commands per second from `INFO`.

<img src="/static/img/en/00-getting-started/browser-tools/valkey-admin-dashboard.png" alt="Valkey Admin dashboard with memory, clients and throughput charts for the workshop server" width="800" loading="lazy" decoding="async" />

Choose **Send Command** (the `>_` icon) to run the commands below.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/00-getting-started/tour-valkey-admin.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/00-getting-started/tour-valkey-admin.mp4). Recorded with rrweb on the workshop instance.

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

2. Check the server's memory:

```bash
INFO memory
```

![What INFO memory does: INFO memory: a few megabytes used, and noeviction refuses writes when memory is full](/static/diagrams/lessons/00-getting-started/tour-valkey-admin-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
# Memory
used_memory:…
used_memory_human:6.13M
…
maxmemory_policy:noeviction
…
```

<video class="vk-video" src="/static/recordings/lessons/00-getting-started/tour-valkey-admin/01.mp4" aria-label="Valkey Admin sending INFO memory and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch INFO memory in Valkey Admin as a video (MP4)](/static/recordings/lessons/00-getting-started/tour-valkey-admin/01.mp4)

</details>

`used_memory_human` is a few megabytes, and `noeviction` means Valkey returns an error instead of deleting keys when memory is full.

3. Find your key, its type and how much memory it uses. In Valkey Admin, choose **Key Browser** (the key icon) and select `greeting`; the commands below return the same information.

<img src="/static/img/en/00-getting-started/browser-tools/valkey-admin-key-browser.png" alt="Valkey Admin key browser listing the greeting key with its type, size and value" width="800" loading="lazy" decoding="async" />

```bash
DBSIZE
```

![What DBSIZE does: DBSIZE counts the keys in the database](/static/diagrams/lessons/00-getting-started/tour-valkey-admin-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/00-getting-started/tour-valkey-admin/02.mp4" aria-label="Valkey Admin sending DBSIZE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch DBSIZE in Valkey Admin as a video (MP4)](/static/recordings/lessons/00-getting-started/tour-valkey-admin/02.mp4)

</details>

```bash
SCAN 0
```

![What SCAN does: SCAN walks the keyspace from cursor 0; cursor 0 in the reply means the walk is done](/static/diagrams/lessons/00-getting-started/tour-valkey-admin-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "greeting"
```

<video class="vk-video" src="/static/recordings/lessons/00-getting-started/tour-valkey-admin/03.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/00-getting-started/tour-valkey-admin/03.mp4)

</details>

```bash
MEMORY USAGE greeting
```

![What MEMORY USAGE does: MEMORY USAGE: the key, its value and their overhead take 40 bytes](/static/diagrams/lessons/00-getting-started/tour-valkey-admin-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 40
```

<video class="vk-video" src="/static/recordings/lessons/00-getting-started/tour-valkey-admin/04.mp4" aria-label="Valkey Admin sending MEMORY USAGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch MEMORY USAGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/00-getting-started/tour-valkey-admin/04.mp4)

</details>

```bash
OBJECT ENCODING greeting
```

![What OBJECT ENCODING does: OBJECT ENCODING: a short string is stored as embstr, in one allocation with its header](/static/diagrams/lessons/00-getting-started/tour-valkey-admin-commands/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"embstr"
```

<video class="vk-video" src="/static/recordings/lessons/00-getting-started/tour-valkey-admin/05.mp4" aria-label="Valkey Admin sending OBJECT ENCODING and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch OBJECT ENCODING in Valkey Admin as a video (MP4)](/static/recordings/lessons/00-getting-started/tour-valkey-admin/05.mp4)

</details>

Your `DBSIZE` and `SCAN` replies list more keys if you ran other modules first.

4. Look for slow and large commands. In Valkey Admin, choose **Activity** (the pulse icon): **Hot Keys** and **Big Keys** need **Start Monitor**; **Command Logs** lists slow commands and large requests and replies.

<img src="/static/img/en/00-getting-started/browser-tools/valkey-admin-activity.png" alt="Valkey Admin Activity page with the Hot Keys, Big Keys and Command Logs tabs" width="800" loading="lazy" decoding="async" />

```bash
CONFIG GET commandlog-execution-slower-than
```

![What CONFIG GET does: Commands slower than 10,000 microseconds (10 ms) go into the slow command log](/static/diagrams/lessons/00-getting-started/tour-valkey-admin-commands/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "commandlog-execution-slower-than"
2) "10000"
```

<video class="vk-video" src="/static/recordings/lessons/00-getting-started/tour-valkey-admin/06.mp4" aria-label="Valkey Admin sending CONFIG GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/00-getting-started/tour-valkey-admin/06.mp4)

</details>

```bash
COMMANDLOG LEN slow
```

![What COMMANDLOG LEN does: The slow command log is empty: nothing has taken 10 ms yet](/static/diagrams/lessons/00-getting-started/tour-valkey-admin-commands/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/00-getting-started/tour-valkey-admin/07.mp4" aria-label="Valkey Admin sending COMMANDLOG LEN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch COMMANDLOG LEN in Valkey Admin as a video (MP4)](/static/recordings/lessons/00-getting-started/tour-valkey-admin/07.mp4)

</details>

`COMMANDLOG LEN slow` returns `0` because no command has been slow yet. Valkey Admin shows a reply of `0` as an empty response.

## Check

No command has taken longer than 10,000 microseconds (10 ms) yet:

```bash
COMMANDLOG GET 10 slow
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(empty array)
```

<video class="vk-video" src="/static/recordings/lessons/00-getting-started/tour-valkey-admin/08.mp4" aria-label="Valkey Admin sending COMMANDLOG GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch COMMANDLOG GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/00-getting-started/tour-valkey-admin/08.mp4)

</details>

Type `exit` when you are done in the CLI.

## Why it works

`SCAN` walks the keyspace a few keys at a time with a cursor, so it never blocks the server the way `KEYS *` can. `MEMORY USAGE` counts the key, the value, and the bookkeeping around them: the 13-byte value needs 40 bytes. Valkey 8.1 replaced the slow log with `COMMANDLOG`, which also records large requests and large replies.

## Next

[6. Query PostgreSQL](../6-query-postgresql/)
