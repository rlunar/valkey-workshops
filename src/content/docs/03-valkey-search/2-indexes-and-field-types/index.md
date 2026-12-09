---
title: 2. Indexes and field types
sidebar:
  order: 320
---

## Outcome

You can create a Valkey Search index over existing hashes, choose a field type for each field, and tell when the index is ready.

**Time:** 8 minutes

## Real-life use case

A catalog team decides which fields users can search by words, filter by exact value, filter by range, or match by meaning. In Valkey Search that decision is the index schema: one `FT.CREATE` per index, over hashes that already exist.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/indexes-and-field-types" title="FT.CREATE idx:movies declares TEXT, TAG, NUMERIC and VECTOR fields over every movie: hash" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/indexes-and-field-types">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["FT.CREATE idx:movies ON HASH PREFIX 1 movie: SCHEMA title TEXT overview TEXT tagline TEXT genres_tags TAG SEPARATOR , keywords_tags TAG SEPARATOR , cast_tags TAG SEPARATOR , director_tags TAG SEPARATOR , production_countries_tags TAG SEPARATOR , spoken_languages_tags TAG SEPARATOR , original_language TAG imdb_id TAG certification_us TAG status TAG vote_average NUMERIC vote_count NUMERIC popularity NUMERIC runtime NUMERIC revenue NUMERIC budget NUMERIC imdb_rating NUMERIC imdb_votes NUMERIC release_year NUMERIC embedding VECTOR HNSW 10 TYPE FLOAT32 DIM 1024 DISTANCE_METRIC COSINE M 16 EF_CONSTRUCTION 200<br/>→ OK"]
    s2["FT.CREATE idx:watch ON HASH PREFIX 1 user: SCHEMA user_id NUMERIC tmdb_id TAG imdb_id TAG rating NUMERIC watched_at NUMERIC genres_tags TAG SEPARATOR , primary_genre TAG<br/>→ OK"]
    s3["FT._LIST<br/>→ 2 items"]
    s4["FT.INFO idx:movies<br/>→ 38 items"]
    s5["FT.SEARCH idx:movies '@homepage:{x}' LIMIT 0 0<br/>→ (error) Invalid filter expression: `@ho…"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/indexes-and-field-types.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/03-valkey-search/indexes-and-field-types.mp4). Recorded with rrweb on the workshop instance.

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

Paste one command at a time at the prompt. Keep this terminal open and run `uv` commands in a second one (**Terminal** → **New Terminal** in code-server).

</div>

</div>

2. Create the movie index. One field type per kind of question:

| Type | Fields | A query can |
| --- | --- | --- |
| `TEXT` | `title`, `overview`, `tagline` | match words, phrases and word prefixes |
| `TAG` | genres, keywords, cast, director, countries, languages, ids | match one exact value; `SEPARATOR ,` splits `Action,Comedy` into two tags |
| `NUMERIC` | ratings, votes, popularity, runtime, money, `release_year` | match ranges and sort |
| `VECTOR` | `embedding` | find the nearest vectors (lesson 6) |

`HNSW` builds a graph in which each vector links to its `M` (16) nearest neighbours; `DIM 1024` and `TYPE FLOAT32` must match the 4,096 bytes in each hash. Paste the whole line:

```bash
FT.CREATE idx:movies ON HASH PREFIX 1 movie: SCHEMA title TEXT overview TEXT tagline TEXT genres_tags TAG SEPARATOR , keywords_tags TAG SEPARATOR , cast_tags TAG SEPARATOR , director_tags TAG SEPARATOR , production_countries_tags TAG SEPARATOR , spoken_languages_tags TAG SEPARATOR , original_language TAG imdb_id TAG certification_us TAG status TAG vote_average NUMERIC vote_count NUMERIC popularity NUMERIC runtime NUMERIC revenue NUMERIC budget NUMERIC imdb_rating NUMERIC imdb_votes NUMERIC release_year NUMERIC embedding VECTOR HNSW 10 TYPE FLOAT32 DIM 1024 DISTANCE_METRIC COSINE M 16 EF_CONSTRUCTION 200
```

