---
title: 2. Sliding expiration
sidebar:
  order: 720
---

## Outcome

You can keep a session alive while the user is active, never revive a session that already ended, and refresh a string session in one command.

**Time:** 7 minutes

## Real-life use case

Users expect to stay signed in while they click around and to be signed out after 30 minutes of inactivity. That is sliding expiration: every request pushes the expiry 30 minutes into the future.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/06-sessions/sliding-expiration" title="Each request resets the session's TTL to 30 minutes; a session that already expired is not recreated" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/06-sessions/sliding-expiration">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["HGETALL web:sess:{42}:a7f3<br/>→ 1) 'user_id'"]
    s2["EXPIRE web:sess:{42}:a7f3 1800<br/>→ (integer) 1"]
    s3["EXPIRE web:sess:{42}:a7f3 3600 GT<br/>→ (integer) 1"]
    s4["EXPIRE web:sess:{42}:a7f3 600 GT<br/>→ (integer) 0"]
    s5["EXPIRE web:sess:{42}:a7f3 600 LT<br/>→ (integer) 1"]
    s6["TTL web:sess:{42}:a7f3<br/>→ (integer) 600"]
    s7["EXPIRE web:sess:{42}:gone 1800<br/>→ (integer) 0"]
    s8["SET web:sess:{42}:json '{'user_id': 42}' EX 1800<br/>→ OK"]
    s9["GETEX web:sess:{42}:json EX 1800<br/>→ '{'user_id': 42}'"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
    s6 --> s7
    s7 --> s8
    s8 --> s9
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/06-sessions/sliding-expiration-sequence" title="Activity keeps sliding the deadline; 30 minutes without a request end the session" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/06-sessions/sliding-expiration-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant browser as Browser
    participant app as Web app
    participant valkey as valkey-cache
    Note left of browser: t = 0
    browser->>app: GET /flights
    app->>valkey: HGETALL web:sess:{42}:a7f3 + EXPIRE … 1800
    valkey-->>app: fields, 1
    Note left of browser: t = 20 min
    browser->>app: GET /weather
    app->>valkey: HGETALL web:sess:{42}:a7f3 + EXPIRE … 1800
    valkey-->>app: fields, 1
    Note left of browser: t = 50 min
    valkey->>valkey: TTL reaches 0: session deleted
    Note left of browser: t = 51 min
    browser->>app: GET /flights
```

</details>

## Do it

1. Open a console on the Cache connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Cache** connection and choose **Send Command** (the `>_` icon). If you have not added it yet (lesson 1 of [Caching](../../05-caching/) does), choose **Add Connection** with alias `Cache`, host `127.0.0.1`, port `6379`, user `default` and the password from [Connect to Valkey](../../00-getting-started/4-connect-to-valkey/).

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sliding-expiration.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/06-sessions/sliding-expiration.mp4). Recorded with rrweb on the workshop instance.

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

2. Handle a request. The app reads the session and resets its expiry; in code both go in one pipeline, one round trip:

```bash
HGETALL web:sess:{42}:a7f3
```

![What HGETALL does: Read the session (from lesson 1)](/static/diagrams/lessons/06-sessions/sliding-expiration/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "user_id"
 2) "42"
 3) "name"
 4) "Zubin Mehta"
 5) "device"
 6) "laptop"
 7) "created_at"
 8) "1795700000"
 9) "page_views"
10) "2"
11) "cart_items"
12) "2"
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sliding-expiration/01.mp4" aria-label="Valkey Admin sending HGETALL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HGETALL in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sliding-expiration/01.mp4)

[Watch HGETALL in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sliding-expiration&step=1)

</details>

```bash
EXPIRE web:sess:{42}:a7f3 1800
```

![What EXPIRE does: Slide the deadline: 30 minutes from now](/static/diagrams/lessons/06-sessions/sliding-expiration/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sliding-expiration/02.mp4" aria-label="Valkey Admin sending EXPIRE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXPIRE in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sliding-expiration/02.mp4)

[Watch EXPIRE in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sliding-expiration&step=2)

</details>

3. Control when the expiry may change. `GT` sets it only if the new expiry is later, `LT` only if it is earlier, `XX` only if the key already has one:

```bash
EXPIRE web:sess:{42}:a7f3 3600 GT
```

![What EXPIRE does: Later than now + 1800: extended to an hour](/static/diagrams/lessons/06-sessions/sliding-expiration/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sliding-expiration/03.mp4" aria-label="Valkey Admin sending EXPIRE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXPIRE in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sliding-expiration/03.mp4)

[Watch EXPIRE in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sliding-expiration&step=3)

</details>

```bash
EXPIRE web:sess:{42}:a7f3 600 GT
```

![What EXPIRE does: Earlier: GT refuses to shorten it](/static/diagrams/lessons/06-sessions/sliding-expiration/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sliding-expiration/04.mp4" aria-label="Valkey Admin sending EXPIRE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXPIRE in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sliding-expiration/04.mp4)

[Watch EXPIRE in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sliding-expiration&step=4)

</details>

```bash
EXPIRE web:sess:{42}:a7f3 600 LT
```

![What EXPIRE does: LT accepts it: an absolute cap, such as 'at most 10 more minutes'](/static/diagrams/lessons/06-sessions/sliding-expiration/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sliding-expiration/05.mp4" aria-label="Valkey Admin sending EXPIRE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXPIRE in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sliding-expiration/05.mp4)

[Watch EXPIRE in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sliding-expiration&step=5)

</details>

```bash
TTL web:sess:{42}:a7f3
```

![What TTL does: Ten minutes left](/static/diagrams/lessons/06-sessions/sliding-expiration/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 600
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sliding-expiration/06.mp4" aria-label="Valkey Admin sending TTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sliding-expiration/06.mp4)

[Watch TTL in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sliding-expiration&step=6)

</details>

4. Do not revive a session that ended. `EXPIRE` on a missing key changes nothing and returns 0, so a request with an old session id cannot bring the session back:

```bash
EXPIRE web:sess:{42}:gone 1800
```

![What EXPIRE does: No such session: nothing happens](/static/diagrams/lessons/06-sessions/sliding-expiration/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sliding-expiration/07.mp4" aria-label="Valkey Admin sending EXPIRE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXPIRE in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sliding-expiration/07.mp4)

[Watch EXPIRE in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sliding-expiration&step=7)

</details>

5. Slide a string session in one command. Apps that store the session as one serialized value, like Flask in lesson 5, read and refresh it with `GETEX`:

```bash
SET web:sess:{42}:json "{\"user_id\": 42}" EX 1800
```

![What SET does: A session stored as one JSON string, for 30 minutes](/static/diagrams/lessons/06-sessions/sliding-expiration/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sliding-expiration/08.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sliding-expiration/08.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sliding-expiration&step=8)

</details>

```bash
GETEX web:sess:{42}:json EX 1800
```

![What GETEX does: Read it and reset its TTL in the same command](/static/diagrams/lessons/06-sessions/sliding-expiration/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"{\"user_id\": 42}"
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sliding-expiration/09.mp4" aria-label="Valkey Admin sending GETEX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GETEX in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sliding-expiration/09.mp4)

[Watch GETEX in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sliding-expiration&step=9)

</details>

## Check

The string session has a fresh 30 minutes:

```bash
TTL web:sess:{42}:json
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1800
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sliding-expiration/10.mp4" aria-label="Valkey Admin sending TTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sliding-expiration/10.mp4)

</details>

## Why it works

Sliding expiration costs one extra command per request, sent in the same pipeline as the read. Most apps combine it with an absolute limit, for example 12 hours after sign-in, stored as `created_at` in the session and enforced with `LT` or by the app. The TTL is the only cleanup the sessions need: expired keys are removed by Valkey when they are accessed and by its background expiry cycle.

## Next

[3. Per-field expiration for short-lived tokens](../3-per-field-expiration/)
