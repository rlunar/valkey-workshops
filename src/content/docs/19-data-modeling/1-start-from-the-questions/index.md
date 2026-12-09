---
title: 1. Start from the questions, not the data
sidebar:
  order: 2010
---

## Outcome

You can list the questions an application asks, say what each one needs (a result, a rate, a freshness), and load the streaming service this module answers them on.

**Time:** 10 minutes

## Real-life use case

A streaming service stores 10,000 movies and 344,162 watches. Engineers can model that data in a dozen ways. The right one depends on what the service asks of it, how often, and how fast: a movie page a thousand times a second needs a different shape than a monthly report.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/19-data-modeling/start-from-the-questions" title="Six questions are answered two ways from one dataset: plain structures kept next to the hashes, and Valkey Search indexes over them" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/19-data-modeling/start-from-the-questions">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    q(["Six questions<br/>rate, shape, freshness"])
    plain[("Plain structures<br/>hash, set, sorted set")]
    search[("Valkey Search<br/>idx:dm:movies, watch")]
    a[["Answers<br/>same result?"]]
    q -->|"a command"| plain
    q -->|"a query"| search
    plain -->|"answer"| a
    search -->|"answer"| a
```

</details>

## Do it

The service asks six questions. For each, write down what it needs before choosing a structure:

| # | Question | Result | Asked | Must be |
| --- | --- | --- | --- | --- |
| 1 | Show the page of movie 603 | one record | thousands a second | exact, instant |
| 2 | Has user 42 watched movie 9598? | yes or no | on every page | exact, instant |
| 3 | How many movies are Action and Crime? | a count, or a list | on every browse page | exact, a second old is fine |
| 4 | Which 10 movies are watched most? | 10 rows | on the home page | live, as watches arrive |
| 5 | Dramas of 1990 to 1999 rated 7.5 or more, best first | a list | a new filter every day | exact |
| 6 | Movies like this one | 6 movies | on every movie page | approximate is fine |

The first four have one answer each and are asked all the time: a structure kept for exactly that question answers in a microsecond. The last two change shape (new filters, new meanings): they need a query language. Lessons 2 to 5 answer them both ways and compare; lesson 6 adds up what each way costs; lesson 7 turns it into a guide.

1. Open a terminal and go to the project:

```bash
cd ~/workshop/workshops/data-modeling
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

2. Install the locked dependencies, and create the private `.env` with the instance's Valkey password, without printing it:

```bash
uv sync --locked
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Resolved 25 packages in 0.53ms
Installed 19 packages in 10ms
```

</details>

<!-- source: workshops/data-modeling/setup_env.py -->

<details class="vk-expand"><summary>Complete file: setup_env.py (shipped, read only)</summary>

```python showLineNumbers
"""Create private workshop settings without printing credentials."""

from pathlib import Path
import os
import secrets

from dotenv import dotenv_values, set_key
from rich.console import Console

def provisioned_password(destination: Path) -> str | None:
    explicit = os.environ.get("WORKSHOP_CREDENTIALS_FILE")
    candidates = [Path(explicit).expanduser()] if explicit else []
    parent = destination.resolve().parent
    candidates.extend(folder / ".valkey.env" for folder in (parent, *parent.parents))
    candidates.extend(
        [
            Path.home() / "workshop/.valkey.env",
            Path.home() / "workshop/valkey/.valkey.env",
        ]
    )
    for candidate in dict.fromkeys(candidates):
        if candidate.is_file():
            password = dotenv_values(candidate).get("VALKEY_PASSWORD")
            if password:
                return password
    return None

def main() -> None:
    destination = Path(os.environ.get("WORKSHOP_ENV_FILE", ".env"))
    if not destination.exists():
        destination.write_text(Path(".env.example").read_text())
    destination.chmod(0o600)
    if not dotenv_values(destination).get("VALKEY_PASSWORD"):
        password = (
            os.environ.get("VALKEY_PASSWORD")
            or provisioned_password(destination)
            or secrets.token_urlsafe(32)
        )
        set_key(destination, "VALKEY_PASSWORD", password)
    Console().print(f"[green]Private configuration ready:[/green] {destination}")

if __name__ == "__main__":
    main()
```

</details>

```bash
uv run python setup_env.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Private configuration ready: .env
```

</details>

