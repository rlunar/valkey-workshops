---
title: Caching
sidebar:
  order: 600
---

![Module 05: Caching. Cache-aside for an airline app, and the best practices](/static/img/heroes/05-caching.svg)

An airline's flight-status pages run the same SQL all day: one flight, its manifest, a passenger's bookings. In 10 short lessons (about 75 minutes) you put Valkey in front of the airline's PostgreSQL database, measure what it saves, and work through the decisions that make a cache correct in production: how to write, how long to keep, what to do when a hot key expires, what to evict when memory is full, and how to stop serving stale data.

**Level:** 200 · **Before you start:** [Getting started](../00-getting-started/), lessons 4 and 6 (Valkey Admin and PostgreSQL) · **Servers:** `valkey-cache` (Valkey 9.2, `127.0.0.1:6379`, a cache-only server), PostgreSQL 19 with the airline database `airtravel_2y` (`127.0.0.1:5432`)

## Architecture

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/05-caching/architecture" title="Flight status pages and operations go through the airline app to valkey-cache and PostgreSQL; a worker applies queued writes" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/05-caching/architecture">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    pages(["Flight status pages<br/>read-heavy"])
    ops(["Operations<br/>delays, changes"])
    app["Airline app<br/>baseline-cache"]
    cache[("valkey-cache<br/>127.0.0.1:6379")]
    worker["Worker<br/>write-behind queue"]
    db[("PostgreSQL<br/>airtravel_2y")]
    pages --> app
    ops --> app
    app -->|"GET / SET"| cache
    app -->|"on a miss"| db
    cache -->|"queue"| worker
    worker -->|"UPDATE"| db
```

</details>

## Lessons

| Lesson | You can | Time |
| --- | --- | --- |
| [1. The airline app and its slow queries](1-the-airline-app-and-its-slow-queries/) | Run the airline app against PostgreSQL, see which of its queries are slow, and connect Valkey Admin to the cache server | 8 min |
| [2. Cache-aside](2-cache-aside/) | Cache SQL results with cache-aside: read Valkey first, fall back to the database on a miss, and store the answer with a TTL | 8 min |
| [3. Prove the hit rate](3-prove-the-hit-rate/) | Measure a cache's hit rate from Valkey's own counters, and see one deleted key turn into one miss | 6 min |
| [4. Write-through](4-write-through/) | Keep a cached record consistent with the database by writing both in the same operation | 7 min |
| [5. Write-behind](5-write-behind/) | Answer writes at cache speed by queueing the database update in a Valkey list and applying it in the background | 8 min |
| [6. TTLs and jitter](6-ttls-and-jitter/) | Choose a TTL for cached data, and spread expirations with jitter so that many keys do not expire in the same second | 7 min |
| [7. Stampede prevention with locks](7-stampede-prevention-with-locks/) | Let only one of many concurrent requests rebuild an expired cache entry, with a lock that is safe to release | 8 min |
| [8. Early refresh with XFetch](8-early-refresh-with-xfetch/) | Refresh a hot key before it expires with XFetch, so that readers almost never see a miss | 7 min |
| [9. Eviction: LRU vs LFU](9-eviction-lru-vs-lfu/) | Give the cache a memory limit and choose the eviction policy that keeps the keys your readers use | 8 min |
| [10. Invalidation and consistency](10-invalidation-and-consistency/) | See a cached value go stale when the database changes behind the cache, fix it by deleting the key, and clean up the module | 8 min |

The programs are in `~/workshop/workshops/baseline-cache`. Every key they write starts with `baseline:attendee:`; the last lesson deletes them.
