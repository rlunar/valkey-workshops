---
title: 5. Inspect and invalidate cached results
sidebar:
  order: 1250
---

## Outcome

You can find the plugin's entries in Valkey, see that a new TTL hint does not change a cached entry, and invalidate entries by deleting them.

**Time:** 7 minutes

## Real-life use case

When an airline changes its schedule, the cached catalog is wrong until its TTL ends. Operations needs to see what the plugin cached and to remove it on demand.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/11-jdbc-remote-cache/inspect-and-invalidate" title="The plugin's keys are binary hashes with a TTL; deleting them makes the next cached run a miss" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/11-jdbc-remote-cache/inspect-and-invalidate">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["EVAL 'local out = {} local c = '0' repeat local r = server.call('SCAN', c, 'COUNT', 1000) c = r[1] for _, k in ipairs(r[2]) do if not string.find(k, ':', 1, true) then table.insert(out, {#k, server.call('TYPE', k)['ok'], server.call('TTL', k), server.call('STRLEN', k)}) end end until c == '0' return out' 0<br/>→ 2 items"]
    s2["EVAL 'local out = {} local c = '0' repeat local r = server.call('SCAN', c, 'COUNT', 1000) c = r[1] for _, k in ipairs(r[2]) do if not string.find(k, ':', 1, true) then table.insert(out, {#k, server.call('TYPE', k)['ok'], server.call('TTL', k), server.call('STRLEN', k)}) end end until c == '0' return out' 0<br/>→ 2 items"]
    s3["EVAL 'local n, c = 0, '0' repeat local r = server.call('SCAN', c, 'COUNT', 1000) c = r[1] for _, k in ipairs(r[2]) do if not string.find(k, ':', 1, true) then server.call('UNLINK', k) n = n + 1 end end until c == '0' return n' 0<br/>→ (integer) 2"]
    s1 --> s2
    s2 --> s3
```

</details>

## Do it

1. Open a console on the Cache connection. Keep the demo app from lesson 4 running.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Cache** connection and choose **Send Command** (the `>_` icon). If you have not added it yet (lesson 1 of [Caching](../../05-caching/) does), choose **Add Connection** with alias `Cache`, host `127.0.0.1`, port `6379`, user `default` and the password from [Connect to Valkey](../../00-getting-started/4-connect-to-valkey/).

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/11-jdbc-remote-cache/inspect-and-invalidate.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/11-jdbc-remote-cache/inspect-and-invalidate.mp4). Recorded with rrweb on the workshop instance.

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

```bash
EVAL "local out = {} local c = '0' repeat local r = server.call('SCAN', c, 'COUNT', 1000) c = r[1] for _, k in ipairs(r[2]) do if not string.find(k, ':', 1, true) then table.insert(out, {#k, server.call('TYPE', k)['ok'], server.call('TTL', k), server.call('STRLEN', k)}) end end until c == '0' return out" 0
```

![What EVAL does: The demo app's entry, with the TTL left from its 300 seconds](/static/diagrams/lessons/11-jdbc-remote-cache/inspect-and-invalidate/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) (integer) 48
   2) "string"
   3) (integer) 289
   4) (integer) 5050
2) 1) (integer) 48
   2) "string"
   3) (integer) 299
   4) (integer) 9249
```

<video class="vk-video" src="/static/recordings/lessons/11-jdbc-remote-cache/inspect-and-invalidate/01.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/11-jdbc-remote-cache/inspect-and-invalidate/01.mp4)

[Watch EVAL in the diagram](/static/diagrams/kit/index.html?scene=lessons/11-jdbc-remote-cache/inspect-and-invalidate&step=1)

</details>

The basic example's entry from lesson 3 may still be there too, if fewer than 300 seconds have passed.

2. Run the cached query with a 30-second hint (in the app, choose **30s**, then **Run Cached**):

```bash
curl -s --get http://127.0.0.1:8081/api/query/cached --data-urlencode "sql=$(curl -s http://127.0.0.1:8081/api/query/info | jq -r .query)" --data-urlencode ttl=30s | jq -c '{mode, rowCount, latencyMs, cacheHint}'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{"mode":"cached","rowCount":25,"latencyMs":3,"cacheHint":"/* CACHE_PARAM(ttl=30s) */"}
```

</details>

A hit: the entry already exists.

```bash
EVAL "local out = {} local c = '0' repeat local r = server.call('SCAN', c, 'COUNT', 1000) c = r[1] for _, k in ipairs(r[2]) do if not string.find(k, ':', 1, true) then table.insert(out, {#k, server.call('TYPE', k)['ok'], server.call('TTL', k), server.call('STRLEN', k)}) end end until c == '0' return out" 0
```

![What EVAL does: The TTL did not change: the hint applies only when the plugin writes a new entry](/static/diagrams/lessons/11-jdbc-remote-cache/inspect-and-invalidate/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) (integer) 48
   2) "string"
   3) (integer) 289
   4) (integer) 5050
