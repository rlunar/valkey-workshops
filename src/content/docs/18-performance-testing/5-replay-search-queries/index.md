---
title: 5. Replay search queries from a file
sidebar:
  order: 1950
---

## Outcome

You can load a test catalog with an index and replay real search terms from a CSV file with valkey-benchmark --dataset.

**Time:** 9 minutes

## Real-life use case

A search box gets a different query every time. Benchmarking one fixed query measures one cached path; replaying the words people search for measures the index.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/replay-search-queries" title="load_catalog.py loads 10,000 movies and idx:perf:movies; valkey-benchmark substitutes each CSV row's word and genre into FT.SEARCH" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/replay-search-queries">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    csv[["queries.csv<br/>word, genre"]]
    bm["valkey-benchmark<br/>--dataset"]
    idx[("idx:perf:movies<br/>10,000 movies")]
    csv -->|"500 rows"| bm
    bm -->|"FT.SEARCH"| idx
```

</details>

## Do it

1. `load_catalog.py` reads the 10,000 most-voted movies from the dataset the instance downloaded (the same files as the [Valkey Search](../../03-valkey-search/) module), writes them under `perf:movie:` with their embeddings, creates `idx:perf:movies`, and writes 500 searches: the longest word of a random title, and that movie's first genre. Its own prefix and index leave the Search module's keys alone.

<!-- source: workshops/performance-testing/load_catalog.py -->

<details class="vk-expand"><summary>Complete file: load_catalog.py (shipped, read only)</summary>

```python showLineNumbers
"""Load a small movie catalog with embeddings under perf:movie:, index it, and write search queries to replay.

  uv run python load_catalog.py [--limit 10000]

Reads the TMDB dataset the workshop instance downloads (the same files as the Valkey Search
module, TMDB_DATASET_DIR), keeps the --limit most-voted movies, and writes:

  perf:movie:<tmdb_id>   HASH: title, overview, genres_tags, release_year, vote_average,
                         vote_count, embedding (1024 x FLOAT32, Qwen3-Embedding-0.6B)
  idx:perf:movies        the index: TEXT, TAG, NUMERIC and an HNSW VECTOR field
  .runtime/queries.csv   500 searches (a title word and a genre) for valkey-benchmark --dataset
  .runtime/catalog.json  how many movies, and how much Valkey Search memory they added (for size.py)

It uses its own prefix and index, so it does not touch the Search module's movie: keys.
"""

from __future__ import annotations

import argparse
import asyncio
import csv
import json
import os
import random
import re
import time
from pathlib import Path

import numpy as np
import pyarrow.compute as pc
import pyarrow.parquet as pq
from glide import Batch

from common import DIMENSIONS, MOVIES, MOVIES_INDEX, connect, console, info_fields, text

COLUMNS = ["id", "title", "overview", "genres", "release_date", "vote_average", "vote_count"]
SCHEMA = [
    "title", "TEXT", "overview", "TEXT",
    "genres_tags", "TAG", "SEPARATOR", ",",
    "release_year", "NUMERIC", "vote_average", "NUMERIC", "vote_count", "NUMERIC",
    "embedding", "VECTOR", "HNSW", "10", "TYPE", "FLOAT32", "DIM", str(DIMENSIONS),
    "DISTANCE_METRIC", "COSINE", "M", "16", "EF_CONSTRUCTION", "200",
]
QUERIES = Path(".runtime/queries.csv")
CATALOG = Path(".runtime/catalog.json")
# The index's stop words of four letters or more (FT.INFO lists them): a query of only a stop word is a syntax error.
STOP_WORDS = {"into", "such", "that", "their", "then", "there", "these", "they", "this", "will", "with"}

def dataset_dir() -> Path:
    return Path(os.environ.get("TMDB_DATASET_DIR", "~/workshop/datasets/tmdb-movies/build/dataset")).expanduser()

def most_voted(limit: int):
    table = pq.read_table(dataset_dir() / "movies.parquet", columns=COLUMNS)
    order = pc.sort_indices(table, sort_keys=[("vote_count", "descending"), ("id", "ascending")])
    return pc.take(table, order[:limit])