3. `load_streaming.py` reads the 10,000 most-voted movies and the watches that users 1 to 20,000 made of them from the dataset the instance downloaded (the one of the [Valkey Search](../../03-valkey-search/) module), and writes one copy of the data in the shapes both ways read:

| Key | Type | Read by |
| --- | --- | --- |
| `dm:movie:<id>` | hash: title, tmdb_id, genres_tags, release_year, vote_average, vote_count, overview, embedding | both |
| `dm:watch:<user>:<seq>` | hash: user_id, tmdb_id, rating, watched_at, primary_genre | Search |
| `dm:genre:<name>` | set of movie ids | plain |
| `dm:seen:<user>` | set of the movie ids a user watched | plain |
| `dm:views` | sorted set: movie id to number of watches | plain |
| `dm:years`, `dm:ratings` | sorted sets: movie id to release year and vote average | plain |

and two indexes, `idx:dm:movies` and `idx:dm:watch`. The sets and sorted sets are the extra structures an application keeps next to the hashes. The core of the write path:

```python
batch.hset(f"{WATCH}{user}:{seq}", {"user_id": ..., "tmdb_id": ..., "rating": ...})   # Search indexes this hash
seen[user].append(str(tmdb_id))                       # then one SADD per user: the plain structure
views[str(tmdb_id)] += 1                              # then one ZADD of all the counts: the plain structure
```

<!-- source: workshops/data-modeling/load_streaming.py -->

<details class="vk-expand"><summary>Complete file: load_streaming.py (shipped, read only)</summary>

