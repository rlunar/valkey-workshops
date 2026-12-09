---
title: 6. TTLs and jitter
sidebar:
  order: 660
---

## Outcome

You can choose a TTL for cached data, and spread expirations with jitter so that many keys do not expire in the same second.

**Time:** 7 minutes

## Real-life use case

A weather widget caches one answer per ZIP code for an hour. If a deploy warms 10,000 ZIP codes in the same minute, all of them expire in the same minute an hour later, and the API behind them takes 10,000 calls at once.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/05-caching/ttls-and-jitter" title="Keys written together with the same TTL expire together; random jitter on each TTL spreads the expirations" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/05-caching/ttls-and-jitter">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["SET baseline:attendee:weather:us:10001 '{'temp': 59.3}' EX 3600<br/>→ OK"]
    s2["SET baseline:attendee:weather:us:10002 '{'temp': 58.1}' EX 3600<br/>→ OK"]
    s3["TTL baseline:attendee:weather:us:10001<br/>→ (integer) 3600"]
    s4["TTL baseline:attendee:weather:us:10002<br/>→ (integer) 3600"]
    s5["SET baseline:attendee:weather:us:10002 '{'temp': 58.1}' EX 3871<br/>→ OK"]
    s6["TTL baseline:attendee:weather:us:10002<br/>→ (integer) 3871"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/05-caching/ttls-and-jitter-sequence" title="Same TTL: every key misses in the same second. Jittered TTL: misses spread out" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/05-caching/ttls-and-jitter-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant app as Weather widget
    participant valkey as valkey-cache
    participant api as Weather API
    Note over app,api: fixed TTL
    Note left of app: t = 0
    app->>valkey: SET …:weather:us:<zip> … EX 3600 × 10,000
    valkey-->>app: OK
    Note left of app: t = 3600 s
    valkey->>valkey: 10,000 keys expire
    Note left of app: t = 3600 s
    app->>api: 10,000 requests
    Note over app,api: jittered TTL
    Note left of app: t = 0
    app->>valkey: SET … EX 3060 … 4140 (± 15%)
    valkey-->>app: OK
    Note left of app: t = 3060 … 4140 s
    app->>api: about 9 requests a second
```

</details>

## Do it

1. Open a console on the Cache connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Cache** connection (lesson 1 adds it) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/05-caching/ttls-and-jitter.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/05-caching/ttls-and-jitter.mp4). Recorded with rrweb on the workshop instance.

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

2. Cache two weather answers with the same TTL, as a warm-up job would:

```bash
SET baseline:attendee:weather:us:10001 "{\"temp\": 59.3}" EX 3600
```

![What SET does: One hour for New York 10001](/static/diagrams/lessons/05-caching/ttls-and-jitter/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/ttls-and-jitter/01.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/ttls-and-jitter/01.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/ttls-and-jitter&step=1)

</details>

```bash
SET baseline:attendee:weather:us:10002 "{\"temp\": 58.1}" EX 3600
```

![What SET does: One hour for 10002: both expire in the same second](/static/diagrams/lessons/05-caching/ttls-and-jitter/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/ttls-and-jitter/02.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/ttls-and-jitter/02.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/ttls-and-jitter&step=2)

</details>

```bash
TTL baseline:attendee:weather:us:10001
```

![What TTL does: 3600 seconds left](/static/diagrams/lessons/05-caching/ttls-and-jitter/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3600
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/ttls-and-jitter/03.mp4" aria-label="Valkey Admin sending TTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/ttls-and-jitter/03.mp4)

[Watch TTL in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/ttls-and-jitter&step=3)

</details>

Your value can be a few seconds lower: the TTL counts down from the moment of the `SET`.

```bash
TTL baseline:attendee:weather:us:10002
```

![What TTL does: Also 3600: these two will miss together](/static/diagrams/lessons/05-caching/ttls-and-jitter/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3600
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/ttls-and-jitter/04.mp4" aria-label="Valkey Admin sending TTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/ttls-and-jitter/04.mp4)

[Watch TTL in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/ttls-and-jitter&step=4)

</details>

3. Add jitter. The application picks each TTL as `base × random(0.85, 1.15)`, so that a 3600-second TTL becomes a value between 3060 and 4140. Write the second key again with such a value:

```bash
SET baseline:attendee:weather:us:10002 "{\"temp\": 58.1}" EX 3871
```

![What SET does: A jittered TTL: 3871 seconds](/static/diagrams/lessons/05-caching/ttls-and-jitter/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/ttls-and-jitter/05.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/ttls-and-jitter/05.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/ttls-and-jitter&step=5)

</details>

```bash
TTL baseline:attendee:weather:us:10002
```

![What TTL does: The two keys now expire about 4.5 minutes apart](/static/diagrams/lessons/05-caching/ttls-and-jitter/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3871
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/ttls-and-jitter/06.mp4" aria-label="Valkey Admin sending TTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/ttls-and-jitter/06.mp4)

[Watch TTL in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/ttls-and-jitter&step=6)

</details>

In Python the jitter is one line:

```python
ttl = int(base_ttl * random.uniform(0.85, 1.15))   # 3600 -> 3060 … 4140
client.set(key, value, expiry=ExpirySet(ExpiryType.SEC, ttl))
```

| Data | TTL | Why |
| --- | --- | --- |
| Weather for a ZIP code | 10-60 minutes | changes slowly; a few minutes old is fine |
| Flight status | 30-60 seconds, plus write-through | users act on it; updates come from operations |
| Airport names and codes | 1-7 days | almost never changes |
| A passenger's bookings | minutes, plus deleting on change | must not show a cancelled flight for long |

## Check

Each key counts down on its own:

```bash
TTL baseline:attendee:weather:us:10001
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3600
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/ttls-and-jitter/07.mp4" aria-label="Valkey Admin sending TTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/ttls-and-jitter/07.mp4)

</details>

## Why it works

A TTL bounds how stale a cached value can be, and also how long memory stays used by data nobody reads. Choose it from how fast the source changes and how much staleness the reader can accept, not from a default. Keys that are written together and given the same TTL expire together, and their misses arrive together; random jitter costs nothing and spreads the misses. Lessons 7 and 8 handle the misses for a single hot key.

## Next

[7. Stampede prevention with locks](../7-stampede-prevention-with-locks/)