def embeddings(ids) -> dict[int, bytes]:
    """FLOAT32 bytes per movie id; the files store float16, Valkey Search indexes FLOAT32."""
    vectors: dict[int, bytes] = {}
    for part in sorted(dataset_dir().glob("embeddings-*.parquet")):
        table = pq.read_table(part)
        table = table.filter(pc.is_in(table["id"], value_set=ids))
        flat = table["embedding"].combine_chunks().flatten().to_numpy(zero_copy_only=False)
        for movie_id, row in zip(table["id"].to_pylist(), flat.reshape(-1, DIMENSIONS).astype(np.float32)):
            vectors[movie_id] = row.tobytes()
    return vectors

def fields(movie: dict, vector: bytes | None) -> dict:
    genres = [g.strip() for g in (movie["genres"] or "").split(",") if g.strip()]
    out = {"title": movie["title"] or "", "overview": movie["overview"] or "", "genres_tags": ",".join(genres),
           "vote_average": str(movie["vote_average"]), "vote_count": str(movie["vote_count"])}
    if movie["release_date"] is not None:
        out["release_year"] = str(movie["release_date"].year)
    if vector is not None:
        out["embedding"] = vector
    return out

def queries(movies: list[dict], n: int = 500, seed: int = 18) -> list[tuple[str, str]]:
    """(word, genre) pairs: the longest plain word of a random title that is not a stop word, and the movie's first genre."""
    rng, out = random.Random(seed), []
    candidates = [m for m in movies if m["genres"]]
    while len(out) < n and candidates:
        movie = rng.choice(candidates)
        words = [w for w in (w.lower() for w in re.findall(r"[A-Za-z]{4,}", movie["title"] or "")) if w not in STOP_WORDS]
        if words:
            out.append((max(words, key=len), movie["genres"].split(",")[0].strip()))
    return out

async def search_memory(client) -> int:
    """Valkey Search's memory (INFO search), which holds the indexes and the vectors."""
    return int(info_fields(await client.custom_command(["INFO", "search"])).get("search_used_memory_bytes", "0"))

async def wait_for_index(client) -> float:
    started = time.monotonic()
    while True:
        reply = await client.custom_command(["FT.INFO", MOVIES_INDEX])
        info = reply if isinstance(reply, dict) else dict(zip(reply[::2], reply[1::2]))
        info = {text(k): v for k, v in info.items()}
        if text(info.get("backfill_in_progress")) == "0" or text(info.get("state")) == "ready":
            return time.monotonic() - started
        await asyncio.sleep(0.5)

