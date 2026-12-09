---
title: 7. Read the results and size the server
sidebar:
  order: 1970
---

## Outcome

You can turn the measurements into a memory and throughput estimate for a server, and remove everything the module created.

**Time:** 9 minutes

## Real-life use case

The shop plans for a million products, half a million sessions and a 250,000-movie catalog. How much memory per node, and how many nodes for the traffic, before the first one is bought?

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/size-the-server" title="size.py multiplies the measured bytes per key by the planned key counts, adds the search index and a 25% reserve" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/size-the-server">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    m[("MEMORY USAGE<br/>bytes per key")]
    s["size.py<br/>× planned keys"]
    n[["Node memory<br/>+ 25% reserve"]]
    m -->|"samples"| s
    s -->|"projects"| n
```

</details>

## Do it

What the module measured, on this instance (yours differ):

| Measurement | From | Use it for |
| --- | --- | --- |
| the command mix and value sizes | lesson 1 | the benchmark's commands and `-d` |
| commands per second, one client and many | lessons 2 and 3 | clients and pipelining the application needs |
| commands per second with `io-threads 4` | lesson 3 | one node's ceiling for this mix |
| p99 at the expected rate | lesson 4 | the latency to promise |
| search and KNN queries per second | lessons 5 and 6 | search capacity |

1. `size.py` samples up to 500 keys of each family with `MEMORY USAGE`, multiplies by the planned count, adds the Valkey Search memory the catalog added (`load_catalog.py` recorded it; vectors and indexes are outside `MEMORY USAGE`), and keeps 25% free for replication buffers, copy-on-write while saving, and fragmentation:

<!-- source: workshops/performance-testing/size.py -->

<details class="vk-expand"><summary>Complete file: size.py (shipped, read only)</summary>

```python showLineNumbers
"""Project the memory a server needs, from what this module's keys use now.

  uv run python size.py [--plan product=1000000 session=500000 movie=250000] [--reserve 25]

For each key family (perf:product:, perf:session:, perf:movie:) it counts the keys, averages
MEMORY USAGE over a sample of up to 500 of them, and multiplies by the planned count. The
movies' index and vectors live in Valkey Search, outside MEMORY USAGE: load_catalog.py records
how much Valkey Search memory the catalog added (.runtime/catalog.json), scaled here with the
movies. The server's own baseline (used_memory_startup) is added once, and --reserve percent
is kept free for replication buffers, copy-on-write while saving, and fragmentation.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import random
from pathlib import Path

from rich.table import Table

from common import PREFIX, connect, console, info_fields, text

FAMILIES = ("product", "session", "movie")
CATALOG = Path(".runtime/catalog.json")

def parse_plan(items: list[str]) -> dict[str, int]:
    plan = {}
    for item in items:
        name, _, count = item.partition("=")
        if name not in FAMILIES or not count.isdigit():
            raise SystemExit(f"--plan takes family=count with family one of {', '.join(FAMILIES)}: {item!r}")
        plan[name] = int(count)
    return plan

def projected_bytes(avg_bytes: float, planned_keys: int) -> float:
    return avg_bytes * planned_keys

def with_reserve(total_bytes: float, reserve_percent: float) -> float:
    """The server memory to provision so that total_bytes uses (100 - reserve) percent of it."""
    return total_bytes / (1 - reserve_percent / 100)

def human(n: float) -> str:
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if abs(n) < 1024 or unit == "TB":
            return f"{n:,.0f} {unit}" if unit == "B" else f"{n:,.1f} {unit}"
        n /= 1024
    return f"{n:.1f} TB"

async def family_keys(client, family: str) -> list[str]:
    keys, cursor = [], "0"
    while True:
        cursor, batch = await client.custom_command(["SCAN", cursor, "MATCH", f"{PREFIX}{family}:*", "COUNT", "1000"])
        keys += [text(k) for k in batch]
        cursor = text(cursor)
        if cursor == "0":
            return keys

async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--plan", nargs="*", default=["product=1000000", "session=500000", "movie=250000"],
                        help="planned key counts, family=count")
    parser.add_argument("--reserve", type=float, default=25, help="percent of the server's memory kept free")
    args = parser.parse_args()
    plan = parse_plan(args.plan)

    client = await connect("perf-size")
    memory = info_fields(await client.custom_command(["INFO", "memory"]))
    catalog = json.loads(CATALOG.read_text()) if CATALOG.exists() else {"movies": 0, "index_bytes": 0}
    table = Table(title="Memory per key family, now and planned")
    for column in ("family", "keys now", "bytes/key", "keys planned", "planned"):
        table.add_column(column, justify="right")
    total = 0.0
    for family in FAMILIES:
        keys = await family_keys(client, family)
        sample = random.Random(18).sample(keys, min(500, len(keys)))
        sizes = [await client.custom_command(["MEMORY", "USAGE", key]) for key in sample]
        avg = sum(s for s in sizes if s) / len(sizes) if sizes else 0.0
        planned = plan.get(family, len(keys))
        total += projected_bytes(avg, planned)
        table.add_row(f"{PREFIX}{family}:", f"{len(keys):,}", f"{avg:,.0f}", f"{planned:,}", human(projected_bytes(avg, planned)))
    await client.close()

    index_now = catalog["index_bytes"]
    index_planned = index_now * plan.get("movie", catalog["movies"]) / catalog["movies"] if catalog["movies"] else 0.0
    baseline = int(memory.get("used_memory_startup", "0"))
    total += index_planned + baseline
    console.print(table)
    console.print(f"Valkey Search (index and vectors): {human(index_now)} now, {human(index_planned)} planned (scaled with the movies)")
    console.print(f"server baseline (used_memory_startup): {human(baseline)}")
    console.print(f"data and indexes planned: {human(total)}")
    console.print(f"provision at least {human(with_reserve(total, args.reserve))} of memory per node "
                  f"({args.reserve:g}% kept free)")

if __name__ == "__main__":
    asyncio.run(main())
```

</details>

2. Project the shop's plan:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

size.py is a program; run it in the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
uv run python size.py
```

![What the program returns: A million products, half a million sessions, 250,000 movies](/static/diagrams/lessons/18-performance-testing/size-the-server-commands/step-01.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
Memory per key family, now and planned              
┏━━━━━━━━━━━━━━━┳━━━━━━━━━━┳━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━┓
┃        family ┃ keys now ┃ bytes/key ┃ keys planned ┃  planned ┃
┡━━━━━━━━━━━━━━━╇━━━━━━━━━━╇━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━┩
│ perf:product: │    9,930 │       894 │    1,000,000 │ 852.4 MB │
│ perf:session: │    2,000 │        96 │      500,000 │  45.8 MB │
│   perf:movie: │   10,000 │       815 │      250,000 │ 194.3 MB │
└───────────────┴──────────┴───────────┴──────────────┴──────────┘
Valkey Search (index and vectors): 102.6 MB now, 2.5 GB planned (scaled with the movies)
server baseline (used_memory_startup): 5.7 MB
data and indexes planned: 3.6 GB
provision at least 4.8 GB of memory per node (25% kept free)
```

</details>

The products dominate the keys, the movies' vectors and index the memory. Valkey Search used about 10 KB per movie here, mostly the 4 KB vector and its HNSW links.

</div>

</div>

3. Throughput, the same way: divide the peak you expect by what one node did for your mix, and keep headroom. Say the shop expects 300,000 commands per second at peak and one node did 400,000 with `io-threads 4`: at a target of 50% busy, that is two nodes' worth, so two shards of a Valkey Cluster, or one primary with replicas serving the reads if most commands are reads. Then run the benchmark again on that setup before you trust it.

4. Clean up: drop the index, delete every `perf:` key, and restore the settings lessons 1 and 3 changed:

<!-- source: workshops/performance-testing/cleanup.py -->

<details class="vk-expand"><summary>Complete file: cleanup.py (shipped, read only)</summary>

```python showLineNumbers
"""Remove everything this module created on the Valkey Bundle, and restore the settings it changed.

  uv run python cleanup.py

  FT.DROPINDEX idx:perf:movies             the search index (lesson 5)
  UNLINK every perf:* key                  SCAN in batches of 1,000
  CONFIG SET io-threads 1                  lesson 3 raises it
  CONFIG SET commandlog-... defaults       lesson 1 lowers the thresholds
