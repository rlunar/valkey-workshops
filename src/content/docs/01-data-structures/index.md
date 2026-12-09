---
title: Core data structures
sidebar:
  order: 200
---

![Module 01: Core data structures. From strings to streams on a streaming service's data](/static/img/heroes/01-data-structures.svg)

You build the data layer of **Valkey Flix**, a movie streaming service, one Valkey data structure at a time. In 29 short lessons (about 4 hours) each structure solves one problem the service really has, in Valkey Admin or `valkey-cli`, and a Streamlit version of the service shows the result on screen with real movies and their posters.

**Level:** 100-200 · **Before you start:** [Getting started](../00-getting-started/), lesson 4 (the **Workshop** connection) · **Server:** Valkey 9.2 (Valkey Bundle, `127.0.0.1:16379`)

## The real-life use case: a streaming service

Valkey Flix has viewers on TVs, phones and laptops, a catalog of thousands of movies, and a handful of services behind the screens. Its pages look simple, but each one is assembled per viewer, on every visit, from many small reads:

- **The home page** is ten or more rows: popular movies, a top 10 for the week, *Continue watching*, *Up next*, one row per genre. Each row is a ranked or ordered list of movie ids plus a title, a year, a score and a poster per movie. If every row takes 1 ms, the page is ready in about 10 ms; if each row is a database query, it takes hundreds.
- **The movie page** shows the movie's details, how many people watched it, whether you rented it and how long the rental has left, and the playback settings for your plan and device.
- **The search box** suggests titles as you type, so every keystroke is a query.
- **Playing a movie** changes several things at once: a view counter, your *Continue watching* list, the week's ranking, the count of unique viewers and an event that other services read. They must change together, from many servers at the same time, without losing an update.
- **Time limits are everywhere:** a rental lasts 48 hours, a promotion banner a few hours, a cached page a few minutes, an encoding job's lock until the worker finishes or crashes.
- **Behind the screens,** encoding workers take jobs from a queue, a resume service follows the stream of playback events, analytics count daily active users and unique viewers, and an account may stream on two devices at most.

Every one of these needs a different shape of data, and each lesson teaches the Valkey data structure that fits one of them:

| Valkey Flix needs | Structure | Lessons |
| --- | --- | --- |
| A banner that expires, a cached page, a view counter, an encoding lock | String with a TTL, `INCR`, `SET NX EX` | 1-6 |
| A movie's details, a user's rentals that each expire | Hash, hash field expiration | 7-8 |
| Playback settings inherited from *all movies* down to one title | Path Hash | 9-10 |
| *Continue watching*, *Up next*, the encoding queue | List | 11-12 |
| Genres, "already watched" | Set | 13 |
| Top 10, popularity, search as you type | Sorted set | 14-15 |
| Daily active users, unique viewers, nearby places | Bitmap, HyperLogLog, geospatial | 16-18 |
| Live notices, playback events for other services | Pub/Sub, streams | 19-24 |
| One play that changes five structures, two devices per account | Transactions, `WATCH`, Lua, functions | 25-29 |

## The dataset

The movies come from **[The Ultimate 1Million Movies Dataset (TMDB + IMDb)](https://www.kaggle.com/datasets/alanvourch/tmdb-movies-daily-updates)** by alanvourch on Kaggle (Apache License 2.0), a daily export of [TMDB](https://www.themoviedb.org/) with IMDb ratings: 1,279,278 movies and 30 columns per movie. The workshop pins one version (1074, 2026-11-26) and prepares it once:

- `movies.parquet` keeps every movie and every column, typed (ids and counts as integers, scores as decimals, the release date as a date). The `id` column is the TMDB id, so `https://www.themoviedb.org/movie/603` is The Matrix, and `poster_path` names its poster on TMDB's image server.
- `embeddings-00.parquet` adds a 1024-dimension embedding of the title, tagline and overview for the 250,000 most-voted movies (Qwen3-Embedding-0.6B). The [Valkey Search](../03-valkey-search/) module uses it.
- `users.parquet` and `watch_history.parquet` add 100,000 synthetic users and 4.48 million synthetic watches. No real person's data is in the dataset.

On the workshop instance the files are already in `~/workshop/datasets/tmdb-movies/build/dataset/`, with a `README.md` that explains how each file is made. Valkey Flix loads the 5,000 most-voted released movies that have a poster, with these columns:

| Column | Example (TMDB id 603) | Shown on |
| --- | --- | --- |
| `title`, `release_date` | The Matrix, 1999-03-31 | every card |
| `vote_average`, `vote_count` | 8.3, 29,292 | the score ring, the movie page |
| `poster_path` | `/dXNAPwY7VrqMAo51EKhhCJfaGb5.jpg` | the poster, from `https://image.tmdb.org/t/p/w342/…` |
| `genres` | Action, Science Fiction | genre rows |
| `overview`, `tagline`, `runtime`, `director`, `cast`, `certification_us` | … | the movie page |
| `popularity` | 37.77 | the *Popular* row |

Movie data and posters come from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.

## Architecture

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/architecture" title="A viewer's browser talks to the Valkey Flix app, which reads every screen from Valkey; posters come from TMDB's image server, and the catalog is loaded once from the TMDB dataset" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/architecture">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    viewer(["Viewer<br/>browser"])
    app["Valkey Flix<br/>Streamlit app"]
    valkey[("Valkey Bundle<br/>127.0.0.1:16379")]
    tmdb["TMDB images<br/>image.tmdb.org"]
    dataset[("TMDB dataset<br/>movies.parquet")]
    loader["load_catalog.py<br/>5,000 movies"]
    viewer -->|"pages"| app
    app -->|"GLIDE"| valkey
    viewer -->|"posters"| tmdb
    dataset -->|"read"| loader
    loader -->|"pipelines"| valkey
```

</details>

The viewer's browser only talks to the Valkey Flix app and, for posters, to TMDB's image server. The app answers every page from Valkey: it never reads the dataset while you browse. `load_catalog.py` reads the dataset once and writes the catalog into Valkey.

Valkey starts with only that catalog. Each lesson adds a data structure to the service, and its **In Valkey Flix** diagram shows the architecture so far: after lesson 8 the app reads strings and hashes; after lesson 29 it reads nine kinds of structure.

![Valkey Flix after lesson 29: the app reads 9 kinds of data structure from Valkey](/static/diagrams/lessons/01-data-structures/app-29.svg)

## Valkey Flix

Valkey Flix is a Streamlit app in `~/workshop/workshops/valkey-flix`, laid out like TMDB: poster rows on the home page, a movie page, and a search box. Every row is a Valkey data structure, and under each one **Valkey commands** lists the commands it sent, as you would type them, and how long each reply took.

It keeps two sets of keys apart:

- `flix:` keys are the app's own: the catalog that `load_catalog.py` writes, and what you do in the app (**Play**, **Rent for 48 h**, **+ My list**).
- `ds:` keys are the lessons'. The app only reads them, in its **From your lessons** rows and panels, and names the lesson that creates each one. It never writes them, so every lesson's expected responses stay the same.

The catalog is loaded with pipelines of 500 movies, one round trip each. Each movie becomes a hash, an entry in a popularity sorted set, a member of its genres' sets and an entry in a title index for search:

<!-- source: workshops/valkey-flix/flix/catalog.py functions: load -->

<details class="vk-expand"><summary>Complete function: load in flix/catalog.py</summary>

```python showLineNumbers
def load(client, limit: int = 5000, batch_size: int = 500, progress=None) -> int:
    """Write the `limit` most-voted released movies that have a poster. Rerunning replaces them."""
    import pyarrow.compute as pc
    import pyarrow.parquet as pq
    from glide_sync import Batch

    columns = ["id", "title", "release_date", "overview", "tagline", "genres", "runtime", "vote_average",
               "vote_count", "popularity", "poster_path", "director", "cast", "certification_us", "imdb_id", "status"]
    table = pq.read_table(dataset_dir() / "movies.parquet", columns=columns)
    table = table.filter(pc.and_(pc.equal(table["status"], "Released"), pc.is_valid(table["poster_path"])))
    order = pc.sort_indices(table, sort_keys=[("vote_count", "descending"), ("id", "ascending")])
    rows = pc.take(table, order[:limit]).to_pylist()

    # Start from an empty catalog so a smaller --limit leaves no old movies behind.
    old = client.custom_command(["SMEMBERS", "flix:genre-keys"]) or []
    client.custom_command(["DEL", keys.POPULAR, keys.TITLES, keys.GENRES, keys.CATALOG, "flix:genre-keys", *old])

    genres: dict[str, str] = {}
    for start in range(0, len(rows), batch_size):
        batch = Batch(is_atomic=False)
        for row in rows[start:start + batch_size]:
            movie_id = row["id"]
            batch.custom_command(["DEL", keys.movie(movie_id)])
            fields = movie_fields(row)
            batch.custom_command(["HSET", keys.movie(movie_id), *[x for kv in fields.items() for x in kv]])
            batch.custom_command(["ZADD", keys.POPULAR, str(row["popularity"] or 0), str(movie_id)])
            batch.custom_command(["ZADD", keys.TITLES, "0", keys.title_member(row["title"], movie_id)])
            for name in (row["genres"] or "").split(", "):
                if name:
                    genres[keys.slug(name)] = name
                    batch.custom_command(["SADD", keys.genre(keys.slug(name)), str(movie_id)])
        client.exec(batch, raise_on_error=True)
        if progress:
            progress(min(start + batch_size, len(rows)), len(rows))

    if genres:
        client.custom_command(["HSET", keys.GENRES, *[x for kv in sorted(genres.items()) for x in kv]])
        client.custom_command(["SADD", "flix:genre-keys", *[keys.genre(s) for s in genres]])
    client.custom_command(["HSET", keys.CATALOG, "movies", str(len(rows)), "genres", str(len(genres)),
                           "source", "Kaggle alanvourch/tmdb-movies-daily-updates (TMDB + IMDb)",
                           "loaded_at", time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())])
    return len(rows)

# --- Reading ---------------------------------------------------------------
```

</details>

The home page reads a row in one round trip (a pipeline of `HMGET`s), ranks a genre by intersecting its set with the popularity sorted set, and searches titles by prefix:

<!-- source: workshops/valkey-flix/flix/catalog.py functions: cards, popular_in_genre, search -->

<details class="vk-expand"><summary>Complete functions: cards, popular_in_genre and search in flix/catalog.py</summary>

```python showLineNumbers
def cards(v: Valkey, ids: list) -> list[Card]:
    """Card fields for many movies in one round trip (a pipeline of HMGETs)."""
    ids = [int(i) for i in ids if str(i).isdigit()]
    replies = v.pipeline([["HMGET", keys.movie(i), *CARD_FIELDS] for i in ids])
    out = []
    for movie_id, reply in zip(ids, replies):
        if not reply or reply[0] is None:
            continue  # not in the catalog (for example a lesson's id 999)
        title, year, score, poster = reply
        out.append(Card(movie_id, title, year or "", float(score) if score else None, poster_url(poster)))
    return out

def popular_in_genre(v: Valkey, slug: str, count: int = 20) -> list[int]:
    """The genre's movies ordered by popularity: intersect the set with the sorted set.

    WEIGHTS 1 0 keeps the popularity score and ignores the set's implicit score of 1.
    """
    reply = v.run("ZINTER", 2, keys.POPULAR, keys.genre(slug), "WEIGHTS", 1, 0)
    return [int(m) for m in reversed(reply[-count:])]

def search(v: Valkey, text: str, count: int = 12) -> list[int]:
    """Titles that start with `text`, in alphabetical order, from one ZRANGE BYLEX."""
    prefix = text.casefold().strip()
    if not prefix or any(c in prefix for c in "[]()"):
        return []
    # The range ends at prefix + byte 0xFF, which sorts after every UTF-8 continuation.
    start = f"[{prefix}".encode()
    members = v.run("ZRANGE", keys.TITLES, start, start + b"\xff", "BYLEX", "LIMIT", 0, count)
    return [i for i in (keys.parse_title_member(m) for m in members) if i is not None]
```

</details>

**Play** changes five structures in one `MULTI`/`EXEC` (lesson 25), and **Rent for 48 h** sets one hash field with its own TTL (lesson 8):

<!-- source: workshops/valkey-flix/flix/activity.py functions: play, rent -->

<details class="vk-expand"><summary>Complete functions: play and rent in flix/activity.py</summary>

```python showLineNumbers
def play(v: Valkey, movie_id: int) -> list:
    """One play updates five structures. MULTI/EXEC applies them together or not at all."""
    i = str(movie_id)
    return v.pipeline([
        ["INCR", keys.views(i)],                                     # counter (lesson 5)
        ["LREM", keys.MY_RECENT, 0, i],                              # move to the front (lesson 11)
        ["LPUSH", keys.MY_RECENT, i],
        ["LTRIM", keys.MY_RECENT, 0, 19],
        ["ZINCRBY", keys.TRENDING, 1, i],                            # ranking (lesson 14)
        ["PFADD", keys.viewers(i, today()), f"user:{keys.USER}"],    # unique viewers (lesson 17)
        ["XADD", keys.PLAYBACK, "MAXLEN", "~", 1000, "*",            # event log (lesson 20)
         "user", keys.USER, "movie", i, "action", "play"],
    ], atomic=True)

def rent(v: Valkey, movie_id: int, quality: str = "HD") -> None:
    """A rental is one hash field with its own 48-hour TTL (lesson 8)."""
    v.run("HSETEX", keys.MY_RENTALS, "EX", RENTAL_SECONDS, "FIELDS", 1, f"movie:{movie_id}", quality)
```

</details>

Run it in a terminal of its own:

1. Go to the project:

```bash
cd ~/workshop/workshops/valkey-flix
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(no output)
```

</details>

2. Install its dependencies (Streamlit, GLIDE, pyarrow):

```bash
uv sync --locked
```

<details class="vk-expand"><summary>Expected response</summary>

```text
Using CPython 3.13.18
Creating virtual environment at: .venv
Resolved 47 packages in 1ms
Installed 47 packages in …
```

</details>

3. Write its private `.env` with the workshop's Valkey password (it never prints it):

```bash
uv run --locked python setup_env.py
```

<details class="vk-expand"><summary>Expected response</summary>

```text
Created .env (private, mode 0600) for the workshop's Valkey Bundle on 
127.0.0.1:16379.
```

</details>

4. Load the catalog. It takes one to three seconds; the time varies:

```bash
uv run --locked python load_catalog.py
```

<details class="vk-expand"><summary>Expected response</summary>

```text
movies ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 5000/5000 0:00:01
Loaded 5,000 movies in 1.2 s (flix:popular alone uses 217,504 bytes). Next: uv run --locked 
streamlit run app.py
```

</details>

5. Start the app. It listens on `127.0.0.1:8502` only; leave it running:

```bash
uv run --locked streamlit run app.py
```

<details class="vk-expand"><summary>Expected response</summary>

```text
  You can now view your Streamlit app in your browser.

  URL: http://127.0.0.1:8502
```

</details>

6. Open `/proxy/8502/` after your `.cloudfront.net` address. Choose a poster to open its movie page, choose **Play**, and watch *Continue watching* and *Trending on Valkey Flix* change on the home page. After each lesson, reload the page: its **From your lessons** rows fill in.

## Lessons

| Lesson | You can | Time |
| --- | --- | --- |
| [1. Keys, TTL and lifecycle](1-keys-and-ttl/) | Store a value under a key, give it a lifetime, keep or clear that lifetime, and delete it | 7 min |
| [2. Copy, rename and find keys](2-key-operations/) | Copy and rename keys safely, set an expiry at a point in time, see when a key was last used, and find keys by type | 7 min |
| [3. Key naming](3-key-naming/) | Name keys so that one application's data groups together, can be found by pattern, and can be deleted safely | 6 min |
| [4. Strings: caching values](4-strings-caching/) | Cache a JSON document with a TTL, extend or remove the TTL as you read, write several keys at once only if none exists, and swap a value while reading the old one | 8 min |
| [5. Strings: counters and locks](5-strings-counters/) | Count with `INCR`, `INCRBY`, `DECR` and `INCRBYFLOAT` without read-modify-write races, and take a lock that only one worker gets and that expires on its own | 7 min |
| [6. Strings: SET, APPEND and byte ranges](6-string-encodings/) | Tell `SET` and `APPEND` apart, edit part of a string in place, see how Valkey stores it, and store binary bytes | 7 min |
| [7. Hashes: objects](7-hashes/) | Store a movie as a hash, read only the fields you need, update or add one field without rewriting the others, and scan a large hash | 9 min |
| [8. Hash field expiration](8-hash-field-expiration/) | Give each field of a hash its own TTL, read a field's remaining time, and remove or keep a field's expiry | 7 min |
| [9. Path Hash: paths with fields](9-path-hash-paths/) | Store fields at many paths inside one Path Hash key, list and count a subtree, and delete a whole branch with one command | 8 min |
| [10. Path Hash: longest-prefix lookups](10-path-hash-prefixes/) | Resolve a setting from the most specific path that defines it, with one `PHPREFIXES` call | 7 min |
| [11. Lists: recently watched](11-lists/) | Keep a fixed-length, newest-first list per user, insert at either end or in the middle, and move items between lists | 9 min |
| [12. Lists: blocking pops and moves](12-lists-blocking/) | Wait for an item with a timeout instead of polling, move an item to an in-progress list in one step, and pop from whichever of several lists has items | 7 min |
| [13. Sets: tags and membership](13-sets/) | Tag movies with sets, answer "in both", "in either" and "not yet watched" with one command each, save the results, and sample members | 9 min |
| [14. Sorted sets: ranking](14-sorted-sets/) | Rank movies by plays, read the top N, find one movie's rank, and read a score range | 8 min |
| [15. Sorted sets: combine, pop and autocomplete](15-sorted-sets-combine/) | Combine weekly charts with weights, save a slice of a chart, pop the best or worst entries, and use a sorted set for prefix autocomplete | 9 min |
| [16. Bitmaps: daily active users](16-bitmaps/) | Record daily active users with one bit each, count and search bit ranges, and combine days with `BITOP` | 9 min |
| [17. HyperLogLog: count unique viewers](17-hyperloglog/) | Count distinct viewers in about 12 KB per counter, merge counters, and compare the error and the memory with a set | 7 min |
| [18. Geospatial: nearby airports](18-geospatial/) | Store places by longitude and latitude, measure distances, find and save the places within a radius, and read their geohashes | 9 min |
| [19. Pub/Sub: broadcast events](19-pubsub/) | Broadcast a message to every connected subscriber, subscribe by pattern, see that a message with no subscriber is lost, and use sharded channels | 8 min |
| [20. Streams: append, read and trim](20-streams-append/) | Append events to a stream with automatic or explicit IDs, read ranges by ID or time, delete single entries, and cap the stream by length or by age | 9 min |
| [21. Streams: follow new entries](21-streams-read/) | Read entries after an ID you saw, read several streams in one call, and wait on the server for the next entry instead of polling | 7 min |
| [22. Streams: consumer groups](22-streams-groups/) | Create a consumer group, let two workers share a stream's entries, acknowledge processed entries, see what is pending and how far behind a group is, and give a second service its own group | 9 min |
| [23. Streams: recover stuck entries](23-streams-recovery/) | Find entries a crashed worker never acknowledged, claim them for a healthy worker, move a poison message to a dead-letter stream, and replay a group from the beginning | 9 min |
| [24. Streams and Kafka](24-streams-and-kafka/) | Map Kafka's topics, partitions, offsets, consumer groups and retention onto Valkey streams, partition a stream with hash tags, and decide which of the two fits a workload | 10 min |
| [25. Transactions: MULTI and EXEC](25-transactions/) | Queue several commands and run them as one unit with `MULTI` / `EXEC`, cancel a queue with `DISCARD`, and tell a command error from a queuing error | 8 min |
| [26. Optimistic locking with WATCH](26-optimistic-locking/) | Read a value, decide, and write only if nobody changed the value in between, with `WATCH`, `MULTI` and `EXEC` | 8 min |
| [27. Lua scripts](27-lua-scripts/) | Run a check-and-write as one Lua script on the server with `EVAL`, pass it keys and arguments, and call it by its SHA1 digest with `EVALSHA` | 8 min |
| [28. Functions](28-functions/) | Store a library of named Lua functions in Valkey, call them with `FCALL`, run read-only ones with `FCALL_RO`, and delete the library | 8 min |
| [29. Batch commands and clean up](29-batch-commands/) | Measure how much batching saves on the same workload, and delete every key this module created | 8 min |

Every key starts with `ds:`, and the last lesson deletes them all. The lessons build on each other only where they say so (lesson 10 uses lesson 9's key), so you can pick any subset. Each lesson's diagram shows what every command does to the data: open it and step through, or follow the **Watch … in the diagram** link under each command's response.

## Choose a structure

| You need to | Use |
| --- | --- |
| Read or replace a whole value, count | String |
| Read or update fields of one object | Hash |
| Inherit settings down a path, longest-prefix match | Path Hash |
| Keep items in insertion order, push and pop at the ends | List |
| Test membership, intersect or subtract groups | Set |
| Order by a score, read ranks and ranges | Sorted set |
| One yes/no flag per numeric id | Bitmap |
| Count distinct items approximately, in fixed memory | HyperLogLog |
| Find places near a point | Geospatial |
| Notify whoever is connected now | Pub/Sub |
| Keep an event log that workers read and confirm | Stream |
| Run several commands with nothing in between | Transaction, Lua script or function |

Later modules apply these structures: [Valkey Search](../03-valkey-search/) indexes hashes and JSON, Caching uses strings, Sessions uses hashes with field expiration, Leaderboards uses sorted sets, and Queues and Streams build on lists and streams.