async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--limit", type=int, default=10_000, help="number of most-voted movies to load")
    args = parser.parse_args()

    started = time.monotonic()
    table = most_voted(args.limit)
    movies = table.to_pylist()
    vectors = embeddings(table["id"])
    console.print(f"read {len(movies):,} movies and {len(vectors):,} embeddings in {time.monotonic() - started:.1f} s")

    client = await connect("perf-load", timeout_ms=60_000)
    before = await search_memory(client)
    started = time.monotonic()
    for i in range(0, len(movies), 500):
        batch = Batch(is_atomic=False)
        for movie in movies[i:i + 500]:
            batch.hset(f"{MOVIES}{movie['id']}", fields(movie, vectors.get(movie["id"])))
        await client.exec(batch, raise_on_error=True)
    console.print(f"wrote {len(movies):,} hashes under {MOVIES} in {time.monotonic() - started:.1f} s")

    existing = {text(name) for name in await client.custom_command(["FT._LIST"])}
    if MOVIES_INDEX not in existing:
        await client.custom_command(["FT.CREATE", MOVIES_INDEX, "ON", "HASH", "PREFIX", "1", MOVIES, "SCHEMA", *SCHEMA])
    console.print(f"{MOVIES_INDEX} ready after {await wait_for_index(client):.1f} s of backfill")
    index_bytes = await search_memory(client) - before
    await client.close()
    console.print(f"Valkey Search memory grew by {index_bytes / 2**20:,.1f} MB")

    QUERIES.parent.mkdir(exist_ok=True)
    with QUERIES.open("w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["word", "genre"])
        writer.writerows(queries(movies))
    CATALOG.write_text(json.dumps({"movies": len(movies), "index_bytes": index_bytes}) + "\n")
    console.print(f"wrote {QUERIES} (500 searches) and {CATALOG}")

if __name__ == "__main__":
    asyncio.run(main())
```

</details>

2. Load the catalog (about 10 seconds):

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

load_catalog.py is a program; run it in the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
uv run python load_catalog.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
read 10,000 movies and 9,999 embeddings in 1.8 s
wrote 10,000 hashes under perf:movie: in 0.2 s
idx:perf:movies ready after 2.0 s of backfill
Valkey Search memory grew by 102.6 MB
wrote .runtime/queries.csv (500 searches) and .runtime/catalog.json
```

</details>

</div>

</div>

```bash
head -5 .runtime/queries.csv
```

<details class="vk-expand"><summary>Expected output</summary>

```text
word,genre
minutes,Action
labyrinth,Adventure
line,Thriller
africa,Comedy
```

</details>

3. Open a console on the Workshop connection. Run one of those searches by hand:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/replay-search-queries.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/18-performance-testing/replay-search-queries.mp4). Recorded with rrweb on the workshop instance.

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
FT._LIST
```

![What FT._LIST does: The module's index](/static/diagrams/lessons/18-performance-testing/replay-search-queries-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) idx:perf:movies
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/replay-search-queries/01.mp4" aria-label="Valkey Admin sending FT._LIST and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT._LIST in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/replay-search-queries/01.mp4)

</details>

```bash
FT.SEARCH idx:perf:movies '@title:rings @genres_tags:{Fantasy}' RETURN 1 title LIMIT 0 3
```

![What FT.SEARCH does: A title word and a genre filter](/static/diagrams/lessons/18-performance-testing/replay-search-queries-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 6
2) "perf:movie:566525"
3) 1) "title"
   2) "Shang-Chi and the Legend of the Ten Rings"
4) "perf:movie:120"
5) 1) "title"
   2) "The Lord of the Rings: The Fellowship of the Ring"
6) "perf:movie:839033"
7) 1) "title"
   2) "The Lord of the Rings: The War of the Rohirrim"
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/replay-search-queries/02.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/replay-search-queries/02.mp4)

</details>

4. `--dataset` loads a CSV file whose first line names the columns; in the command, `__field:word__` and `__field:genre__` take the values of the next row. `bench.sh` copies the file into the container first:

5. Replay the 500 searches for 10 seconds with 20 clients:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

valkey-benchmark runs in the terminal; Valkey Admin cannot start it. Use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
./bench.sh --dataset .runtime/queries.csv -c 20 --duration 10 FT.SEARCH idx:perf:movies '@title:__field:word__ @genres_tags:{__field:genre__}' RETURN 1 title LIMIT 0 10
```

![What the program returns: Real search terms against the index](/static/diagrams/lessons/18-performance-testing/replay-search-queries-commands/step-03.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
Summary:
  throughput summary: 36366.40 requests per second
  latency summary (msec):
          avg       min       p50       p95       p99     p99.9       max
        0.521     0.088     0.535     0.663     0.759     1.263     2.447
```

</details>

Each search does far more work than a `GET`: fewer per second, and p50 in fractions of a millisecond.

</div>

</div>

:::caution[valkey-benchmark stops at the first error]
A query of only a stop word (`this`, `with`, ... `FT.INFO` lists them) is a syntax error in Valkey Search, and valkey-benchmark exits at the first error reply. `load_catalog.py` leaves stop words out of the file; check your own query files the same way.
:::

## Check

The second row of `queries.csv` finds its movie:

```bash
FT.SEARCH idx:perf:movies '@title:labyrinth @genres_tags:{Adventure}' RETURN 1 title LIMIT 0 3
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 1
2) "perf:movie:13597"
3) 1) "title"
   2) "Labyrinth"
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/replay-search-queries/03.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/replay-search-queries/03.mp4)

</details>

## Why it works

`--dataset` turns a file of real inputs into a benchmark: every query differs, so the index does the work it does in production, instead of answering one query from a warm path. Valkey Search runs queries on its own threads, so their cost shows as throughput per query and in `search_*` fields of `INFO search`; keep the query mix from production in the file, rare expensive queries included.

## Next

[6. Replay vector queries with GLIDE](../6-replay-vector-queries/)
