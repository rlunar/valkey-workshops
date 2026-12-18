---
title: 1. How the plugin caches query results
sidebar:
  order: 1210
---

## Outcome

You can explain how the AWS Advanced JDBC Wrapper's remote query cache plugin caches a SELECT in Valkey, and which queries it caches.

**Time:** 6 minutes

## Real-life use case

A Java service has hundreds of queries spread over many classes. Adding cache-aside code at each call site (module 5) is a large change; the JDBC Wrapper's remote query cache plugin caches a query's result set in Valkey when the SQL carries a hint, without changing the code that runs it.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/11-jdbc-remote-cache/how-the-plugin-caches" title="The application sends SQL through the JDBC Wrapper; for hinted queries the plugin reads Valkey first and MariaDB on a miss" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/11-jdbc-remote-cache/how-the-plugin-caches">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["SELECT al.airlinename AS airline, a.name AS base_airport, COUNT(f.flight_id) AS total_flights, COUNT(DISTINCT f.`to`) AS destinations, MIN(f.departure) AS first_flight, MAX(f.departure) AS last_flight FROM airline al JOIN airport a ON al.base_airport = a.airport_id JOIN flight f ON f.airline_id = al.airline_id GROUP BY al.airline_id, al.airlinename, a.name ORDER BY total_flights DESC LIMIT 5;<br/>→ 5 rows"]
    s2["EVAL 'local out = {} local c = '0' repeat local r = server.call('SCAN', c, 'COUNT', 1000) c = r[1] for _, k in ipairs(r[2]) do if not string.find(k, ':', 1, true) then table.insert(out, {#k, server.call('TYPE', k)['ok'], server.call('TTL', k), server.call('STRLEN', k)}) end end until c == '0' return out' 0<br/>→ 0 items"]
    s1 --> s2
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/11-jdbc-remote-cache/how-the-plugin-caches-sequence" title="The first execution reads MariaDB and stores the result set; the second is answered by Valkey" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/11-jdbc-remote-cache/how-the-plugin-caches-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant app as Java app
    participant plugin as JDBC Wrapper
    participant valkey as valkey-cache
    participant db as MariaDB
    Note over app,db: first execution: a miss
    app->>plugin: executeQuery("/* CACHE_PARAM(ttl=300s) */ SELECT …")
    plugin->>valkey: GET <hash of the query>
    valkey-->>plugin: (nil)
    Note left of app: about 1 s
    plugin->>db: SELECT …
    db-->>plugin: 25 rows
    plugin->>valkey: SET <hash> <result set> EX 300
    valkey-->>plugin: OK
    Note over app,db: second execution: a hit
    app->>plugin: executeQuery(same SQL)
    Note left of app: a few ms
    plugin->>valkey: GET <hash>
    valkey-->>plugin: <result set>
```

</details>

## Do it

1. Read the three things that switch caching on:

| Part | Value | Meaning |
| --- | --- | --- |
| JDBC URL | `jdbc:aws-wrapper:mysql://…` | the `aws-wrapper:` prefix loads the wrapper in front of the MySQL/MariaDB driver |
| `wrapperPlugins` | `remoteQueryCache` | enables the remote query cache plugin |
| `cacheEndpointAddrRw`, `cacheUsername`, `cachePassword` | `127.0.0.1:6379`, `default`, the generated password | where the plugin keeps the results: `valkey-cache` |
| SQL hint | `/* CACHE_PARAM(ttl=300s) */ SELECT …` | cache this query's result set for 300 seconds |

Queries without the hint, and statements that are not `SELECT`, pass straight through to MariaDB.

2. Run the query the demo app caches, directly in MariaDB, and note how long it takes:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

