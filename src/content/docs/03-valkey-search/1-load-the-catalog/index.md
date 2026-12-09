---
title: 1. Load the catalog
sidebar:
  order: 310
---

## Outcome

You can load 250,000 movies and 4.48 million watches into Valkey and read any movie or watch by its key.

**Time:** 8 minutes

## Real-life use case

A streaming service keeps its catalog and its viewing events in one place so that search, filters and recommendations read the same data the moment it changes. Here the catalog is the real TMDB data set, and the viewing events are a synthetic history of 100,000 users.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/load-the-catalog" title="load_data.py reads three Parquet files and writes movie hashes, watch hashes and a watch-count sorted set to Valkey" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/load-the-catalog">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    files[("TMDB data set<br/>3 Parquet tables")]
    load["load_data.py<br/>GLIDE batches"]
    movies[("movie:<id><br/>250,000 hashes")]
    watches[("user:{id}:watch:n<br/>4,484,204 hashes")]
    count[("movies:watch_count<br/>sorted set")]
    files -->|"read"| load
    load -->|"HSET"| movies
    load -->|"HSET"| watches
    load -->|"ZADD"| count
```

</details>

## Do it

1. Go to the project and install its dependencies. The recommendations project is a Python 3.13 project managed by `uv`.

```bash
cd ~/workshop/workshops/recommendations
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

```bash
uv sync --locked
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Using CPython 3.13.18
Creating virtual environment at: .venv
Resolved 18 packages in 0.51ms
Installed 12 packages in 67ms
 + cffi==2.1.1
…
```

</details>

`setup_env.py` creates a private `.env` file (mode `0600`) and copies the Valkey password into it from `~/workshop/.valkey.env`. It never prints the password.

<!-- source: workshops/recommendations/setup_env.py -->

<details class="vk-expand"><summary>Complete implementation · setup_env.py</summary>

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

2. Check that the data set is in place. The workshop bootstrap downloaded these files and checked each one against the SHA-256 hashes in `manifest.json`.

```bash
ls -sh1 ~/workshop/datasets/tmdb-movies/build/dataset
```

<details class="vk-expand"><summary>Expected output</summary>

```text
total 827M
4.0K embedding.json
445M embeddings-00.parquet
8.0K manifest.json
329M movies.parquet
4.0K source.json
680K users.parquet
 53M watch_history.parquet
```

</details>

`movies.parquet` holds the whole catalog of 1.28 million movies; `embeddings-00.parquet` holds a 1024-dimension vector for each of the 250,000 most-voted ones.

3. Load the data. It takes about 2 minutes.

`load_data.py` keeps the 250,000 most-voted movies and every watch of them, and writes them with GLIDE batches:

| Function | What it does |
| --- | --- |
| `embeddings()` | reads the vectors, stored as float16 in the file, and converts each one to 1,024 FLOAT32 values: 4,096 bytes, the layout Valkey Search indexes |
| `load_movies()` | sends one `HSET movie:<id>` per movie, 2,000 at a time in one non-atomic batch (a pipeline: one round trip per batch instead of per command) |

The core of `load_movies()`:

```python
batch = Batch(is_atomic=False)              # a pipeline, not a transaction
for movie in record_batch.to_pylist():
    batch.hset(f"movie:{movie['id']}", movie_fields(movie, vectors.get(movie["id"])))
client.exec(batch, raise_on_error=True)     # one round trip for the whole batch
```

<!-- source: workshops/recommendations/load_data.py functions: embeddings, load_movies -->

<details class="vk-expand"><summary>load_data.py · embeddings() and load_movies()</summary>

```python showLineNumbers
def embeddings(ids: pa.Array) -> dict[int, bytes]:
    """FLOAT32 bytes per movie id; the files store float16, Valkey Search indexes FLOAT32."""
    vectors: dict[int, bytes] = {}
    for part in sorted(dataset_dir().glob("embeddings-*.parquet")):
        table = pq.read_table(part)
        table = table.filter(pc.is_in(table["id"], value_set=ids))
        flat = table["embedding"].combine_chunks().flatten().to_numpy(zero_copy_only=False)
        matrix = flat.reshape(-1, DIMENSIONS).astype(np.float32)
        for movie_id, row in zip(table["id"].to_pylist(), matrix):
            vectors[movie_id] = row.tobytes()
    return vectors

def load_movies(client, ids: pa.Array, batch_size: int) -> dict[int, list[str]]:
    vectors = embeddings(ids)
    genres: dict[int, list[str]] = {}
    source = pq.ParquetFile(dataset_dir() / "movies.parquet")
    with progress() as bar:
        task = bar.add_task("movies", total=len(ids))
        for record_batch in source.iter_batches(batch_size=batch_size):
            record_batch = record_batch.filter(pc.is_in(record_batch["id"], value_set=ids))
            if not record_batch.num_rows:
                continue
            batch = Batch(is_atomic=False)
            for movie in record_batch.to_pylist():
                batch.hset(f"movie:{movie['id']}", movie_fields(movie, vectors.get(movie["id"])))
                genres[movie["id"]] = split(movie["genres"], "genres")
            client.exec(batch, raise_on_error=True)
            bar.advance(task, record_batch.num_rows)
    return genres
```