![What FT.CREATE does: One TEXT, TAG, NUMERIC or VECTOR entry per hash field; fields not listed are stored but not searchable](/static/diagrams/lessons/03-valkey-search/indexes-and-field-types/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/indexes-and-field-types/01.mp4" aria-label="Valkey Admin sending FT.CREATE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.CREATE in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/indexes-and-field-types/01.mp4)

[Watch FT.CREATE in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/indexes-and-field-types&step=1)

</details>

3. Create the watch index. A user's history is a range on `user_id`, so `user_id` is NUMERIC:

```bash
FT.CREATE idx:watch ON HASH PREFIX 1 user: SCHEMA user_id NUMERIC tmdb_id TAG imdb_id TAG rating NUMERIC watched_at NUMERIC genres_tags TAG SEPARATOR , primary_genre TAG
```

![What FT.CREATE does: The watch index reads every user: key; user_id and rating are numbers, the movie and genres are tags](/static/diagrams/lessons/03-valkey-search/indexes-and-field-types/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/indexes-and-field-types/02.mp4" aria-label="Valkey Admin sending FT.CREATE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.CREATE in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/indexes-and-field-types/02.mp4)

[Watch FT.CREATE in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/indexes-and-field-types&step=2)

</details>

```bash
FT._LIST
```

![What FT._LIST does: Both indexes exist](/static/diagrams/lessons/03-valkey-search/indexes-and-field-types/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) idx:movies
2) idx:watch
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/indexes-and-field-types/03.mp4" aria-label="Valkey Admin sending FT._LIST and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT._LIST in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/indexes-and-field-types/03.mp4)

[Watch FT._LIST in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/indexes-and-field-types&step=3)

</details>

Right after the two `FT.CREATE` commands, Valkey can stop answering for several seconds while the backfill starts and the vector index reserves memory for 245,760 vectors. A command sent meanwhile waits for it: in the recording, `FT._LIST` took 4.6 seconds. Create large indexes before traffic arrives, or on a replica.

4. Wait for the backfill. `FT.CREATE` returns at once; Valkey Search then scans the existing keys in the background and indexes each one that matches the prefix. `movies.py index` creates any index that is missing (here both exist) and polls `FT.INFO` until each one reports `state ready`:

| Function | What it does |
| --- | --- |
| `exists()` | `FT._LIST`, and looks for the index name |
| `create()` | `FT.CREATE <index> ON HASH PREFIX 1 <prefix> SCHEMA …`, unless the index exists |
| `wait()` | `FT.INFO` once a second until `state` is `ready`; prints the progress every 10 seconds, and waits when Valkey is too busy to answer |

The core of `wait()`:

```python
details = pairs(client.custom_command(["FT.INFO", index]))
if details.get("state") == "ready" or details.get("backfill_in_progress") == "0":
    return details                       # every existing key is indexed
```

<!-- source: workshops/recommendations/indexes.py -->

<details class="vk-expand"><summary>Complete implementation · indexes.py, used by movies.py index</summary>

