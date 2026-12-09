---
title: "9. Eviction: LRU vs LFU"
sidebar:
  order: 690
---

## Outcome

You can give the cache a memory limit and choose the eviction policy that keeps the keys your readers use.

**Time:** 8 minutes

## Real-life use case

A cache server has a fixed amount of memory. When it is full, Valkey must delete something to accept a new write. Whether a nightly batch job pushes out the popular airports or not depends on the eviction policy.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/05-caching/eviction-lru-vs-lfu" title="Under maxmemory, allkeys-lru evicts the least recently used keys and allkeys-lfu the least frequently used ones" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/05-caching/eviction-lru-vs-lfu">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["CONFIG GET maxmemory<br/>→ 1) 'maxmemory'"]
    s2["CONFIG GET maxmemory-policy<br/>→ 1) 'maxmemory-policy'"]
    s3["uv run python samples/demo_eviction.py --policy allkeys-lru"]
    s4["uv run python samples/demo_eviction.py --policy allkeys-lfu"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
```

</details>

## Do it

1. Open a console on the Cache connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Cache** connection (lesson 1 adds it) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/05-caching/eviction-lru-vs-lfu.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/05-caching/eviction-lru-vs-lfu.mp4). Recorded with rrweb on the workshop instance.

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

2. Read the current limits:

```bash
CONFIG GET maxmemory
```

![What CONFIG GET does: 0: no limit](/static/diagrams/lessons/05-caching/eviction-lru-vs-lfu/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "maxmemory"
2) "0"
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/eviction-lru-vs-lfu/01.mp4" aria-label="Valkey Admin sending CONFIG GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/eviction-lru-vs-lfu/01.mp4)

[Watch CONFIG GET in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/eviction-lru-vs-lfu&step=1)

</details>

```bash
CONFIG GET maxmemory-policy
```

![What CONFIG GET does: noeviction: refuse writes when full](/static/diagrams/lessons/05-caching/eviction-lru-vs-lfu/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "maxmemory-policy"
2) "noeviction"
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/eviction-lru-vs-lfu/02.mp4" aria-label="Valkey Admin sending CONFIG GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/eviction-lru-vs-lfu/02.mp4)

[Watch CONFIG GET in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/eviction-lru-vs-lfu&step=2)

</details>

| Policy | Evicts | Fits |
| --- | --- | --- |
| `noeviction` | nothing; writes fail with `OOM` | data that must not disappear |
| `allkeys-lru` | keys not used for the longest time | recency matters: recent data is likely read again |
| `allkeys-lfu` | keys used least often (with decay) | a stable set of popular keys |
| `volatile-lru`, `volatile-lfu`, `volatile-ttl`, `volatile-random` | only keys with a TTL | a cache sharing a server with durable keys |
| `allkeys-random` | any key | uniform access |

Valkey approximates LRU and LFU by sampling `maxmemory-samples` (5) keys per eviction, so the results are close to, not exactly, the textbook policies.

3. Run the same workload under both policies. `samples/demo_eviction.py` sets an 8 MB limit, writes 200 hot keys and reads each 20 times, then writes 20,000 cold keys once, as a batch job would; it restores the settings and deletes its keys at the end:

| Function | What it does |
| --- | --- |
| `run()` | `CONFIG SET maxmemory-policy` and `maxmemory`, the workload, `EXISTS` on each group, then restores the settings |
| `write()`, `read()` | `SET` and `GET` in pipelines of 500 commands |
| `stat()` | reads `evicted_keys` from `INFO stats` |

<!-- source: workshops/baseline-cache/samples/demo_eviction.py -->

<details class="vk-expand"><summary>Complete implementation · samples/demo_eviction.py</summary>

```python showLineNumbers
"""Eviction under memory pressure: which keys does LRU keep, and which does LFU keep?

The demo gives the cache a small memory limit and a policy, then plays one access
pattern against it:

  1. write HOT keys and read each of them many times (popular airports)
  2. write COLD keys once each, more than fit in memory (a one-off batch job)

When memory is full, Valkey evicts keys to make room. allkeys-lru evicts the keys
used least recently, so the batch job pushes out the popular keys it never read.
allkeys-lfu evicts the keys used least often, so the popular keys survive.

The demo restores maxmemory and maxmemory-policy and deletes its keys when it ends.

Usage:
    uv run python samples/demo_eviction.py --policy allkeys-lru
    uv run python samples/demo_eviction.py --policy allkeys-lfu
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from glide_sync import Batch
from rich.console import Console
from rich.table import Table

from valkey_client_manager import ValkeyClientManager, decode_text, scan_keys

console = Console()
PREFIX = os.getenv("CACHE_KEY_PREFIX", "baseline:attendee:") + "evict:"

def config_get(client, name: str) -> str:
    reply = client.custom_command(["CONFIG", "GET", name])
    values = list(reply.values()) if isinstance(reply, dict) else reply[1::2]
    return decode_text(values[0])

def stat(client, name: str) -> int:
    info = decode_text(client.custom_command(["INFO", "stats"]))
    return next(int(line.split(":")[1]) for line in info.splitlines() if line.startswith(f"{name}:"))

def write(client, keys: list[str], value: str) -> None:
    """SET each key, 500 per round trip (a non-atomic batch is a pipeline)."""
    for start in range(0, len(keys), 500):
        batch = Batch(is_atomic=False)
        for key in keys[start:start + 500]:
            batch.set(key, value)
        client.exec(batch, raise_on_error=False)

def read(client, keys: list[str], times: int) -> None:
    """GET every key `times` times: each read updates the key's LRU clock and LFU counter."""
    for _ in range(times):
        batch = Batch(is_atomic=False)
        for key in keys:
            batch.get(key)
        client.exec(batch, raise_on_error=False)

def survivors(client, keys: list[str]) -> int:
    return int(client.custom_command(["EXISTS", *keys]))

def run(policy: str, maxmemory_mb: int, hot: int, cold: int, value_bytes: int, reads: int) -> None:
    with ValkeyClientManager(env_prefix="CACHE", fallback_prefix="VALKEY") as manager:
        client = manager.client
        original = {name: config_get(client, name) for name in ("maxmemory", "maxmemory-policy")}
        hot_keys = [f"{PREFIX}hot:{i}" for i in range(hot)]
        cold_keys = [f"{PREFIX}cold:{i}" for i in range(cold)]
        value = "x" * value_bytes
        try:
            client.custom_command(["CONFIG", "SET", "maxmemory-policy", policy])
            client.custom_command(["CONFIG", "SET", "maxmemory", f"{maxmemory_mb}mb"])
            console.print(f"[bold]{policy}[/bold], maxmemory {maxmemory_mb} MB: {hot} hot keys read {reads} times each, "
                          f"then {cold:,} cold keys written once ({value_bytes:,} bytes each)")
            evicted_before = stat(client, "evicted_keys")
            write(client, hot_keys, value)
            read(client, hot_keys, reads)
            write(client, cold_keys, value)
            evicted = stat(client, "evicted_keys") - evicted_before
            table = Table(title=f"After the batch job ({policy})", title_justify="left")
            for column in ("keys", "written", "still cached"):
                table.add_column(column, justify="right" if column != "keys" else "left")
            kept_hot, kept_cold = survivors(client, hot_keys), survivors(client, cold_keys)
            table.add_row("hot (read often)", str(hot), f"{kept_hot} ({kept_hot * 100 // hot}%)")
            table.add_row("cold (written once)", f"{cold:,}", f"{kept_cold:,} ({kept_cold * 100 // cold}%)")
            console.print(table)
            console.print(f"evicted_keys grew by {evicted:,}")
        finally:
            client.custom_command(["CONFIG", "SET", "maxmemory", original["maxmemory"]])
            client.custom_command(["CONFIG", "SET", "maxmemory-policy", original["maxmemory-policy"]])
            leftovers = list(scan_keys(client, f"{PREFIX}*", count=1000))
            for start in range(0, len(leftovers), 1000):
                client.custom_command(["UNLINK", *leftovers[start:start + 1000]])
            console.print(f"Restored maxmemory {original['maxmemory']} and maxmemory-policy {original['maxmemory-policy']}; "
                          f"deleted the demo keys")

def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--policy", choices=["allkeys-lru", "allkeys-lfu"], default="allkeys-lru")
    parser.add_argument("--maxmemory-mb", type=int, default=8, help="memory limit during the demo (default 8)")
    parser.add_argument("--hot", type=int, default=200, help="keys read often (default 200)")
    parser.add_argument("--cold", type=int, default=20_000, help="keys written once (default 20,000)")
    parser.add_argument("--value-bytes", type=int, default=1024, help="size of each value (default 1,024)")
    parser.add_argument("--reads", type=int, default=20, help="reads of each hot key (default 20)")
    args = parser.parse_args()
    run(args.policy, args.maxmemory_mb, args.hot, args.cold, args.value_bytes, args.reads)

if __name__ == "__main__":
    main()
```

</details>

```bash
uv run python samples/demo_eviction.py --policy allkeys-lru
```

![What the program returns: LRU: the batch job pushed out almost every hot key](/static/diagrams/lessons/05-caching/eviction-lru-vs-lfu/step-03.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
allkeys-lru, maxmemory 8 MB: 200 hot keys read 20 times each, then 20,000 cold keys written once (1,024 bytes each)
After the batch job (allkeys-lru)               
┏━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━┳━━━━━━━━━━━━━━┓
┃ keys                ┃ written ┃ still cached ┃
┡━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━╇━━━━━━━━━━━━━━┩
│ hot (read often)    │     200 │      13 (6%) │
│ cold (written once) │  20,000 │  4,037 (20%) │
└─────────────────────┴─────────┴──────────────┘
evicted_keys grew by 15,317
Restored maxmemory 0 and maxmemory-policy noeviction; deleted the demo keys
```

</details>

The hot keys were read before the batch job started, so by the end they are the least recently used, and LRU evicts them first.

```bash
uv run python samples/demo_eviction.py --policy allkeys-lfu
```

![What the program returns: LFU: every hot key survived](/static/diagrams/lessons/05-caching/eviction-lru-vs-lfu/step-04.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
allkeys-lfu, maxmemory 8 MB: 200 hot keys read 20 times each, then 20,000 cold keys written once (1,024 bytes each)
After the batch job (allkeys-lfu)               
┏━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━┳━━━━━━━━━━━━━━┓
┃ keys                ┃ written ┃ still cached ┃
┡━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━╇━━━━━━━━━━━━━━┩
│ hot (read often)    │     200 │   200 (100%) │
│ cold (written once) │  20,000 │  3,895 (19%) │
└─────────────────────┴─────────┴──────────────┘
evicted_keys grew by 15,314
Restored maxmemory 0 and maxmemory-policy noeviction; deleted the demo keys
```

</details>

The hot keys' access counters are high, the cold keys' are low, so LFU evicts cold keys. Your counts differ a little: eviction samples keys at random. With an `allkeys-*` policy Valkey may evict any key, so the demo can also evict the answers cached in earlier lessons.

## Check

The demo restored the original policy:

```bash
CONFIG GET maxmemory-policy
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "maxmemory-policy"
2) "noeviction"
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/eviction-lru-vs-lfu/03.mp4" aria-label="Valkey Admin sending CONFIG GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/eviction-lru-vs-lfu/03.mp4)

</details>

## Why it works

LRU bets that recently used keys are used again soon; a scan or batch job that touches many keys once breaks that bet. LFU keeps a small logarithmic access counter per key that decays over time (`lfu-decay-time`), so keys stay only while they stay popular. Set `maxmemory` on every cache server: without it, a cache grows until the operating system kills the process. An `allkeys-*` policy may evict any key on the server, so put durable data on another server or use a `volatile-*` policy.

## Next

[10. Invalidation and consistency](../10-invalidation-and-consistency/)