Open Adminer (`/proxy/8084/` after your `.cloudfront.net` address) and sign in as in [Query PostgreSQL](../../00-getting-started/6-query-postgresql/): server `127.0.0.1`, user `flughafen_user`, database `flughafendb_large`, and the password from `~/workshop/.db_password`. Choose **SQL command** and run the statement with **Execute**.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
mycli -h 127.0.0.1 -P 3306 -u flughafen_user -p "$(cat ~/workshop/.db_password)" -D flughafendb_large
```

<details class="vk-expand"><summary>Expected response</summary>

```text
flughafendb_large>
```

</details>

</div>

</div>

```sql
SELECT al.airlinename AS airline, a.name AS base_airport, COUNT(f.flight_id) AS total_flights, COUNT(DISTINCT f.`to`) AS destinations, MIN(f.departure) AS first_flight, MAX(f.departure) AS last_flight FROM airline al JOIN airport a ON al.base_airport = a.airport_id JOIN flight f ON f.airline_id = al.airline_id GROUP BY al.airline_id, al.airlinename, a.name ORDER BY total_flights DESC LIMIT 5;
```

![What the SQL does: The airline catalog: three joins and a GROUP BY over 462,553 flights](/static/diagrams/lessons/11-jdbc-remote-cache/how-the-plugin-caches/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
+---------------------+-------------------+---------------+--------------+---------------------+---------------------+
| airline             | base_airport      | total_flights | destinations | first_flight        | last_flight         |
+---------------------+-------------------+---------------+--------------+---------------------+---------------------+
| Brazil Airlines     | AEROCLUB          |          5268 |          115 | 2026-04-01 00:32:00 | 2026-07-01 23:58:00 |
| Micronesia Airlines | BABELTHUAP/ KOROR |          5245 |          106 | 2026-04-01 00:20:00 | 2026-07-01 22:33:00 |
| Vanuatu Airlines    | BAUERFIELD        |          5050 |          103 | 2026-04-01 00:02:00 | 2026-07-01 23:10:00 |
| Namibia Airlines    | ARANDIS           |          5046 |          101 | 2026-04-01 00:01:00 | 2026-07-01 23:42:00 |
| Tunisia Airlines    | CARTHAGE          |          5031 |          101 | 2026-04-01 00:02:00 | 2026-07-01 23:59:00 |
+---------------------+-------------------+---------------+--------------+---------------------+---------------------+
```

</details>

Adminer shows the time under the result: about a second on the workshop instance. Every page view that runs this query waits that long.

3. Open a console on the Cache connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Cache** connection and choose **Send Command** (the `>_` icon). If you have not added it yet (lesson 1 of [Caching](../../05-caching/) does), choose **Add Connection** with alias `Cache`, host `127.0.0.1`, port `6379`, user `default` and the password from [Connect to Valkey](../../00-getting-started/4-connect-to-valkey/).

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/11-jdbc-remote-cache/how-the-plugin-caches.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/11-jdbc-remote-cache/how-the-plugin-caches.mp4). Recorded with rrweb on the workshop instance.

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

![What EVAL does: No plugin keys yet: nothing has been cached](/static/diagrams/lessons/11-jdbc-remote-cache/how-the-plugin-caches/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(empty array)
```

<video class="vk-video" src="/static/recordings/lessons/11-jdbc-remote-cache/how-the-plugin-caches/01.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/11-jdbc-remote-cache/how-the-plugin-caches/01.mp4)

[Watch EVAL in the diagram](/static/diagrams/kit/index.html?scene=lessons/11-jdbc-remote-cache/how-the-plugin-caches&step=2)

</details>

The script lists the keys that have no `:` in their name, which on `valkey-cache` are the plugin's: their length, type, TTL and value size. The other modules' keys all contain `:`.

## Check

The cache server keeps every entry until its TTL ends (`noeviction`, no memory limit):

```bash
CONFIG GET maxmemory-policy
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "maxmemory-policy"
2) "noeviction"
```

<video class="vk-video" src="/static/recordings/lessons/11-jdbc-remote-cache/how-the-plugin-caches/02.mp4" aria-label="Valkey Admin sending CONFIG GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/11-jdbc-remote-cache/how-the-plugin-caches/02.mp4)

</details>

## Why it works

The plugin works at the JDBC layer, so it caches exactly what the database returned for exactly that SQL text, and every caller that runs the hinted query shares the entry. It does not know when the underlying rows change: the TTL in the hint is the only invalidation, so choose it per query from how stale the result may be. Lesson 5 inspects and deletes entries.

## Next

[2. Set up Java and the wrapper](../2-setup/)
