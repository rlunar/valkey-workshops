---
title: 9. Watch history and single-slot indexes
sidebar:
  order: 390
---

## Outcome

You can read one user's history from a global index, explain what a per-user index costs, and see a new watch become searchable at once.

**Time:** 9 minutes

## Real-life use case

Every page of a streaming app shows something personal: "continue watching", recent ratings, the seeds of a recommendation row. That is one user's few dozen events out of millions, read on every page view.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/watch-history-and-single-slot-indexes" title="A user's watches are hashes with a user_id field; FT.SEARCH on idx:watch filters on user_id, and a new HSET is indexed at once" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/watch-history-and-single-slot-indexes">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["FT.SEARCH idx:watch '@user_id:[42 42]' RETURN 3 tmdb_id rating watched_at SORTBY watched_at DESC LIMIT 0 5<br/>→ 46 matches"]
    s2["FT.SEARCH idx:watch '@user_id:[42 42] @rating:[4 5]' LIMIT 0 0<br/>→ 22 matches"]
    s3["CLUSTER KEYSLOT user:{42}:watch:45<br/>→ (integer) 8000"]
    s4["CLUSTER KEYSLOT user:{42}:watch:44<br/>→ (integer) 8000"]
    s5["HSET user:{42}:watch:46 user_id 42 tmdb_id 27205 rating 4.5 watched_at 1795700000 genres_tags 'Action,Science Fiction,Crime' primary_genre Action<br/>→ (integer) 6"]
    s6["ZINCRBY movies:watch_count 1 27205<br/>→ '812'"]
    s7["FT.SEARCH idx:watch '@user_id:[42 42]' RETURN 3 tmdb_id rating watched_at SORTBY watched_at DESC LIMIT 0 5<br/>→ 47 matches"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
    s6 --> s7
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/watch-history-and-single-slot-indexes-sequence" title="HSET updates the index before it replies, so the next query sees the watch" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/watch-history-and-single-slot-indexes-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant app as Player
    participant valkey as Valkey
    participant page as Home page
    app->>valkey: HSET user:{42}:watch:46 … tmdb_id 27205
    valkey-->>app: (integer) 6
    Note over valkey: idx:watch updated
    app->>valkey: ZINCRBY movies:watch_count 1 27205
    valkey-->>app: "…"
    page->>valkey: FT.SEARCH idx:watch "@user_id:[42 42]" …
    valkey-->>page: Inception first
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/watch-history-and-single-slot-indexes.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/03-valkey-search/watch-history-and-single-slot-indexes.mp4). Recorded with rrweb on the workshop instance.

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

2. Read user 42's five most recent watches. Every watch is its own hash with a NUMERIC `user_id`, so one user's history is a range on that field:

```bash
FT.SEARCH idx:watch "@user_id:[42 42]" RETURN 3 tmdb_id rating watched_at SORTBY watched_at DESC LIMIT 0 5
```

![What FT.SEARCH does: User 42 has 46 watches among 4.48 million; the five most recent come first](/static/diagrams/lessons/03-valkey-search/watch-history-and-single-slot-indexes/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 46
 2) "user:{42}:watch:45"
 3) 1) "tmdb_id"
    2) "398978"
    3) "rating"
    4) "5.0"
    5) "watched_at"
    6) "1795640655"
 4) "user:{42}:watch:44"
 5) 1) "tmdb_id"
    2) "592983"
    3) "rating"
    4) "4.0"
    5) "watched_at"
    6) "1795276944"
 6) "user:{42}:watch:43"
 7) 1) "tmdb_id"
    2) "1064178"
    3) "rating"
    4) "2.0"
    5) "watched_at"
    6) "1793999594"
 8) "user:{42}:watch:42"
 9) 1) "tmdb_id"
    2) "14005"
    3) "rating"
    4) "2.5"
    5) "watched_at"
    6) "1791830516"
10) "user:{42}:watch:41"
11) 1) "tmdb_id"
    2) "1226863"
    3) "rating"
    4) "5.0"
    5) "watched_at"
    6) "1787803657"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/watch-history-and-single-slot-indexes/01.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/watch-history-and-single-slot-indexes/01.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/watch-history-and-single-slot-indexes&step=1)

