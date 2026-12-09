---
title: 4. Sign out everywhere
sidebar:
  order: 740
---

## Outcome

You can list a user's sessions on every device, sign out one device, and sign out all of them in one atomic step.

**Time:** 8 minutes

## Real-life use case

After a password change, a bank or a streaming service signs the user out on every device. That needs an index from the user to their sessions: a set of session ids per user.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/06-sessions/sign-out-everywhere" title="A set per user lists the session ids; signing out one device removes one id, signing out everywhere deletes every session and the set" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/06-sessions/sign-out-everywhere">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["HSET web:sess:{42}:b912 user_id 42 device phone<br/>→ (integer) 2"]
    s2["EXPIRE web:sess:{42}:b912 1800<br/>→ (integer) 1"]
    s3["HSET web:sess:{42}:c4d0 user_id 42 device tablet<br/>→ (integer) 2"]
    s4["EXPIRE web:sess:{42}:c4d0 1800<br/>→ (integer) 1"]
    s5["SADD web:user:{42}:sessions a7f3 b912 c4d0<br/>→ (integer) 3"]
    s6["SMEMBERS web:user:{42}:sessions<br/>→ 3 items"]
    s7["UNLINK web:sess:{42}:b912<br/>→ (integer) 1"]
    s8["SREM web:user:{42}:sessions b912<br/>→ (integer) 1"]
    s9["EVAL 'local ids = server.call('SMEMBERS', KEYS[1]) for _, id in ipairs(ids) do server.call('UNLINK', 'web:sess:{42}:' .. id) end server.call('UNLINK', KEYS[1]) return #ids' 1 web:user:{42}:sessions<br/>→ (integer) 2"]
    s10["EXISTS web:sess:{42}:a7f3 web:sess:{42}:c4d0 web:user:{42}:sessions<br/>→ (integer) 0"]
    s11["UNLINK web:sess:{42}:json<br/>→ (integer) 1"]
    s12["CLUSTER KEYSLOT web:user:{42}:sessions<br/>→ (integer) 8000"]
    s13["CLUSTER KEYSLOT web:sess:{42}:a7f3<br/>→ (integer) 8000"]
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
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/06-sessions/sign-out-everywhere-sequence" title="One script deletes every session of user 42 and the index, atomically" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/06-sessions/sign-out-everywhere-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant user as User 42
    participant app as Web app
    participant valkey as valkey-cache
    user->>app: change password
    app->>valkey: EVAL … 1 web:user:{42}:sessions
    valkey-->>app: (integer) 2
    valkey->>valkey: a7f3, c4d0 and the set deleted
    user->>app: request from the tablet
```

</details>

## Do it

1. Open a console on the Cache connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Cache** connection and choose **Send Command** (the `>_` icon). If you have not added it yet (lesson 1 of [Caching](../../05-caching/) does), choose **Add Connection** with alias `Cache`, host `127.0.0.1`, port `6379`, user `default` and the password from [Connect to Valkey](../../00-getting-started/4-connect-to-valkey/).

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sign-out-everywhere.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/06-sessions/sign-out-everywhere.mp4). Recorded with rrweb on the workshop instance.

</details>

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
docker exec -it valkey-cache sh -c 'VALKEYCLI_AUTH="$VALKEY_PASSWORD" exec valkey-cli'
```

<details class="vk-expand"><summary>Expected response</summary>

```text
127.0.0.1:6379>
```

</details>

This is the cache server, `valkey-cache` on `127.0.0.1:6379`, not the Valkey Bundle of other modules. Paste one command at a time at the prompt. Keep this terminal open and run `uv` commands in a second one (**Terminal** → **New Terminal** in code-server).

</div>

</div>

2. Sign user 42 in on two more devices:

```bash
HSET web:sess:{42}:b912 user_id 42 device phone
```

![What HSET does: A session on the phone](/static/diagrams/lessons/06-sessions/sign-out-everywhere/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sign-out-everywhere/01.mp4" aria-label="Valkey Admin sending HSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sign-out-everywhere/01.mp4)

[Watch HSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sign-out-everywhere&step=1)

</details>

```bash
EXPIRE web:sess:{42}:b912 1800
```

![What EXPIRE does: Same 30-minute idle timeout](/static/diagrams/lessons/06-sessions/sign-out-everywhere/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sign-out-everywhere/02.mp4" aria-label="Valkey Admin sending EXPIRE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXPIRE in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sign-out-everywhere/02.mp4)

[Watch EXPIRE in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sign-out-everywhere&step=2)

</details>

```bash
HSET web:sess:{42}:c4d0 user_id 42 device tablet
```

![What HSET does: And on the tablet](/static/diagrams/lessons/06-sessions/sign-out-everywhere/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sign-out-everywhere/03.mp4" aria-label="Valkey Admin sending HSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sign-out-everywhere/03.mp4)

[Watch HSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sign-out-everywhere&step=3)

</details>

```bash
EXPIRE web:sess:{42}:c4d0 1800
```

![What EXPIRE does: Same timeout](/static/diagrams/lessons/06-sessions/sign-out-everywhere/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sign-out-everywhere/04.mp4" aria-label="Valkey Admin sending EXPIRE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXPIRE in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sign-out-everywhere/04.mp4)

[Watch EXPIRE in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sign-out-everywhere&step=4)

