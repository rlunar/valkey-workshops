---
title: "6. The price of each way: memory and writes"
sidebar:
  order: 2060
---

## Outcome

You can measure the memory each way holds and the cost of a write, and weigh them against the speed you measured.

**Time:** 9 minutes

## Real-life use case

Before choosing, a team adds up the bill: the memory the answers sit in, and what every new watch costs to record. The speed of the answer is only half of the comparison.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/19-data-modeling/the-price-of-each-way" title="cost.py measures the memory of the hashes, the plain structures and the Search indexes, then the writes per second of a watch three ways" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/19-data-modeling/the-price-of-each-way">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    data[("The hashes<br/>movies and watches")]
    plain[("Plain structures<br/>sets and sorted sets")]
    idx[("Search indexes<br/>numbers, tags, vectors")]
    bill["cost.py<br/>memory, writes/s"]
    data -->|"+3 commands"| plain
    data -->|"indexed"| idx
    plain -->|"MB"| bill
    idx -->|"MB"| bill
```

</details>

## Do it

1. Open a console on the Workshop connection. The memory of one key of each kind, in bytes:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/the-price-of-each-way.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/19-data-modeling/the-price-of-each-way.mp4). Recorded with rrweb on the workshop instance.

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

```bash
MEMORY USAGE dm:movie:603
```

![What MEMORY USAGE does: A movie hash: 486 bytes, the 4 KB vector is not counted here](/static/diagrams/lessons/19-data-modeling/the-price-of-each-way-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 486
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/the-price-of-each-way/01.mp4" aria-label="Valkey Admin sending MEMORY USAGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch MEMORY USAGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/the-price-of-each-way/01.mp4)

</details>

```bash
MEMORY USAGE dm:genre:Action
```

![What MEMORY USAGE does: The Action set: 2,315 ids](/static/diagrams/lessons/19-data-modeling/the-price-of-each-way-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 58120
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/the-price-of-each-way/02.mp4" aria-label="Valkey Admin sending MEMORY USAGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch MEMORY USAGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/the-price-of-each-way/02.mp4)

</details>

```bash
MEMORY USAGE dm:views
```

![What MEMORY USAGE does: The ranking of 9,996 movies](/static/diagrams/lessons/19-data-modeling/the-price-of-each-way-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 436064
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/the-price-of-each-way/03.mp4" aria-label="Valkey Admin sending MEMORY USAGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch MEMORY USAGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/the-price-of-each-way/03.mp4)

</details>

The hash is small although `HSTRLEN` showed a 4,096-byte embedding in lesson 2: once an index covers a vector, Valkey Search keeps the one copy of it in its own memory and the hash points to it. The vectors are part of the index's price, not the hash's.

2. `cost.py` adds up each family (every key of the small ones, a sample of 500 of the large ones), reads how much memory Valkey Search added for each index while `load_streaming.py` created it (`.runtime/indexes.json`), and measures writes: 3,000 new watches of a user who does not exist (99999), written three ways, one batch per watch, then undone.

<!-- source: workshops/data-modeling/cost.py -->

<details class="vk-expand"><summary>Complete file: cost.py (shipped, read only)</summary>

```python showLineNumbers
"""What each way costs: the memory it holds, and the work a new watch takes.

  uv run python cost.py

Memory, from MEMORY USAGE (every key of the small families, a sample of 500 of the large ones,
scaled to the number of keys) and from the memory Valkey Search added for each index while
load_streaming.py created it (.runtime/indexes.json).

Writes: 3,000 new watches by a user who does not exist (99999), written three ways, one batch of
commands per watch, after a warm-up of 500 watches each:

  hash, no index            HSET dm:scratch:<n>               a key no index reads
  hash, indexed by Search   HSET dm:watch:99999:<n>           idx:dm:watch indexes it as part of the write
  hash and structures       HSET + SADD dm:seen + ZINCRBY dm:views   what the plain questions need

Every change is undone afterwards (keys deleted, counters put back), so the other lessons see the
same data. The last line checks, 1,000 times, whether Search can already find a watch the instant
its HSET returns.
"""

from __future__ import annotations

import asyncio
import json
import random
import time
from pathlib import Path

from glide import Batch
from rich.table import Table

from common import GENRE, MOVIE, MOVIES_INDEX, RATINGS, SEEN, VIEWS, WATCH, WATCH_INDEX, YEARS, connect, console, text

GHOST = 99999
SCRATCH = "dm:scratch:"
MOVIE_IDS = [603, 9598, 1726, 129, 70160]
INDEXES = Path(".runtime/indexes.json")