</details>

```bash
FT.SEARCH idx:watch "@user_id:[42 42] @rating:[4 5]" LIMIT 0 0
```

![What FT.SEARCH does: 22 of them are rated 4 or more](/static/diagrams/lessons/03-valkey-search/watch-history-and-single-slot-indexes/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 22
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/watch-history-and-single-slot-indexes/02.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/watch-history-and-single-slot-indexes/02.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/watch-history-and-single-slot-indexes&step=2)

</details>

3. See where a user's watches live in a cluster. The hash tag `{42}` makes every watch key of user 42 hash to the same slot:

```bash
CLUSTER KEYSLOT user:{42}:watch:45
```

![What CLUSTER KEYSLOT does: Only the text between the braces decides the slot](/static/diagrams/lessons/03-valkey-search/watch-history-and-single-slot-indexes/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 8000
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/watch-history-and-single-slot-indexes/03.mp4" aria-label="Valkey Admin sending CLUSTER KEYSLOT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CLUSTER KEYSLOT in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/watch-history-and-single-slot-indexes/03.mp4)

[Watch CLUSTER KEYSLOT in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/watch-history-and-single-slot-indexes&step=3)

</details>

```bash
CLUSTER KEYSLOT user:{42}:watch:44
```

![What CLUSTER KEYSLOT does: Another watch of user 42: the same slot](/static/diagrams/lessons/03-valkey-search/watch-history-and-single-slot-indexes/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 8000
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/watch-history-and-single-slot-indexes/04.mp4" aria-label="Valkey Admin sending CLUSTER KEYSLOT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CLUSTER KEYSLOT in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/watch-history-and-single-slot-indexes/04.mp4)

[Watch CLUSTER KEYSLOT in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/watch-history-and-single-slot-indexes&step=4)

</details>

4. Time a per-user index. In a cluster, an index whose prefix includes the hash tag lives on one shard and answers without fanning out to the others, so one could create `idx:user:{42}:history` when the user signs in:

| Function | What it does |
| --- | --- |
| `single_slot_index()` | `FT.CREATE idx:user:{42}:history ON HASH PREFIX 1 user:{42}:watch: …`, polls `FT.INFO` until ready, then `FT.DROPINDEX` |
| `user_history()` | the global query from step 2, for comparison |

<!-- source: workshops/recommendations/history.py functions: user_history, single_slot_index -->

<details class="vk-expand"><summary>history.py · user_history() and single_slot_index(), used by movies.py single-slot</summary>

```python showLineNumbers
def user_history(client, user_id: int, *, min_rating: float = 0.5, limit: int = 10):
    """A user's most recent watches, from the global index filtered on user_id."""
    query = f"@user_id:[{user_id} {user_id}] @rating:[{min_rating} 5]"
    return search_reply(run(client, "FT.SEARCH", WATCH_INDEX, query, "RETURN", str(len(HISTORY_FIELDS)), *HISTORY_FIELDS,
                            "SORTBY", "watched_at", "DESC", "LIMIT", "0", str(limit)))

def single_slot_index(client, user_id: int) -> tuple[float, int]:
    """Create a per-user index over user:{<id>}:watch:*, time its backfill, then drop it.

    Returns (seconds until ready, documents). The backfill scans every key in the
    database to find the user's few dozen, so the cost grows with the keyspace.
    """
    index = f"idx:user:{{{user_id}}}:history"
    run(client, "FT.CREATE", index, "ON", "HASH", "PREFIX", "1", f"{WATCH_PREFIX}{{{user_id}}}:watch:",
        "SCHEMA", "tmdb_id", "TAG", "rating", "NUMERIC", "watched_at", "NUMERIC")
    started = time.monotonic()
    try:
        # Poll quietly: FT.INFO every 50 ms would flood the command log.
        while (details := pairs(client.custom_command(["FT.INFO", index]))).get("state") != "ready":
            time.sleep(0.05)
        return time.monotonic() - started, int(details.get("num_docs", 0))
    finally:
        run(client, "FT.DROPINDEX", index)
```

</details>

```bash
uv run python movies.py single-slot 42
```

<details class="vk-expand"><summary>Expected output</summary>

