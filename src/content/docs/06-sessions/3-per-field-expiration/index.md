---
title: 3. Per-field expiration for short-lived tokens
sidebar:
  order: 730
---

## Outcome

You can keep a short-lived token or one-time code inside the session hash, with its own TTL, and use it exactly once.

**Time:** 8 minutes

## Real-life use case

A session lives 30 minutes, but a CSRF token should change every 5 and a one-time sign-in code must be valid for 2 minutes and usable once. Hash field expiration (Valkey 9.0) gives each field its own TTL inside the session.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/06-sessions/per-field-expiration" title="HSETEX writes fields with their own TTL; HTTL reads it; HGETDEL reads a one-time code and deletes it" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/06-sessions/per-field-expiration">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["HSETEX web:sess:{42}:a7f3 EX 300 FIELDS 1 csrf_token 9c1e7b<br/>→ (integer) 1"]
    s2["HTTL web:sess:{42}:a7f3 FIELDS 2 csrf_token name<br/>→ 2 items"]
    s3["HGETEX web:sess:{42}:a7f3 EX 300 FIELDS 1 csrf_token<br/>→ 1 items"]
    s4["HSETEX web:sess:{42}:a7f3 EX 120 FIELDS 2 otp 482913 otp_tries 0<br/>→ (integer) 1"]
    s5["HINCRBY web:sess:{42}:a7f3 otp_tries 1<br/>→ (integer) 1"]
    s6["HTTL web:sess:{42}:a7f3 FIELDS 1 otp_tries<br/>→ 1 items"]
    s7["HGETDEL web:sess:{42}:a7f3 FIELDS 1 otp<br/>→ 1 items"]
    s8["HGET web:sess:{42}:a7f3 otp<br/>→ (nil)"]
    s9["HSET web:sess:{42}:a7f3 csrf_token 1f2a3b<br/>→ (integer) 0"]
    s10["HTTL web:sess:{42}:a7f3 FIELDS 1 csrf_token<br/>→ 1 items"]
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

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/06-sessions/per-field-expiration-sequence" title="The one-time code ends after 120 seconds; the session keeps its own 30-minute TTL" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/06-sessions/per-field-expiration-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant app as Web app
    participant valkey as valkey-cache
    Note left of app: t = 0
    app->>valkey: HSETEX web:sess:{42}:a7f3 EX 120 FIELDS 2 otp 482913 otp_tries 0
    valkey-->>app: 1
    Note left of app: t = 30 s
    app->>valkey: HINCRBY web:sess:{42}:a7f3 otp_tries 1
    valkey-->>app: 1
    Note left of app: t = 120 s
    valkey->>valkey: fields otp and otp_tries expire
    Note left of app: t = 121 s
    app->>valkey: HGET web:sess:{42}:a7f3 otp
    valkey-->>app: (nil)