```python showLineNumbers
"""Load a small streaming service under dm:, once, in the shapes both ways need.

  uv run python load_streaming.py [--movies 10000] [--users 20000]

Reads the TMDB dataset the workshop instance downloads (TMDB_DATASET_DIR, the same files as the
Valkey Search module): the --movies most-voted movies, and the watches that users 1..--users made
of them. It writes, for the same data:

  what Valkey Search reads            dm:movie:<id> and dm:watch:<user>:<seq> hashes
  what plain structures read          dm:genre:<name> and dm:seen:<user> sets, dm:views, dm:years and
                                      dm:ratings sorted sets
  the two indexes                     idx:dm:movies (text, tags, numbers, vectors), idx:dm:watch
                                      (.runtime/indexes.json records how much memory each index added)

The sets and sorted sets are the extra structures an application keeps next to the hashes so that
each question has a command that answers it directly.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import time
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import pyarrow.compute as pc
import pyarrow.parquet as pq
from glide import Batch

from common import (DIMENSIONS, GENRE, MOVIE, MOVIES_INDEX, RATINGS, SEEN, VIEWS, WATCH, WATCH_INDEX, YEARS, connect, console,
                    dataset_dir, info_fields, pairs, text)

MOVIE_COLUMNS = ["id", "title", "overview", "genres", "release_date", "vote_average", "vote_count"]
MOVIE_SCHEMA = [
    "title", "TEXT", "overview", "TEXT", "tmdb_id", "NUMERIC",
    "genres_tags", "TAG", "SEPARATOR", ",",
    "release_year", "NUMERIC", "vote_average", "NUMERIC", "vote_count", "NUMERIC",
    "embedding", "VECTOR", "HNSW", "10", "TYPE", "FLOAT32", "DIM", str(DIMENSIONS),
    "DISTANCE_METRIC", "COSINE", "M", "16", "EF_CONSTRUCTION", "200",
]
RUNTIME = Path(".runtime")
WATCH_SCHEMA = ["user_id", "NUMERIC", "tmdb_id", "NUMERIC", "rating", "NUMERIC", "watched_at", "NUMERIC", "primary_genre", "TAG"]

def genres_of(value: str | None) -> list[str]:
    return [g.strip() for g in (value or "").split(",") if g.strip()]

def most_voted(limit: int):
    table = pq.read_table(dataset_dir() / "movies.parquet", columns=MOVIE_COLUMNS)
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

def movie_hash(movie: dict, vector: bytes | None) -> dict:
    fields = {"title": movie["title"] or "", "overview": movie["overview"] or "", "tmdb_id": str(movie["id"]),
              "genres_tags": ",".join(genres_of(movie["genres"])), "vote_average": str(movie["vote_average"]),
              "vote_count": str(movie["vote_count"])}
    if movie["release_date"] is not None:
        fields["release_year"] = str(movie["release_date"].year)
    if vector is not None:
        fields["embedding"] = vector
    return fields

async def run(client, batch: Batch) -> None:
    await client.exec(batch, raise_on_error=True)

async def load_movies(client, movies: list[dict], vectors: dict[int, bytes]) -> None:
    by_genre: dict[str, list[str]] = defaultdict(list)
    years: dict[str, int] = {}
    ratings: dict[str, float] = {}
    for i in range(0, len(movies), 500):
        batch = Batch(is_atomic=False)
        for movie in movies[i:i + 500]:
            batch.hset(f"{MOVIE}{movie['id']}", movie_hash(movie, vectors.get(movie["id"])))
        await run(client, batch)
    for movie in movies:
        mid = str(movie["id"])
        for genre in genres_of(movie["genres"]):
            by_genre[genre].append(mid)
        if movie["release_date"] is not None:
            years[mid] = movie["release_date"].year
        ratings[mid] = float(movie["vote_average"])
    batch = Batch(is_atomic=False)
    for genre, ids in by_genre.items():
        batch.sadd(f"{GENRE}{genre}", ids)
    batch.zadd(YEARS, {k: float(v) for k, v in years.items()})
    batch.zadd(RATINGS, ratings)
    await run(client, batch)

async def load_watches(client, watches: list[dict], genre_of: dict[int, str]) -> Counter:
    views: Counter = Counter()
    seen: dict[int, list[str]] = defaultdict(list)
    for i in range(0, len(watches), 2000):
        batch = Batch(is_atomic=False)
        for w in watches[i:i + 2000]:
            batch.hset(f"{WATCH}{w['user_id']}:{w['watch_seq']}",
                       {"user_id": str(w["user_id"]), "tmdb_id": str(w["tmdb_id"]), "rating": str(w["rating"]),
                        "watched_at": str(int(w["watched_at"].timestamp())), "primary_genre": genre_of.get(w["tmdb_id"], "")})
            views[str(w["tmdb_id"])] += 1
            seen[w["user_id"]].append(str(w["tmdb_id"]))
        await run(client, batch)
    for i, (user, ids) in enumerate(seen.items()):
        if i % 1000 == 0:
            batch = Batch(is_atomic=False)
        batch.sadd(f"{SEEN}{user}", ids)
        if i % 1000 == 999 or i == len(seen) - 1:
            await run(client, batch)
    await client.zadd(VIEWS, {k: float(v) for k, v in views.items()})
    return views

async def search_memory(client) -> int:
    """Valkey Search's memory (INFO search): the indexes, their vectors and their graphs."""
    return int(info_fields(await client.custom_command(["INFO", "search"])).get("search_used_memory_bytes", "0"))

async def wait_for(client, index: str) -> None:
    while True:
        info = pairs(await client.custom_command(["FT.INFO", index]))
        if text(info.get("backfill_in_progress")) == "0" or text(info.get("state")) == "ready":
            return
        await asyncio.sleep(0.5)

async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--movies", type=int, default=10_000, help="number of most-voted movies")
    parser.add_argument("--users", type=int, default=20_000, help="users 1..N, and their watches of those movies")
    args = parser.parse_args()

    started = time.monotonic()
    table = most_voted(args.movies)
    movies = table.to_pylist()
    genre_of = {m["id"]: (genres_of(m["genres"]) or [""])[0] for m in movies}
    watches = pq.read_table(dataset_dir() / "watch_history.parquet", columns=["user_id", "watch_seq", "tmdb_id", "rating", "watched_at"])
    watches = watches.filter(pc.and_(pc.less_equal(watches["user_id"], args.users), pc.is_in(watches["tmdb_id"], value_set=table["id"])))
    console.print(f"read {len(movies):,} movies and {watches.num_rows:,} watches in {time.monotonic() - started:.1f} s")

    client = await connect("dm-load", timeout_ms=120_000)
    started = time.monotonic()
    await load_movies(client, movies, embeddings(table["id"]))
    console.print(f"wrote the movies, their genre sets, dm:years and dm:ratings in {time.monotonic() - started:.1f} s")
    started = time.monotonic()
    views = await load_watches(client, watches.to_pylist(), genre_of)
    console.print(f"wrote {watches.num_rows:,} watch hashes, {len({w for w in watches['user_id'].to_pylist()}):,} dm:seen sets and dm:views "
                  f"({len(views):,} movies) in {time.monotonic() - started:.1f} s")

    existing = {text(name) for name in await client.custom_command(["FT._LIST"])}
    grown = {}
    for index, prefix, schema in ((MOVIES_INDEX, MOVIE, MOVIE_SCHEMA), (WATCH_INDEX, WATCH, WATCH_SCHEMA)):
        started, before = time.monotonic(), await search_memory(client)
        if index not in existing:
            await client.custom_command(["FT.CREATE", index, "ON", "HASH", "PREFIX", "1", prefix, "SCHEMA", *schema])
        await wait_for(client, index)
        grown[index] = await search_memory(client) - before
        console.print(f"{index} ready after {time.monotonic() - started:.1f} s of backfill; Valkey Search memory grew by {grown[index] / 2**20:,.1f} MB")
    RUNTIME.mkdir(exist_ok=True)
    (RUNTIME / "indexes.json").write_text(json.dumps(grown) + "\n")
    await client.close()

if __name__ == "__main__":
    asyncio.run(main())
```

