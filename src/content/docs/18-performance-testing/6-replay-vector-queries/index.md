---
title: 6. Replay vector queries with GLIDE
sidebar:
  order: 1960
---

## Outcome

You can replay vector searches at increasing concurrency, find where throughput stops growing, and read what that does to p99.

**Time:** 8 minutes

## Real-life use case

A "similar movies" panel sends a KNN query per page view. valkey-benchmark cannot send a 4 KB binary vector, so the replay is a short program, measured from the client like the application would.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/replay-vector-queries" title="replay_knn.py sends KNN 10 queries with real embeddings at 1, 8 and 32 concurrent queries and reports throughput and percentiles" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/replay-vector-queries">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    rep["replay_knn.py<br/>1, 8, 32 at a time"]
    idx[("idx:perf:movies<br/>HNSW, 1,024 dims")]
    out[["queries/s, p99<br/>per level"]]
    rep -->|"KNN 10"| idx
    idx -->|"timed"| out
```

</details>

## Do it

1. `replay_knn.py` reads the embeddings of 200 random movies once, then for each concurrency level runs that many tasks for 10 seconds, each sending one query at a time over one GLIDE client:

```python
args = ["FT.SEARCH", MOVIES_INDEX, "*=>[KNN 10 @embedding $vec EF_RUNTIME 10]", "PARAMS", "2", "vec", vector,
        "RETURN", "1", "title", "DIALECT", "2"]
start = time.perf_counter()
await client.custom_command(args)
latencies.append((time.perf_counter() - start) * 1000)
```

<!-- source: workshops/performance-testing/replay_knn.py -->

<details class="vk-expand"><summary>Complete file: replay_knn.py (shipped, read only)</summary>

```python showLineNumbers
"""Replay "more like this" vector searches on idx:perf:movies at several concurrencies, and report percentiles.

  uv run python replay_knn.py [--concurrency 1 8 32] [--seconds 10] [--ef 10]

The query vectors are the embeddings of 200 random movies of the catalog, read once at the
start: a "similar movies" panel asks for the 10 nearest neighbours of the movie on screen.
Each concurrency level runs for --seconds; that many tasks send one query at a time each,
over one GLIDE client. valkey-benchmark cannot send these queries: the vector is 4 KB of
binary data, which its command line and --dataset files do not carry.
"""

from __future__ import annotations

import argparse
import asyncio
import random
import time

from rich.table import Table

from common import MOVIES, MOVIES_INDEX, connect, console, latency_row, text

def knn_query(k: int, ef: int) -> str:
    return f"*=>[KNN {k} @embedding $vec EF_RUNTIME {ef}]"

async def sample_vectors(client, n: int, seed: int = 18) -> list[bytes]:
    keys, cursor = [], "0"
    while True:
        cursor, batch = await client.custom_command(["SCAN", cursor, "MATCH", f"{MOVIES}*", "COUNT", "1000"])
        keys += [text(k) for k in batch]
        cursor = text(cursor)
        if cursor == "0":
            break
    if not keys:
        raise SystemExit(f"no {MOVIES}* keys: run load_catalog.py first")
    vectors = []
    for key in random.Random(seed).sample(sorted(keys), min(n, len(keys))):
        vector = await client.hget(key, "embedding")
        if vector:
            vectors.append(vector)
    return vectors

async def run_level(client, vectors: list[bytes], concurrency: int, seconds: float, k: int, ef: int) -> list[float]:
    latencies: list[float] = []
    deadline = time.monotonic() + seconds
    query = knn_query(k, ef)

    async def worker(seed: int) -> None:
        rng = random.Random(seed)
        while time.monotonic() < deadline:
            args = ["FT.SEARCH", MOVIES_INDEX, query, "PARAMS", "2", "vec", rng.choice(vectors),
                    "RETURN", "1", "title", "DIALECT", "2"]
            start = time.perf_counter()
            await client.custom_command(args)
            latencies.append((time.perf_counter() - start) * 1000)

    await asyncio.gather(*(worker(i) for i in range(concurrency)))
    return latencies

async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--concurrency", type=int, nargs="+", default=[1, 8, 32], help="concurrent queries, one run each")
    parser.add_argument("--seconds", type=float, default=10, help="duration of each run")
    parser.add_argument("--k", type=int, default=10, help="neighbours per query")
    parser.add_argument("--ef", type=int, default=10, help="EF_RUNTIME: candidates HNSW explores (higher: better recall, slower)")
    args = parser.parse_args()

    client = await connect("perf-knn", timeout_ms=10_000)
    vectors = await sample_vectors(client, 200)
    table = Table(title=f"KNN {args.k}, EF_RUNTIME {args.ef}, {args.seconds:g} s per run ({len(vectors)} query vectors)")
    for column in ("concurrency", "queries/s", "p50 ms", "p95 ms", "p99 ms", "max ms"):
        table.add_column(column, justify="right")
    for concurrency in args.concurrency:
        latencies = await run_level(client, vectors, concurrency, args.seconds, args.k, args.ef)
        row = latency_row(latencies)
        table.add_row(str(concurrency), f"{len(latencies) / args.seconds:,.0f}",
                      *(f"{row[p]:.2f}" for p in ("p50", "p95", "p99", "max")))
    await client.close()
    console.print(table)

