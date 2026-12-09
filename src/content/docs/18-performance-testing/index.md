---
title: "Performance testing: replicate your use case"
sidebar:
  order: 1900
---

![Module 18: Performance testing. Benchmark your own use case](/static/img/heroes/18-performance-testing.svg)

A benchmark is only as good as its resemblance to your traffic. In 7 lessons (about 1 hours) you measure an online shop's traffic on Valkey (the command mix, the time per command, the slow and large commands, the value sizes), replay it with `valkey-benchmark` using your own commands, sizes and query files, find what limits throughput (one client's round trip, the main thread, the I/O threads), read latency as percentiles at a fixed request rate, replay vector searches with GLIDE, and turn the results into the memory and the number of nodes a server needs.

**Level:** 400 · **Before you start:** [Getting started](../00-getting-started/), lessons 4 to 6 (the Valkey Bundle and the Workshop connection); lessons 5 and 6 use the movie dataset of [Valkey Search](../03-valkey-search/), already on the instance · **Server:** Valkey Bundle (`127.0.0.1:16379`) · **Project:** `~/workshop/workshops/performance-testing`, Python 3.13 with Valkey GLIDE, and `valkey-benchmark` 9.2

## Architecture

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/architecture" title="workload.py, valkey-benchmark and replay_knn.py send traffic to the Valkey Bundle; INFO and COMMANDLOG show what arrived, and size.py projects the memory" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/architecture">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    app["workload.py<br/>a shop's traffic"]
    bm["valkey-benchmark<br/>bench.sh"]
    knn["replay_knn.py<br/>vector queries"]
    valkey[("Valkey Bundle<br/>perf:*, an index")]
    stats[["INFO, COMMANDLOG<br/>mix, percentiles"]]
    size["size.py<br/>memory per node"]
    app -->|"measure"| valkey
    bm -->|"replay"| valkey
    knn -->|"KNN"| valkey
    valkey -->|"counted"| stats
    valkey -->|"MEMORY USAGE"| size
```

</details>

## Lessons

| Lesson | You can | Time |
| --- | --- | --- |
| [1. Measure your workload first](1-measure-your-workload/) | Measure what an application really sends to Valkey: the command mix, the time per command, the slow and large commands, and the size of the values | 10 min |
| [2. Benchmark your mix with valkey-benchmark](2-benchmark-your-mix/) | Make valkey-benchmark send your commands with your value sizes and key ranges, and say what its numbers mean for your application | 9 min |
| [3. Clients, pipelining and threads](3-clients-pipelining-and-threads/) | Tell what limits throughput: the round trip of one client, the server's main thread, or its I/O threads, by changing one setting at a time | 10 min |
| [4. Latency percentiles, not averages](4-latency-percentiles/) | Measure latency at a fixed request rate, read p50, p99 and the maximum, and find the command that makes the tail slow | 10 min |
| [5. Replay search queries from a file](5-replay-search-queries/) | Load a test catalog with an index and replay real search terms from a CSV file with valkey-benchmark --dataset | 9 min |
| [6. Replay vector queries with GLIDE](6-replay-vector-queries/) | Replay vector searches at increasing concurrency, find where throughput stops growing, and read what that does to p99 | 8 min |
| [7. Read the results and size the server](7-size-the-server/) | Turn the measurements into a memory and throughput estimate for a server, and remove everything the module created | 9 min |

Every key of the module starts with `perf:`, and its index is `idx:perf:movies`. The lessons change some settings of the Valkey Bundle for a while (`io-threads`, the command log's limits, the statistics counters); lesson 7 deletes the keys and restores the settings. The numbers in the expected outputs were measured on the workshop instance (8 vCPUs, the benchmark on the same machine as the server); yours differ.