async def keys_of(client, pattern: str) -> list[str]:
    keys, cursor = [], "0"
    while True:
        cursor, batch = await client.custom_command(["SCAN", cursor, "MATCH", pattern, "COUNT", "1000"])
        keys += [text(k) for k in batch]
        cursor = text(cursor)
        if cursor == "0":
            return keys

async def usage(client, keys: list[str]) -> int:
    sizes = [await client.custom_command(["MEMORY", "USAGE", k]) for k in keys]
    return int(sum(s or 0 for s in sizes))

async def family(client, pattern: str) -> tuple[int, int]:
    """(number of keys, estimated bytes) of the keys matching a pattern."""
    keys = await keys_of(client, pattern)
    sample = keys if len(keys) <= 500 else random.Random(19).sample(keys, 500)
    return len(keys), int(await usage(client, sample) / max(len(sample), 1) * len(keys))

def human(n: float) -> str:
    for unit in ("B", "KB", "MB", "GB"):
        if abs(n) < 1024 or unit == "GB":
            return f"{n:,.0f} {unit}" if unit == "B" else f"{n:,.1f} {unit}"
        n /= 1024
    return f"{n:.1f} GB"

async def memory(client) -> None:
    table = Table(title="Memory, by who reads the data")
    for column, align in (("way", "left"), ("what", "left"), ("keys", "right"), ("memory", "right")):
        table.add_column(column, justify=align)
    movies = await family(client, f"{MOVIE}*")
    watches = await family(client, f"{WATCH}*")
    genres = await family(client, f"{GENRE}*")
    seen = await family(client, f"{SEEN}*")
    sorted_sets = await usage(client, [VIEWS, YEARS, RATINGS])
    table.add_row("the data", "dm:movie: hashes (their vectors are in the index)", f"{movies[0]:,}", human(movies[1]))
    table.add_row("the data", "dm:watch: hashes", f"{watches[0]:,}", human(watches[1]))
    table.add_row("plain structures", "dm:genre: sets", f"{genres[0]:,}", human(genres[1]))
    table.add_row("plain structures", "dm:seen: sets", f"{seen[0]:,}", human(seen[1]))
    table.add_row("plain structures", "dm:views, dm:years, dm:ratings", "3", human(sorted_sets))
    grown = json.loads(INDEXES.read_text()) if INDEXES.exists() else {}
    for index, label in ((WATCH_INDEX, "numbers and a tag per watch"), (MOVIES_INDEX, "text, tags, numbers and 1,024-dim vectors")):
        table.add_row("Valkey Search", f"{index}: {label}", "", human(grown.get(index, 0)))
    console.print(table)
    plain = genres[1] + seen[1] + sorted_sets
    console.print(f"plain structures: {human(plain)} in all; the Search index of the watches alone (no vectors): {human(grown.get(WATCH_INDEX, 0))}")

async def write(client, count: int, way: str, offset: int = 0) -> float:
    started = time.perf_counter()
    for n in range(offset, offset + count):
        movie = MOVIE_IDS[n % len(MOVIE_IDS)]
        batch = Batch(is_atomic=False)
        fields = {"user_id": str(GHOST), "tmdb_id": str(movie), "rating": "4.0", "watched_at": "1796000000", "primary_genre": "Drama"}
        batch.hset(f"{SCRATCH if way == 'scratch' else WATCH}{GHOST}:{n}", fields)
        if way == "structures":
            batch.sadd(f"{SEEN}{GHOST}", [str(movie)])
            batch.zincrby(VIEWS, 1, str(movie))
        await client.exec(batch, raise_on_error=True)
    return count / (time.perf_counter() - started)

async def undo(client, count: int, offset: int, structures: bool) -> None:
    await client.unlink([f"{p}{GHOST}:{n}" for p in (SCRATCH, WATCH) for n in range(offset, offset + count)])
    if structures:
        await client.unlink([f"{SEEN}{GHOST}"])
        for movie in MOVIE_IDS:
            await client.zincrby(VIEWS, -sum(1 for n in range(offset, offset + count) if MOVIE_IDS[n % len(MOVIE_IDS)] == movie), str(movie))