```python showLineNumbers
"""Create, inspect and drop the workshop's Valkey Search indexes.

idx:movies  every movie:* hash: TEXT title/overview/tagline, TAG genres,
            keywords, cast, director, language, countries and ids, NUMERIC
            scores, counts and year, and an HNSW VECTOR over the embedding
idx:watch   every user:* watch hash: NUMERIC user, rating and time, TAG movie
            ids and genres, for per-user history and catalog-wide analytics
"""

from __future__ import annotations

import time

from glide_sync import TimeoutError as GlideTimeoutError

from common import (
    DIMENSIONS,
    MOVIE_PREFIX,
    MOVIES_INDEX,
    WATCH_COUNTS,
    WATCH_INDEX,
    WATCH_PREFIX,
    console,
    pairs,
    run,
    text,
)

MOVIE_SCHEMA = [
    "title", "TEXT", "overview", "TEXT", "tagline", "TEXT",
    "genres_tags", "TAG", "SEPARATOR", ",",
    "keywords_tags", "TAG", "SEPARATOR", ",",
    "cast_tags", "TAG", "SEPARATOR", ",",
    "director_tags", "TAG", "SEPARATOR", ",",
    "production_countries_tags", "TAG", "SEPARATOR", ",",
    "spoken_languages_tags", "TAG", "SEPARATOR", ",",
    "original_language", "TAG", "imdb_id", "TAG", "certification_us", "TAG", "status", "TAG",
    "vote_average", "NUMERIC", "vote_count", "NUMERIC", "popularity", "NUMERIC",
    "runtime", "NUMERIC", "revenue", "NUMERIC", "budget", "NUMERIC",
    "imdb_rating", "NUMERIC", "imdb_votes", "NUMERIC", "release_year", "NUMERIC",
    # HNSW: approximate nearest neighbours in a layered graph. M (links per node)
    # and EF_CONSTRUCTION trade memory and build time for recall; these are the defaults.
    "embedding", "VECTOR", "HNSW", "10", "TYPE", "FLOAT32", "DIM", str(DIMENSIONS),
    "DISTANCE_METRIC", "COSINE", "M", "16", "EF_CONSTRUCTION", "200",
]

WATCH_SCHEMA = [
    "user_id", "NUMERIC", "tmdb_id", "TAG", "imdb_id", "TAG",
    "rating", "NUMERIC", "watched_at", "NUMERIC",
    "genres_tags", "TAG", "SEPARATOR", ",", "primary_genre", "TAG",
]

def exists(client, index: str) -> bool:
    return index.encode() in {name if isinstance(name, bytes) else name.encode() for name in run(client, "FT._LIST")}

def create(client, index: str, prefix: str, schema: list[str]) -> None:
    if exists(client, index):
        console.print(f"{index} already exists")
        return
    run(client, "FT.CREATE", index, "ON", "HASH", "PREFIX", "1", prefix, "SCHEMA", *schema)

def create_all(client) -> None:
    create(client, MOVIES_INDEX, MOVIE_PREFIX, MOVIE_SCHEMA)
    create(client, WATCH_INDEX, WATCH_PREFIX, WATCH_SCHEMA)

def info(client, index: str) -> dict[str, str]:
    return pairs(run(client, "FT.INFO", index))

def wait(client, index: str, poll_seconds: float = 10.0) -> dict[str, str]:
    """Poll FT.INFO until the background backfill has indexed every existing key.

    Polls every second and reports progress every `poll_seconds`.
    """
    started = reported = time.monotonic()
    while True:
        try:
            details = pairs(client.custom_command(["FT.INFO", index]))
        except GlideTimeoutError:
            # The backfill can keep Valkey busy for longer than one request timeout.
            console.print(f"{index}: Valkey is busy, waiting")
            continue
        if details.get("state") == "ready" or details.get("backfill_in_progress") == "0":
            console.print(f"{index}: {int(details.get('num_docs', 0)):,} documents, ready after "
                          f"{time.monotonic() - started:.0f} s")
            return details
        if time.monotonic() - reported >= poll_seconds:
            reported = time.monotonic()
            percent = float(details.get("backfill_complete_percent", 0)) * 100
            console.print(f"{index}: backfill {percent:.0f}%, {int(details.get('num_docs', 0)):,} documents so far")
        time.sleep(1)

def drop(client, index: str) -> None:
    """FT.DROPINDEX removes the index only; the hashes stay."""
    if exists(client, index):
        run(client, "FT.DROPINDEX", index)

def summary(client, index: str) -> dict[str, str]:
    details = info(client, index)
    keep = ("index_name", "num_docs", "num_records", "state", "backfill_complete_percent", "hash_indexing_failures")
    return {k: text(details.get(k)) for k in keep if k in details}

def delete_keys(client, *, count: int = 5000) -> int:
    """UNLINK every movie, watch and counter key, a SCAN page at a time.

    SCAN visits the keyspace in small steps and UNLINK frees memory in the
    background, so other clients keep being served while millions of keys go.
    """
    deleted = 0
    for pattern in (f"{MOVIE_PREFIX}*", f"{WATCH_PREFIX}{{*}}:watch:*", WATCH_COUNTS):
        cursor = "0"
        while True:
            cursor, keys = client.custom_command(["SCAN", cursor, "MATCH", pattern, "COUNT", str(count)])
            cursor = text(cursor)
            if keys:
                deleted += int(client.custom_command(["UNLINK", *keys]))
            if cursor == "0":
                break
    return deleted
```

