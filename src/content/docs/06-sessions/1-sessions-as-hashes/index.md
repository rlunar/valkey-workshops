---
title: 1. Sessions as hashes with a TTL
sidebar:
  order: 710
---

## Outcome

You can store a signed-in user's session as a Valkey hash that expires on its own, and change one field without rewriting the rest.

**Time:** 7 minutes

## Real-life use case

A web app behind a load balancer cannot keep sessions in one server's memory: the next request may reach another server. Keeping each session in Valkey lets every server read it in a millisecond, and its TTL signs the user out after a period of inactivity.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/06-sessions/sessions-as-hashes" title="The session is one hash per session id with user, device and counters as fields; EXPIRE gives it a 30-minute lifetime" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/06-sessions/sessions-as-hashes">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["HSET web:sess:{42}:a7f3 user_id 42 name 'Zubin Mehta' device laptop created_at 1795700000<br/>→ (integer) 4"]
    s2["EXPIRE web:sess:{42}:a7f3 1800<br/>→ (integer) 1"]
    s3["HGETALL web:sess:{42}:a7f3<br/>→ 1) 'user_id'"]
    s4["HGET web:sess:{42}:a7f3 user_id<br/>→ '42'"]
    s5["HINCRBY web:sess:{42}:a7f3 page_views 1<br/>→ (integer) 1"]
    s6["HSET web:sess:{42}:a7f3 cart_items 2<br/>→ (integer) 1"]
    s7["TTL web:sess:{42}:a7f3<br/>→ (integer) 1800"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
    s6 --> s7
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/06-sessions/sessions-as-hashes-sequence" title="Sign-in creates the hash and its TTL; field updates leave the TTL alone; 30 idle minutes end it" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/06-sessions/sessions-as-hashes-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant browser as Browser
    participant app as Web app
    participant valkey as valkey-cache
    Note left of browser: t = 0
    browser->>app: sign in
    app->>valkey: HSET web:sess:{42}:a7f3 user_id 42 … + EXPIRE … 1800
    valkey-->>app: 4, 1
    Note left of browser: t = 2 min
    app->>valkey: HINCRBY web:sess:{42}:a7f3 page_views 1
    valkey-->>app: 1
    Note left of browser: t = 30 min
    valkey->>valkey: TTL reaches 0: session deleted
```

</details>

## Do it

1. Open a console on the Cache connection: `valkey-cache` on `127.0.0.1:6379`, the cache-only server.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Cache** connection and choose **Send Command** (the `>_` icon). If you have not added it yet (lesson 1 of [Caching](../../05-caching/) does), choose **Add Connection** with alias `Cache`, host `127.0.0.1`, port `6379`, user `default` and the password from [Connect to Valkey](../../00-getting-started/4-connect-to-valkey/).

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sessions-as-hashes.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/06-sessions/sessions-as-hashes.mp4). Recorded with rrweb on the workshop instance.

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

2. Create a session when user 42 signs in on a laptop. The session id `a7f3` stands for the random value a real app generates (lesson 5 uses 43 random characters); `{42}` is a hash tag, explained in lesson 4:

```bash
HSET web:sess:{42}:a7f3 user_id 42 name "Zubin Mehta" device laptop created_at 1795700000
```

![What HSET does: One hash per session: user, device and when it started](/static/diagrams/lessons/06-sessions/sessions-as-hashes/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sessions-as-hashes/01.mp4" aria-label="Valkey Admin sending HSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sessions-as-hashes/01.mp4)

[Watch HSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sessions-as-hashes&step=1)

</details>

```bash
EXPIRE web:sess:{42}:a7f3 1800
```

![What EXPIRE does: Without activity, the session ends in 30 minutes](/static/diagrams/lessons/06-sessions/sessions-as-hashes/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sessions-as-hashes/02.mp4" aria-label="Valkey Admin sending EXPIRE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXPIRE in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sessions-as-hashes/02.mp4)

[Watch EXPIRE in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sessions-as-hashes&step=2)

</details>

Valkey Admin shows the reply of `EXPIRE` as an empty box; valkey-cli prints `(integer) 1` (set) or `(integer) 0` (not set).

3. Read it the way each request does:

```bash
HGETALL web:sess:{42}:a7f3
```

![What HGETALL does: The whole session in one read](/static/diagrams/lessons/06-sessions/sessions-as-hashes/step-03.svg)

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
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sessions-as-hashes/03.mp4" aria-label="Valkey Admin sending HGETALL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HGETALL in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sessions-as-hashes/03.mp4)

[Watch HGETALL in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sessions-as-hashes&step=3)

</details>

```bash
HGET web:sess:{42}:a7f3 user_id
```

![What HGET does: Or only the field a request needs](/static/diagrams/lessons/06-sessions/sessions-as-hashes/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"42"
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sessions-as-hashes/04.mp4" aria-label="Valkey Admin sending HGET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HGET in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sessions-as-hashes/04.mp4)

[Watch HGET in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sessions-as-hashes&step=4)

</details>

4. Change single fields. A hash updates one field in place; a session stored as a JSON string must be read, changed and written back whole, and two requests doing that at once lose one of the changes:

```bash
HINCRBY web:sess:{42}:a7f3 page_views 1
```

![What HINCRBY does: Count a page view atomically](/static/diagrams/lessons/06-sessions/sessions-as-hashes/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sessions-as-hashes/05.mp4" aria-label="Valkey Admin sending HINCRBY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HINCRBY in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sessions-as-hashes/05.mp4)

[Watch HINCRBY in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sessions-as-hashes&step=5)

</details>

```bash
HSET web:sess:{42}:a7f3 cart_items 2
```

![What HSET does: Add a field: the others stay as they are](/static/diagrams/lessons/06-sessions/sessions-as-hashes/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sessions-as-hashes/06.mp4" aria-label="Valkey Admin sending HSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sessions-as-hashes/06.mp4)

[Watch HSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sessions-as-hashes&step=6)

</details>

```bash
TTL web:sess:{42}:a7f3
```

![What TTL does: Field updates do not change the key's TTL](/static/diagrams/lessons/06-sessions/sessions-as-hashes/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1800
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sessions-as-hashes/07.mp4" aria-label="Valkey Admin sending TTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sessions-as-hashes/07.mp4)

[Watch TTL in the diagram](/static/diagrams/kit/index.html?scene=lessons/06-sessions/sessions-as-hashes&step=7)

</details>

Your value can be a few seconds lower: the TTL counts down from the `EXPIRE`.

## Check

The session has six fields:

```bash
HLEN web:sess:{42}:a7f3
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 6
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/sessions-as-hashes/08.mp4" aria-label="Valkey Admin sending HLEN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HLEN in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/sessions-as-hashes/08.mp4)

</details>

## Why it works

A hash is the natural shape for a session: a small set of named fields, read together and changed one at a time, stored compactly (a listpack) while it stays small. The TTL belongs to the key, so the whole session disappears at once when it expires; nothing has to scan for old sessions. Keep the session small: it is read on every request.

## Next

[2. Sliding expiration](../2-sliding-expiration/)