</details>

4. Load it (about 15 seconds):

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

This is a program; run it in the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
uv run python load_streaming.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
read 10,000 movies and 344,162 watches in 0.3 s
wrote the movies, their genre sets, dm:years and dm:ratings in 1.6 s
wrote 344,162 watch hashes, 19,849 dm:seen sets and dm:views (9,996 movies) in 5.1 s
idx:dm:movies ready after 4.0 s of backfill; Valkey Search memory grew by 102.7 MB
idx:dm:watch ready after 6.1 s of backfill; Valkey Search memory grew by 148.4 MB
```

</details>

Your times differ. The two indexes are created last: Valkey Search then reads every existing hash once (the backfill), faster than updating an index on each of 344,162 writes.

</div>

</div>

5. Open a console on the Workshop connection and look at what was loaded:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/start-from-the-questions.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/19-data-modeling/start-from-the-questions.mp4). Recorded with rrweb on the workshop instance.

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
TYPE dm:movie:603
```

![What TYPE does: A movie is a hash](/static/diagrams/lessons/19-data-modeling/start-from-the-questions-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
hash
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/start-from-the-questions/01.mp4" aria-label="Valkey Admin sending TYPE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TYPE in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/start-from-the-questions/01.mp4)

</details>

```bash
SCARD dm:genre:Action
```

![What SCARD does: The Action set holds 2,315 movie ids](/static/diagrams/lessons/19-data-modeling/start-from-the-questions-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2315
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/start-from-the-questions/02.mp4" aria-label="Valkey Admin sending SCARD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCARD in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/start-from-the-questions/02.mp4)

</details>

```bash
ZCARD dm:views
```

![What ZCARD does: 9,996 movies have at least one watch](/static/diagrams/lessons/19-data-modeling/start-from-the-questions-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 9996
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/start-from-the-questions/03.mp4" aria-label="Valkey Admin sending ZCARD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZCARD in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/start-from-the-questions/03.mp4)

</details>

```bash
FT._LIST
```

![What FT._LIST does: Both indexes exist](/static/diagrams/lessons/19-data-modeling/start-from-the-questions-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) idx:dm:movies
2) idx:dm:watch
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/start-from-the-questions/04.mp4" aria-label="Valkey Admin sending FT._LIST and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT._LIST in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/start-from-the-questions/04.mp4)

</details>

## Check

The database holds the 374,033 keys of the module (10,000 movies, 344,162 watches, 19,849 `dm:seen` sets, 19 genre sets and 3 sorted sets). If the server holds keys of other modules, the number is higher:

```bash
DBSIZE
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 374033
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/start-from-the-questions/05.mp4" aria-label="Valkey Admin sending DBSIZE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch DBSIZE in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/start-from-the-questions/05.mp4)

</details>

## Why it works

A structure answers a question quickly when its layout matches the question: a set for "is it in", a sorted set for "which is highest". Each structure you keep is one more write path to maintain, so keep the ones your frequent questions need, and use a query language for the questions you cannot list in advance. Write the questions down first, with their rate and freshness: the table is the design.

## Next

[2. Lookup by id: a hash](../2-lookup-by-id/)