```text
> FT.CREATE 'idx:user:{42}:history' ON HASH PREFIX 1 'user:{42}:watch:' SCHEMA tmdb_id TAG rating NUMERIC watched_at NUMERIC  5.24 ms
> FT.DROPINDEX 'idx:user:{42}:history'  0.12 ms
idx:user:{42}:history indexed 46 documents in 48.3 s, then was dropped
```

</details>

The index holds 46 documents, yet it needs most of a minute to become ready. A backfill scans every key in the database and checks it against the prefix: the prefix narrows what is indexed, not what is scanned. One index per sign-in would put a scan of 4.7 million keys behind every login. In a cluster each shard scans only its own keys, and a per-tenant index that lives for months pays the backfill once; for per-user data the global index with a `user_id` filter fits better. Your time differs.

5. Record a new watch, as the player would when user 42 finishes *Inception* (`movie:27205`): one hash and one counter.

```bash
HSET user:{42}:watch:46 user_id 42 tmdb_id 27205 rating 4.5 watched_at 1795700000 genres_tags "Action,Science Fiction,Crime" primary_genre Action
```

![What HSET does: A new watch hash: it matches the user: prefix, so idx:watch indexes it before HSET returns](/static/diagrams/lessons/03-valkey-search/watch-history-and-single-slot-indexes/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 6
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/watch-history-and-single-slot-indexes/05.mp4" aria-label="Valkey Admin sending HSET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSET in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/watch-history-and-single-slot-indexes/05.mp4)

[Watch HSET in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/watch-history-and-single-slot-indexes&step=5)

</details>

```bash
ZINCRBY movies:watch_count 1 27205
```

![What ZINCRBY does: One more watch of Inception in the counter](/static/diagrams/lessons/03-valkey-search/watch-history-and-single-slot-indexes/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"812"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/watch-history-and-single-slot-indexes/06.mp4" aria-label="Valkey Admin sending ZINCRBY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZINCRBY in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/watch-history-and-single-slot-indexes/06.mp4)

[Watch ZINCRBY in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/watch-history-and-single-slot-indexes&step=6)

</details>

```bash
FT.SEARCH idx:watch "@user_id:[42 42]" RETURN 3 tmdb_id rating watched_at SORTBY watched_at DESC LIMIT 0 5
```

![What FT.SEARCH does: The next query already returns the new watch first](/static/diagrams/lessons/03-valkey-search/watch-history-and-single-slot-indexes/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 47
 2) "user:{42}:watch:46"
 3) 1) "tmdb_id"
    2) "27205"
    3) "rating"
    4) "4.5"
    5) "watched_at"
    6) "1795700000"
 4) "user:{42}:watch:45"
 5) 1) "tmdb_id"
    2) "398978"
    3) "rating"
    4) "5.0"
    5) "watched_at"
    6) "1795640655"
 6) "user:{42}:watch:44"
 7) 1) "tmdb_id"
    2) "592983"
    3) "rating"
    4) "4.0"
    5) "watched_at"
    6) "1795276944"
 8) "user:{42}:watch:43"
 9) 1) "tmdb_id"
    2) "1064178"
    3) "rating"
    4) "2.0"
    5) "watched_at"
    6) "1793999594"
10) "user:{42}:watch:42"
11) 1) "tmdb_id"
    2) "14005"
    3) "rating"
    4) "2.5"
    5) "watched_at"
    6) "1791830516"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/watch-history-and-single-slot-indexes/07.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/watch-history-and-single-slot-indexes/07.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/watch-history-and-single-slot-indexes&step=7)

</details>

## Check

User 42 has one more watch:

```bash
FT.SEARCH idx:watch "@user_id:[42 42]" LIMIT 0 0
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 47
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/watch-history-and-single-slot-indexes/08.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/watch-history-and-single-slot-indexes/08.mp4)

</details>

## Why it works

Valkey Search updates an index synchronously inside the write command, so there is no refresh interval and no second system to keep in sync. A global index answers per-user queries with a filter on `user_id`; in a cluster it fans the query out to every shard and merges the replies, which is the price of not creating an index per user.

## Next

[10. Aggregations and the result cap](../10-aggregations-and-the-result-cap/)