</details>

```bash
uv run python movies.py index
```

<details class="vk-expand"><summary>Expected output</summary>

```text
> FT._LIST  6703.55 ms
idx:movies already exists
> FT._LIST  1.99 ms
idx:watch already exists
idx:movies: backfill 95%, 250,000 documents so far
idx:movies: backfill 96%, 250,000 documents so far
idx:movies: backfill 97%, 250,000 documents so far
idx:movies: backfill 97%, 250,000 documents so far
idx:movies: backfill 98%, 250,000 documents so far
idx:movies: backfill 99%, 250,000 documents so far
idx:movies: backfill 99%, 250,000 documents so far
idx:movies: backfill 100%, 250,000 documents so far
idx:movies: 250,000 documents, ready after 82 s
idx:watch: backfill 68%, 4,484,204 documents so far
idx:watch: 4,484,204 documents, ready after 17 s
```

</details>

Your times differ. The movie index counts all 250,000 documents early and spends the rest of the time linking their vectors into the HNSW graph. Loading first and indexing afterwards is faster than updating the index on every write of a bulk load.

5. Read what the index knows about itself:

```bash
FT.INFO idx:movies
```

![What FT.INFO does: FT.INFO reports documents, distinct terms, indexing failures and the backfill state](/static/diagrams/lessons/03-valkey-search/indexes-and-field-types/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
…
 7) num_docs
 8) (integer) 250000
13) num_terms
14) (integer) 236962
15) hash_indexing_failures
16) "0"
21) backfill_complete_percent
22) "1.000000"
27) state
28) ready
…
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/indexes-and-field-types/04.mp4" aria-label="Valkey Admin sending FT.INFO and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.INFO in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/indexes-and-field-types/04.mp4)

[Watch FT.INFO in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/indexes-and-field-types&step=4)

</details>

The full reply also lists every field with its type and memory, and the HNSW settings. `hash_indexing_failures` counts hashes whose fields did not fit the schema, such as text in a NUMERIC field.

6. Query a field the schema leaves out. `homepage` is a field of every movie hash, but not of the index:

```bash
FT.SEARCH idx:movies "@homepage:{x}" LIMIT 0 0
```

![What FT.SEARCH does: A field that is not in the schema cannot be queried](/static/diagrams/lessons/03-valkey-search/indexes-and-field-types/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(error) Invalid filter expression: `@homepage:{x}`. `homepage` is not indexed as a tag field
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/indexes-and-field-types/05.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/indexes-and-field-types/05.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/indexes-and-field-types&step=5)

</details>

## Check

Both indexes are ready and every hash was indexed:

```bash
uv run python movies.py info
```

<details class="vk-expand"><summary>Expected output</summary>

```text
> FT.INFO idx:movies  7.49 ms
> FT.INFO idx:watch  0.18 ms
Indexes                                                                               
┏━━━━━━━━━━━━┳━━━━━━━━━━┳━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━┓
┃ index_name ┃ num_docs ┃ state ┃ backfill_complete_percent ┃ hash_indexing_failures ┃
┡━━━━━━━━━━━━╇━━━━━━━━━━╇━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━┩
│ idx:movies │ 250000   │ ready │ 1.000000                  │ 0                      │
│ idx:watch  │ 4484204  │ ready │ 1.000000                  │ 0                      │
└────────────┴──────────┴───────┴───────────────────────────┴────────────────────────┘
```

</details>

## Why it works

An index is a second data structure next to the hashes, kept up to date by Valkey on every write to a key with a matching prefix. Creating it after a bulk load lets the backfill index all keys in large batches instead of one write at a time. TEXT fields are split into words and stop words such as *the* are dropped; TAG fields keep each value whole, and are case-insensitive unless declared `CASESENSITIVE`.

## Next

[3. Full-text search and BM25](../3-full-text-and-bm25/)