</details>

```bash
uv run python load_data.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
movies ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 250000/250000 0:00:26
Loaded 250,000 movies in 31 s
watches ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 4484204/4484204 0:01:30
Loaded 4,484,204 watches of 66,116 movies in 90 s
Valkey used_memory: 2.69G
```

</details>

Your times differ. 66,116 of the loaded movies have at least one watch: the synthetic history favours popular titles.

4. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/load-the-catalog.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/03-valkey-search/load-the-catalog.mp4). Recorded with rrweb on the workshop instance.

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

5. Look at what was loaded. Each movie is one hash; each watch is another.

```bash
DBSIZE
```

![What DBSIZE does: 250,000 movies, 4,484,204 watches and one sorted set](/static/diagrams/lessons/03-valkey-search/load-the-catalog-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4734205
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/load-the-catalog/01.mp4" aria-label="Valkey Admin sending DBSIZE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch DBSIZE in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/load-the-catalog/01.mp4)

</details>

You see more keys if you ran other modules first.

```bash
HGET movie:603 title
```

![What HGET does: The TMDB id is the key: movie:603 is The Matrix](/static/diagrams/lessons/03-valkey-search/load-the-catalog-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"The Matrix"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/load-the-catalog/02.mp4" aria-label="Valkey Admin sending HGET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HGET in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/load-the-catalog/02.mp4)

</details>

```bash
HMGET movie:603 release_year vote_average vote_count genres_tags
```

![What HMGET does: Every column is a hash field; list columns are comma-separated tags](/static/diagrams/lessons/03-valkey-search/load-the-catalog-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "1999"
2) "8.3"
3) "29292"
4) "Action,Science Fiction"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/load-the-catalog/03.mp4" aria-label="Valkey Admin sending HMGET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HMGET in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/load-the-catalog/03.mp4)

</details>

```bash
HSTRLEN movie:603 embedding
```

![What HSTRLEN does: The embedding field holds 1,024 FLOAT32 values: 4,096 bytes of binary](/static/diagrams/lessons/03-valkey-search/load-the-catalog-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4096
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/load-the-catalog/04.mp4" aria-label="Valkey Admin sending HSTRLEN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSTRLEN in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/load-the-catalog/04.mp4)

</details>

`HGETALL movie:603` would print those 4,096 bytes as escaped binary, so read single fields instead.

```bash
HGETALL user:{42}:watch:45
```

![What HGETALL does: One watch of user 42: the movie, the rating, the time, and the movie's genres](/static/diagrams/lessons/03-valkey-search/load-the-catalog-commands/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "user_id"
 2) "42"
 3) "tmdb_id"
 4) "398978"
 5) "rating"
 6) "5.0"
 7) "watched_at"
 8) "1795640655"
 9) "genres_tags"
10) "Crime,Drama,History"
11) "primary_genre"
12) "Crime"
13) "imdb_id"
14) "tt1302006"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/load-the-catalog/05.mp4" aria-label="Valkey Admin sending HGETALL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HGETALL in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/load-the-catalog/05.mp4)

</details>

```bash
ZSCORE movies:watch_count 603
```

![What ZSCORE does: The sorted set counts watches per movie](/static/diagrams/lessons/03-valkey-search/load-the-catalog-commands/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"542"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/load-the-catalog/06.mp4" aria-label="Valkey Admin sending ZSCORE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZSCORE in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/load-the-catalog/06.mp4)

</details>

## Check

Nothing is searchable yet: there are no indexes. The next lesson creates them.

```bash
FT._LIST
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(empty array)
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/load-the-catalog/07.mp4" aria-label="Valkey Admin sending FT._LIST and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT._LIST in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/load-the-catalog/07.mp4)

</details>

## Why it works

Valkey Search indexes hashes by key prefix, so the key names decide what each index sees: `movie:` for the catalog, `user:` for the watches. The `{42}` in a watch key is a hash tag: in a Valkey cluster only the text between the braces picks the slot, so all of a user's watches live on one shard. The data is loaded before any index exists on purpose; lesson 2 explains why that is faster.

## Next

[2. Indexes and field types](../2-indexes-and-field-types/)