"""

from __future__ import annotations

import asyncio

from common import MOVIES_INDEX, PREFIX, connect, console, text

DEFAULTS = {
    "io-threads": "1",
    "commandlog-execution-slower-than": "10000",
    "commandlog-reply-larger-than": "1048576",
}

async def main() -> None:
    client = await connect("perf-cleanup", timeout_ms=30_000)
    if MOVIES_INDEX in {text(name) for name in await client.custom_command(["FT._LIST"])}:
        await client.custom_command(["FT.DROPINDEX", MOVIES_INDEX])
        console.print(f"dropped {MOVIES_INDEX}")
    deleted, cursor = 0, "0"
    while True:
        cursor, keys = await client.custom_command(["SCAN", cursor, "MATCH", f"{PREFIX}*", "COUNT", "1000"])
        if keys:
            deleted += await client.unlink(list(keys))
        cursor = text(cursor)
        if cursor == "0":
            break
    console.print(f"deleted {deleted:,} {PREFIX}* keys")
    for name, value in DEFAULTS.items():
        await client.custom_command(["CONFIG", "SET", name, value])
    console.print("restored " + ", ".join(f"{k} {v}" for k, v in DEFAULTS.items()))
    await client.close()

if __name__ == "__main__":
    asyncio.run(main())
```

</details>

5. Run it:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

cleanup.py is a program; run it in the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
uv run python cleanup.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
dropped idx:perf:movies
deleted 142,932 perf:* keys
restored io-threads 1, commandlog-execution-slower-than 10000, commandlog-reply-larger-than 1048576
```

</details>

</div>

</div>

6. Open a console on the Workshop connection for the check.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/size-the-server.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/18-performance-testing/size-the-server.mp4). Recorded with rrweb on the workshop instance.

</details>

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
docker exec -it valkey-bundle sh -c 'VALKEYCLI_AUTH="$VALKEY_PASSWORD" exec valkey-cli'
```

<details class="vk-expand"><summary>Expected response</summary>

```text
127.0.0.1:6379>
```

</details>

This is the Valkey Bundle (`127.0.0.1:16379` on the instance, 6379 inside its container), with the JSON and Search modules. Paste one command at a time at the prompt, in a terminal of its own.

</div>

</div>

## Check

No `perf:` key is left:

```bash
SCAN 0 MATCH perf:* COUNT 10000
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) (empty array)
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/size-the-server/01.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/size-the-server/01.mp4)

</details>

## Why it works

Memory is the hard limit: a node that fills up evicts or refuses writes, so size it from measured bytes per key and keep a reserve. Throughput is the soft one: the latency grows before the throughput stops, so plan for the load at which p99 is still what you promise, not for the maximum. Both numbers come from your workload, measured the way this module did, and are checked again on the real setup.

## Next

You have finished the performance testing module. Pick another module from the workshop home page.
