---
title: 4. The demo app
sidebar:
  order: 1240
---

## Outcome

You can run a Spring Boot app that runs the same query directly and through the plugin, and compare the latencies in a browser or with its API.

**Time:** 8 minutes

## Real-life use case

A side-by-side comparison convinces a team faster than numbers in a log: the same query, the same app, once straight to MariaDB and once through the cache plugin.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/11-jdbc-remote-cache/demo-app" title="The browser calls the Spring Boot backend on port 8081, which runs the query through a direct connection or a cached one" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/11-jdbc-remote-cache/demo-app">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    browser(["Browser<br/>/proxy/8081/"])
    app["Spring Boot<br/>port 8081"]
    db[("MariaDB<br/>direct connection")]
    cache[("valkey-cache<br/>remoteQueryCache")]
    browser -->|"/api/query"| app
    app -->|"direct"| db
    app -->|"cached"| cache
```

</details>

## Do it

1. Start the app from the demo folder. `run.sh` starts the Spring Boot backend (which also serves the UI) on port 8081, and a Vite development server on 5173; code-server itself uses port 8080. The first start compiles the backend and takes about a minute:

```bash
cd /home/ubuntu/workshop/cache_me_if_you_can/jdbc-caching-demo/
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

```bash
uv run --project ~/workshop/workshops/baseline-cache python ~/workshop/workshops/baseline-cache/run_jdbc.py --env backend/.env -- ./run.sh
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Starting Spring Boot backend on :8081...
Waiting for backend. ready
Starting React frontend on :5173...

========================================
  App running at http://localhost:5173  
  Backend and UI at http://localhost:8081 
  Press Ctrl+C to stop both             
========================================
```

</details>

Leave it running in this terminal; the first start also prints `npm install` output.

2. Connect and run the query directly, then through the plugin twice.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

Open the app: replace everything after `.cloudfront.net` in your code-server URL with `/proxy/8081/`. Choose **Connect**, then **Run Direct (MariaDB)**, then **Run Cached (JDBC Plugin)** twice.

<img src="/static/img/en/11-jdbc-remote-cache/demo-ui.png" alt="The demo app after Connect: MariaDB and Valkey connected, the airline catalog query and the CACHE_PARAM TTL selector" width="800" loading="lazy" decoding="async" />

<img src="/static/img/en/11-jdbc-remote-cache/demo-cached-hit.png" alt="Run history after three runs: direct 974 ms, the first cached run 1088 ms (a miss), the second cached run 3 ms (a hit)" width="800" loading="lazy" decoding="async" />

The first cached run is a miss and takes as long as the direct one; the second is a hit.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
curl -s -X POST http://127.0.0.1:8081/api/connections/connect
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
  "direct" : "connected",
  "cached" : "connected"
}
```

</details>

```bash
curl -s --get http://127.0.0.1:8081/api/query/direct --data-urlencode "sql=$(curl -s http://127.0.0.1:8081/api/query/info | jq -r .query)" | jq -c '{mode, rowCount, latencyMs}'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{"mode":"direct","rowCount":25,"latencyMs":974}
```

</details>

`latencyMs` is the time on the server for the query and fetching the rows.

```bash
curl -s --get http://127.0.0.1:8081/api/query/cached --data-urlencode "sql=$(curl -s http://127.0.0.1:8081/api/query/info | jq -r .query)" | jq -c '{mode, rowCount, latencyMs, cacheHint}'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{"mode":"cached","rowCount":25,"latencyMs":1086,"cacheHint":"/* CACHE_PARAM(ttl=300s) */"}
```

</details>

The first cached run is a miss: about as slow as the direct one.

```bash
curl -s --get http://127.0.0.1:8081/api/query/cached --data-urlencode "sql=$(curl -s http://127.0.0.1:8081/api/query/info | jq -r .query)" | jq -c '{mode, rowCount, latencyMs, cacheHint}'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{"mode":"cached","rowCount":25,"latencyMs":6,"cacheHint":"/* CACHE_PARAM(ttl=300s) */"}
```

</details>

The second is a hit from Valkey. Your latencies differ.

</div>

</div>

## Check

Run Direct never uses the cache; it reads MariaDB every time:

```bash
curl -s --get http://127.0.0.1:8081/api/query/direct --data-urlencode "sql=$(curl -s http://127.0.0.1:8081/api/query/info | jq -r .query)" | jq -c '{mode, rowCount, latencyMs}'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{"mode":"direct","rowCount":25,"latencyMs":970}
```

</details>

## Why it works

Both buttons run the same SQL text; Run Cached adds `/* CACHE_PARAM(ttl=…) */` and uses a connection with the `remoteQueryCache` plugin. That is the whole integration: in a real service, the hint goes into the queries worth caching and the plugin into the connection pool's configuration. The TTL selector in the UI only changes the hint of the next query; lesson 5 shows what that means for an entry that is already cached.

## Next

[5. Inspect and invalidate cached results](../5-inspect-and-invalidate/)