</details>

3. Index the sessions per user. The app adds the id at sign-in and removes it at sign-out:

```bash
SADD web:user:{42}:sessions a7f3 b912 c4d0
```

![What SADD does: Three active sessions for user 42](/static/diagrams/lessons/06-sessions/sign-out-everywhere/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sign-out-everywhere/05.mp4" aria-label="Valkey Admin sending SADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sign-out-everywhere/05.mp4)

[Watch SADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sign-out-everywhere&step=5)

</details>

```bash
SMEMBERS web:user:{42}:sessions
```

![What SMEMBERS does: What a "your devices" page lists](/static/diagrams/lessons/06-sessions/sign-out-everywhere/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "a7f3"
2) "b912"
3) "c4d0"
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sign-out-everywhere/06.mp4" aria-label="Valkey Admin sending SMEMBERS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SMEMBERS in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sign-out-everywhere/06.mp4)

[Watch SMEMBERS in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sign-out-everywhere&step=6)

</details>

4. Sign out the phone only: delete its session and remove it from the index:

```bash
UNLINK web:sess:{42}:b912
```

![What UNLINK does: The phone's session is gone](/static/diagrams/lessons/06-sessions/sign-out-everywhere/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sign-out-everywhere/07.mp4" aria-label="Valkey Admin sending UNLINK and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch UNLINK in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sign-out-everywhere/07.mp4)

[Watch UNLINK in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sign-out-everywhere&step=7)

</details>

```bash
SREM web:user:{42}:sessions b912
```

![What SREM does: And no longer listed](/static/diagrams/lessons/06-sessions/sign-out-everywhere/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sign-out-everywhere/08.mp4" aria-label="Valkey Admin sending SREM and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SREM in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sign-out-everywhere/08.mp4)

[Watch SREM in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sign-out-everywhere&step=8)

</details>

5. Sign out everywhere. The script reads the set, deletes each session and then the set, and Valkey runs it without interleaving other commands:

```bash
EVAL "local ids = server.call('SMEMBERS', KEYS[1]) for _, id in ipairs(ids) do server.call('UNLINK', 'web:sess:{42}:' .. id) end server.call('UNLINK', KEYS[1]) return #ids" 1 web:user:{42}:sessions
```

![What EVAL does: Two sessions deleted, plus the index](/static/diagrams/lessons/06-sessions/sign-out-everywhere/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sign-out-everywhere/09.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sign-out-everywhere/09.mp4)

[Watch EVAL in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sign-out-everywhere&step=9)

</details>

```bash
EXISTS web:sess:{42}:a7f3 web:sess:{42}:c4d0 web:user:{42}:sessions
```

![What EXISTS does: None of them exists any more](/static/diagrams/lessons/06-sessions/sign-out-everywhere/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sign-out-everywhere/10.mp4" aria-label="Valkey Admin sending EXISTS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXISTS in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sign-out-everywhere/10.mp4)

[Watch EXISTS in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sign-out-everywhere&step=10)

</details>

```bash
UNLINK web:sess:{42}:json
```

![What UNLINK does: Delete the string session from lesson 2 too](/static/diagrams/lessons/06-sessions/sign-out-everywhere/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sign-out-everywhere/11.mp4" aria-label="Valkey Admin sending UNLINK and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch UNLINK in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sign-out-everywhere/11.mp4)

[Watch UNLINK in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sign-out-everywhere&step=11)

</details>

6. See why the keys share `{42}`. In a Valkey cluster a script may only touch keys in one slot; the hash tag puts every key of user 42 in the same slot:

```bash
CLUSTER KEYSLOT web:user:{42}:sessions
```

![What CLUSTER KEYSLOT does: The index's slot](/static/diagrams/lessons/06-sessions/sign-out-everywhere/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 8000
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sign-out-everywhere/12.mp4" aria-label="Valkey Admin sending CLUSTER KEYSLOT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CLUSTER KEYSLOT in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sign-out-everywhere/12.mp4)

[Watch CLUSTER KEYSLOT in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sign-out-everywhere&step=12)

</details>

```bash
CLUSTER KEYSLOT web:sess:{42}:a7f3
```

![What CLUSTER KEYSLOT does: The same slot as every session of user 42](/static/diagrams/lessons/06-sessions/sign-out-everywhere/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 8000
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sign-out-everywhere/13.mp4" aria-label="Valkey Admin sending CLUSTER KEYSLOT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CLUSTER KEYSLOT in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sign-out-everywhere/13.mp4)

[Watch CLUSTER KEYSLOT in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sign-out-everywhere&step=13)

</details>

## Check

User 42 has no sessions left:

```bash
SCARD web:user:{42}:sessions
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sign-out-everywhere/14.mp4" aria-label="Valkey Admin sending SCARD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCARD in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sign-out-everywhere/14.mp4)

</details>

## Why it works

The set is a secondary index, and like any index it can go stale: a session that expired on its own leaves its id in the set. Remove such ids when you read the set (check each with `EXISTS`), or give the set the same TTL as the newest session. The script declares only the set in `KEYS` and builds the session key names inside; that is safe here because the hash tag keeps them in the set's slot, and a cluster would reject the script otherwise.

## Next

[5. A Flask session backend](../5-flask-session-backend/)