2) 1) (integer) 48
   2) "string"
   3) (integer) 299
   4) (integer) 9249
```

<video class="vk-video" src="/static/recordings/lessons/11-jdbc-remote-cache/inspect-and-invalidate/02.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/11-jdbc-remote-cache/inspect-and-invalidate/02.mp4)

[Watch EVAL in the diagram](/static/diagrams/kit/index.html?scene=lessons/11-jdbc-remote-cache/inspect-and-invalidate&step=2)

</details>

3. Invalidate the entries. The plugin has no invalidation command, so delete its keys from Valkey: on this server, the keys without `:`.

```bash
EVAL "local n, c = 0, '0' repeat local r = server.call('SCAN', c, 'COUNT', 1000) c = r[1] for _, k in ipairs(r[2]) do if not string.find(k, ':', 1, true) then server.call('UNLINK', k) n = n + 1 end end until c == '0' return n" 0
```

![What EVAL does: The plugin's entries are deleted](/static/diagrams/lessons/11-jdbc-remote-cache/inspect-and-invalidate/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/11-jdbc-remote-cache/inspect-and-invalidate/03.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/11-jdbc-remote-cache/inspect-and-invalidate/03.mp4)

[Watch EVAL in the diagram](/static/diagrams/kit/index.html?scene=lessons/11-jdbc-remote-cache/inspect-and-invalidate&step=3)

</details>

4. Run the cached query again:

```bash
curl -s --get http://127.0.0.1:8081/api/query/cached --data-urlencode "sql=$(curl -s http://127.0.0.1:8081/api/query/info | jq -r .query)" --data-urlencode ttl=30s | jq -c '{mode, rowCount, latencyMs, cacheHint}'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{"mode":"cached","rowCount":25,"latencyMs":975,"cacheHint":"/* CACHE_PARAM(ttl=30s) */"}
```

</details>

A miss again: the query ran on MariaDB, and the plugin stored a new entry, this time with the 30-second TTL.

## Check

The new entry has the TTL of the hint that created it:

```bash
EVAL "local out = {} local c = '0' repeat local r = server.call('SCAN', c, 'COUNT', 1000) c = r[1] for _, k in ipairs(r[2]) do if not string.find(k, ':', 1, true) then table.insert(out, {#k, server.call('TYPE', k)['ok'], server.call('TTL', k), server.call('STRLEN', k)}) end end until c == '0' return out" 0
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) (integer) 48
   2) "string"
   3) (integer) 30
   4) (integer) 9249
```

<video class="vk-video" src="/static/recordings/lessons/11-jdbc-remote-cache/inspect-and-invalidate/04.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/11-jdbc-remote-cache/inspect-and-invalidate/04.mp4)

</details>

## Why it works

The TTL is fixed when the entry is written, so changing a hint takes effect only after the old entry expires or is deleted. Deleting by pattern works here because this server holds nothing else without a colon; on a shared server, give the plugin its own Valkey server or database so that you can clear its entries with `FLUSHDB ASYNC` safely. Stop the demo with **Ctrl+C** in its terminal.

## Next

You have finished the AWS JDBC Wrapper module. Pick another module from the workshop home page.