```

</details>

## Do it

1. Open a console on the Cache connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Cache** connection and choose **Send Command** (the `>_` icon). If you have not added it yet (lesson 1 of [Caching](../../05-caching/) does), choose **Add Connection** with alias `Cache`, host `127.0.0.1`, port `6379`, user `default` and the password from [Connect to Valkey](../../00-getting-started/4-connect-to-valkey/).

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/06-sessions/per-field-expiration.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/06-sessions/per-field-expiration.mp4). Recorded with rrweb on the workshop instance.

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

2. Add a CSRF token that lives 5 minutes, inside the session:

```bash
HSETEX web:sess:{42}:a7f3 EX 300 FIELDS 1 csrf_token 9c1e7b
```

![What HSETEX does: The token has its own 300-second TTL](/static/diagrams/lessons/06-sessions/per-field-expiration/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/per-field-expiration/01.mp4" aria-label="Valkey Admin sending HSETEX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSETEX in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/per-field-expiration/01.mp4)

[Watch HSETEX in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/per-field-expiration&step=1)

</details>

```bash
HTTL web:sess:{42}:a7f3 FIELDS 2 csrf_token name
```

![What HTTL does: The token expires in 300 s; name has no field TTL (-1)](/static/diagrams/lessons/06-sessions/per-field-expiration/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 300
2) (integer) -1
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/per-field-expiration/02.mp4" aria-label="Valkey Admin sending HTTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HTTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/per-field-expiration/02.mp4)

[Watch HTTL in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/per-field-expiration&step=2)

</details>

3. Refresh the token's TTL when a form uses it, in the same command as the read:

```bash
HGETEX web:sess:{42}:a7f3 EX 300 FIELDS 1 csrf_token
```

![What HGETEX does: Read the token and give it another 5 minutes](/static/diagrams/lessons/06-sessions/per-field-expiration/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "9c1e7b"
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/per-field-expiration/03.mp4" aria-label="Valkey Admin sending HGETEX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HGETEX in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/per-field-expiration/03.mp4)

[Watch HGETEX in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/per-field-expiration&step=3)

</details>

4. Issue a one-time sign-in code with an attempt counter, valid for 2 minutes:

```bash
HSETEX web:sess:{42}:a7f3 EX 120 FIELDS 2 otp 482913 otp_tries 0
```

![What HSETEX does: Both fields expire in 120 seconds](/static/diagrams/lessons/06-sessions/per-field-expiration/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/per-field-expiration/04.mp4" aria-label="Valkey Admin sending HSETEX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSETEX in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/per-field-expiration/04.mp4)

[Watch HSETEX in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/per-field-expiration&step=4)

</details>

```bash
HINCRBY web:sess:{42}:a7f3 otp_tries 1
```

![What HINCRBY does: A wrong attempt; HINCRBY keeps the field's TTL](/static/diagrams/lessons/06-sessions/per-field-expiration/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/per-field-expiration/05.mp4" aria-label="Valkey Admin sending HINCRBY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HINCRBY in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/per-field-expiration/05.mp4)

[Watch HINCRBY in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/per-field-expiration&step=5)

</details>

```bash
HTTL web:sess:{42}:a7f3 FIELDS 1 otp_tries
```

![What HTTL does: The counter still expires with the code](/static/diagrams/lessons/06-sessions/per-field-expiration/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 120
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/per-field-expiration/06.mp4" aria-label="Valkey Admin sending HTTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HTTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/per-field-expiration/06.mp4)

[Watch HTTL in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/per-field-expiration&step=6)

</details>

5. Use the code once. `HGETDEL` returns the value and deletes the field, so a second use finds nothing:

```bash
HGETDEL web:sess:{42}:a7f3 FIELDS 1 otp
```

![What HGETDEL does: The code is returned and deleted in one step](/static/diagrams/lessons/06-sessions/per-field-expiration/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "482913"
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/per-field-expiration/07.mp4" aria-label="Valkey Admin sending HGETDEL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HGETDEL in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/per-field-expiration/07.mp4)

[Watch HGETDEL in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/per-field-expiration&step=7)

</details>

```bash
HGET web:sess:{42}:a7f3 otp
```

![What HGET does: A second attempt finds nothing](/static/diagrams/lessons/06-sessions/per-field-expiration/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(nil)
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/per-field-expiration/08.mp4" aria-label="Valkey Admin sending HGET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HGET in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/per-field-expiration/08.mp4)

[Watch HGET in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/per-field-expiration&step=8)

</details>

6. Watch out for plain writes. `HSET` on a field replaces the value and drops its TTL, like `SET` on a key:

```bash
HSET web:sess:{42}:a7f3 csrf_token 1f2a3b
```

![What HSET does: A new token value written with HSET](/static/diagrams/lessons/06-sessions/per-field-expiration/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/per-field-expiration/09.mp4" aria-label="Valkey Admin sending HSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/per-field-expiration/09.mp4)

[Watch HSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/per-field-expiration&step=9)

</details>

```bash
HTTL web:sess:{42}:a7f3 FIELDS 1 csrf_token
```

![What HTTL does: -1: the field no longer expires; use HSETEX for expiring fields](/static/diagrams/lessons/06-sessions/per-field-expiration/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) -1
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/per-field-expiration/10.mp4" aria-label="Valkey Admin sending HTTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HTTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/per-field-expiration/10.mp4)

[Watch HTTL in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/per-field-expiration&step=10)

</details>

## Check

Give the token its TTL back:

```bash
HSETEX web:sess:{42}:a7f3 EX 300 FIELDS 1 csrf_token 1f2a3b
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/per-field-expiration/11.mp4" aria-label="Valkey Admin sending HSETEX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSETEX in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/per-field-expiration/11.mp4)

</details>

## Why it works

Per-field TTLs keep everything that belongs to one session in one key, so signing out still deletes one key, and each secret disappears on its own schedule. `HSETEX`, `HGETEX`, `HGETDEL`, `HEXPIRE`, `HTTL` and `HPERSIST` are the field-level versions of `SET … EX`, `GETEX`, `GETDEL`, `EXPIRE`, `TTL` and `PERSIST`. When the last field of a hash expires, the key itself is deleted.

## Next

[4. Sign out everywhere](../4-sign-out-everywhere/)