async def visible_at_once(client, tries: int) -> int:
    """How many times a watch was already found by Search when its HSET returned."""
    found = 0
    for n in range(tries):
        key = f"{WATCH}{GHOST}:v{n}"
        await client.hset(key, {"user_id": str(GHOST), "tmdb_id": "603", "rating": "4.0", "watched_at": "1796000000", "primary_genre": "Drama"})
        reply = await client.custom_command(["FT.SEARCH", WATCH_INDEX, f"@user_id:[{GHOST} {GHOST}] @tmdb_id:[603 603]", "LIMIT", "0", "0"])
        found += reply[0] >= 1
        await client.unlink([key])
    return found

async def main() -> None:
    client = await connect("dm-cost", timeout_ms=60_000)
    await memory(client)
    count, warmup = 3000, 500
    table = Table(title=f"Writing {count:,} watches, one batch each")
    for column, align in (("way", "left"), ("commands per watch", "right"), ("watches/s", "right")):
        table.add_column(column, justify=align)
    for label, way, commands in (("hash, no index", "scratch", "1"), ("hash, indexed by Search", "indexed", "1"),
                                 ("hash and plain structures", "structures", "3")):
        await write(client, warmup, way)
        await undo(client, warmup, 0, way == "structures")
        rate = await write(client, count, way, offset=warmup)
        await undo(client, count, warmup, way == "structures")
        table.add_row(label, commands, f"{rate:,.0f}")
    console.print(table)
    tries = 1000
    console.print(f"Search found the new watch the instant its HSET returned: {await visible_at_once(client, tries)} of {tries:,} times")
    await client.close()

if __name__ == "__main__":
    asyncio.run(main())
```

</details>

3. Run it (about 20 seconds):

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

This is a program; run it in the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
uv run python cost.py
```

![What the program returns: The memory of each way, and the writes per second](/static/diagrams/lessons/19-data-modeling/the-price-of-each-way-commands/step-04.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
Memory, by who reads the data                                    
┏━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━┳━━━━━━━━━━┓
┃ way              ┃ what                                                     ┃    keys ┃   memory ┃
┡━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━╇━━━━━━━━━━┩
│ the data         │ dm:movie: hashes (their vectors are in the index)        │  10,000 │   6.6 MB │
│ the data         │ dm:watch: hashes                                         │ 344,162 │  44.8 MB │
│ plain structures │ dm:genre: sets                                           │      19 │ 610.2 KB │
│ plain structures │ dm:seen: sets                                            │  19,849 │   2.0 MB │
│ plain structures │ dm:views, dm:years, dm:ratings                           │       3 │   1.2 MB │
│ Valkey Search    │ idx:dm:watch: numbers and a tag per watch                │         │ 148.4 MB │
│ Valkey Search    │ idx:dm:movies: text, tags, numbers and 1,024-dim vectors │         │ 102.7 MB │
└──────────────────┴──────────────────────────────────────────────────────────┴─────────┴──────────┘
plain structures: 3.9 MB in all; the Search index of the watches alone (no vectors): 148.4 MB
            Writing 3,000 watches, one batch each             
┏━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━┓
┃ way                       ┃ commands per watch ┃ watches/s ┃
┡━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━┩
│ hash, no index            │                  1 │    11,857 │
│ hash, indexed by Search   │                  1 │     8,099 │
│ hash and plain structures │                  3 │     7,069 │
└───────────────────────────┴────────────────────┴───────────┘
Search found the new watch the instant its HSET returned: 1000 of 1,000 times
```

</details>

Your numbers differ, and the write speeds vary from run to run. Memory: the plain structures hold the answers to four questions in about 4 MB; the watch index alone, which answers two of them, holds about 40 times that; the movie index is mostly vectors. Writes: indexing a hash costs roughly a tenth to a quarter of the write speed, and the two extra commands of the plain structures cost about as much again. In this run, Search found every new watch the moment its `HSET` returned.

</div>

</div>

## Check

`cost.py` left nothing behind:

```bash
DBSIZE
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 374033
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/the-price-of-each-way/04.mp4" aria-label="Valkey Admin sending DBSIZE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch DBSIZE in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/the-price-of-each-way/04.mp4)

</details>

## Why it works

Search keeps its own structures for every indexed field: numeric trees, tag indexes, the text and the HNSW graph. That is why it answers any combination, and why it is many times larger than the set or sorted set that answers one question. The write side is the opposite: the index updates itself when the hash changes, while plain structures are extra commands your code must send, together and in order (put them in one `MULTI`, or one atomic batch, or a crash between them leaves a count that disagrees with the watches). Neither price is a reason by itself: weigh it against the question's rate and its shape.

## Next

[7. Decide, then clean up](../7-decide-and-clean-up/)