if __name__ == "__main__":
    asyncio.run(main())
```

</details>

2. Replay at 1, 8 and 32 concurrent queries (30 seconds):

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

replay_knn.py is a program; run it in the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
uv run python replay_knn.py
```

![What the program returns: Throughput stops growing; latency does not](/static/diagrams/lessons/18-performance-testing/replay-vector-queries-commands/step-01.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
KNN 10, EF_RUNTIME 10, 10 s per run (200 query vectors)    
┏━━━━━━━━━━━━━┳━━━━━━━━━━━┳━━━━━━━━┳━━━━━━━━┳━━━━━━━━┳━━━━━━━━┓
┃ concurrency ┃ queries/s ┃ p50 ms ┃ p95 ms ┃ p99 ms ┃ max ms ┃
┡━━━━━━━━━━━━━╇━━━━━━━━━━━╇━━━━━━━━╇━━━━━━━━╇━━━━━━━━╇━━━━━━━━┩
│           1 │     3,245 │   0.30 │   0.36 │   0.39 │   1.03 │
│           8 │     5,841 │   1.36 │   1.50 │   1.91 │   2.26 │
│          32 │     5,903 │   5.40 │   5.89 │   6.21 │  27.08 │
└─────────────┴───────────┴────────┴────────┴────────┴────────┘
```

</details>

Your numbers differ. From 1 to 8, the throughput grows; from 8 to 32, it stays and every query waits longer. Multiply: 32 queries in flight ÷ the queries per second gives about the p50.

</div>

</div>

3. `EF_RUNTIME` is how many candidates HNSW examines per query: more finds the true neighbours more often, and costs time. Try 100 at the concurrency where throughput stopped growing:

4. Run it:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

Use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
uv run python replay_knn.py --concurrency 8 --ef 100 --seconds 5
```

![What the program returns: EF_RUNTIME 100: better recall, fewer queries per second](/static/diagrams/lessons/18-performance-testing/replay-vector-queries-commands/step-02.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
KNN 10, EF_RUNTIME 100, 5 s per run (200 query vectors)    
┏━━━━━━━━━━━━━┳━━━━━━━━━━━┳━━━━━━━━┳━━━━━━━━┳━━━━━━━━┳━━━━━━━━┓
┃ concurrency ┃ queries/s ┃ p50 ms ┃ p95 ms ┃ p99 ms ┃ max ms ┃
┡━━━━━━━━━━━━━╇━━━━━━━━━━━╇━━━━━━━━╇━━━━━━━━╇━━━━━━━━╇━━━━━━━━┩
│           8 │     1,447 │   5.52 │   6.01 │   6.30 │   6.73 │
└─────────────┴───────────┴────────┴────────┴────────┴────────┘
```

</details>

</div>

</div>

## Check

One query at a time is the latency floor: well under a millisecond each:

```bash
uv run python replay_knn.py --concurrency 1 --seconds 3
```

<details class="vk-expand"><summary>Expected output</summary>

```text
KNN 10, EF_RUNTIME 10, 3 s per run (200 query vectors)     
┏━━━━━━━━━━━━━┳━━━━━━━━━━━┳━━━━━━━━┳━━━━━━━━┳━━━━━━━━┳━━━━━━━━┓
┃ concurrency ┃ queries/s ┃ p50 ms ┃ p95 ms ┃ p99 ms ┃ max ms ┃
┡━━━━━━━━━━━━━╇━━━━━━━━━━━╇━━━━━━━━╇━━━━━━━━╇━━━━━━━━╇━━━━━━━━┩
│           1 │     3,351 │   0.29 │   0.35 │   0.38 │   1.03 │
└─────────────┴───────────┴────────┴────────┴────────┴────────┘
```

</details>

## Why it works

A closed loop of N tasks keeps N queries in flight, so throughput × latency ≈ N (Little's law). While the server has idle search threads, more tasks raise the throughput; once they are all busy, more tasks only make the queue longer. The concurrency just before the plateau is the one to plan with, and its p99 is the latency users get at that load. Measured from the client, the numbers include the network and GLIDE, as the application sees them.

## Next

[7. Read the results and size the server](../7-size-the-server/)
