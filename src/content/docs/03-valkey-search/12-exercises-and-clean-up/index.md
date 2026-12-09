---
title: 12. Exercises and clean up
sidebar:
  order: 420
---

## Outcome

You can write catalog queries of your own, and you remove the module's indexes and keys.

**Time:** 10 minutes

## Real-life use case

Each exercise is a question a product team asks about a catalog. Try it first; each solution is collapsed under it.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/exercises-and-clean-up" title="Four exercises reuse the TEXT, TAG, NUMERIC, vector and aggregation queries; clean up drops both indexes and deletes the keys" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/exercises-and-clean-up">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["FT.SEARCH idx:movies '@genres_tags:{Animation} @original_language:{ja} @release_year:[1990 1999] @vote_average:[8 +inf] @vote_count:[1000 +inf]' RETURN 2 title release_year SORTBY vote_count DESC LIMIT 0 5<br/>→ 3 matches"]
    s2["FT.SEARCH idx:movies '@overview:'serial killer'' RETURN 1 title SORTBY vote_count DESC LIMIT 0 3<br/>→ 1,177 matches"]
    s3["FT.AGGREGATE idx:watch '@user_id:[42 42]' GROUPBY 1 @primary_genre REDUCE COUNT 0 AS watches REDUCE AVG 1 @rating AS avg_rating SORTBY 2 @watches DESC LIMIT 0 3<br/>→ 3 rows"]
    s1 --> s2
    s2 --> s3
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/exercises-and-clean-up.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/03-valkey-search/exercises-and-clean-up.mp4). Recorded with rrweb on the workshop instance.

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

2. **Exercise 1: Japanese animation of the 1990s.** Find Japanese animated movies released from 1990 to 1999 with an average rating of 8 or more and 1,000 votes or more, most-voted first.

<details class="vk-expand"><summary>Solution 1</summary>

```bash
FT.SEARCH idx:movies "@genres_tags:{Animation} @original_language:{ja} @release_year:[1990 1999] @vote_average:[8 +inf] @vote_count:[1000 +inf]" RETURN 2 title release_year SORTBY vote_count DESC LIMIT 0 5
```

![What FT.SEARCH does: Four TAG and NUMERIC clauses, all of which must match](/static/diagrams/lessons/03-valkey-search/exercises-and-clean-up/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 3
2) "movie:128"
3) 1) "title"
   2) "Princess Mononoke"
   3) "release_year"
   4) "1997"
4) "movie:10494"
5) 1) "title"
   2) "Perfect Blue"
   3) "release_year"
   4) "1998"
6) "movie:18491"
7) 1) "title"
   2) "Neon Genesis Evangelion: The End of Evangelion"
   3) "release_year"
   4) "1997"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/exercises-and-clean-up/01.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/exercises-and-clean-up/01.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/exercises-and-clean-up&step=1)

</details>

</details>

3. **Exercise 2: a phrase in the overview.** Count the movies whose overview contains the phrase *serial killer*, and list the three most-voted.

<details class="vk-expand"><summary>Solution 2</summary>

```bash
FT.SEARCH idx:movies "@overview:\"serial killer\"" RETURN 1 title SORTBY vote_count DESC LIMIT 0 3
```

![What FT.SEARCH does: A phrase on one TEXT field](/static/diagrams/lessons/03-valkey-search/exercises-and-clean-up/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 1177
2) "movie:807"
3) 1) "title"
   2) "Se7en"
4) "movie:414906"
5) 1) "title"
   2) "The Batman"
6) "movie:1949"
7) 1) "title"
   2) "Zodiac"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/exercises-and-clean-up/02.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/exercises-and-clean-up/02.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/exercises-and-clean-up&step=2)

</details>

</details>

4. **Exercise 3: average rating per genre for user 42.** With `FT.AGGREGATE`, find the three genres user 42 watched most, with the average rating in each.

<details class="vk-expand"><summary>Solution 3</summary>

```bash
FT.AGGREGATE idx:watch "@user_id:[42 42]" GROUPBY 1 @primary_genre REDUCE COUNT 0 AS watches REDUCE AVG 1 @rating AS avg_rating SORTBY 2 @watches DESC LIMIT 0 3
```

![What FT.AGGREGATE does: Two reducers per group: a count and an average](/static/diagrams/lessons/03-valkey-search/exercises-and-clean-up/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 3
2) 1) primary_genre
   2) "Action"
   3) watches
   4) "7"
   5) avg_rating
   6) "3.28571428571"
3) 1) primary_genre
   2) "Drama"
   3) watches
   4) "7"
   5) avg_rating
   6) "3.21428571429"
4) 1) primary_genre
   2) "Fantasy"
   3) watches
   4) "7"
   5) avg_rating
   6) "3.64285714286"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/exercises-and-clean-up/03.mp4" aria-label="Valkey Admin sending FT.AGGREGATE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.AGGREGATE in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/exercises-and-clean-up/03.mp4)

[Watch FT.AGGREGATE in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/exercises-and-clean-up&step=3)

</details>

A user's 47 watches are far below the 100,000-document cap, so the answer is complete. Genres with the same count can come back in any order; add `@primary_genre ASC` to the `SORTBY` (`SORTBY 4 @watches DESC @primary_genre ASC`) for a fixed order.

</details>

5. **Exercise 4: better "Because you watched" rows.** Change `because_you_watched()` in `recommend.py` so that the KNN filter uses every genre of the seed movie, not only its first, and keeps only feature films (`runtime` of 60 minutes or more).

<details class="vk-expand"><summary>Solution 4</summary>

```diff
         seed_title = text(client.hget(seed_key, "title"))
-        genre = watch.get("primary_genre")
-        query = f"@vote_count:[{min_votes} +inf]"
-        if genre:
-            query = f"@genres_tags:{{{escape_tag(genre)}}} {query}"
+        # Every genre of the seed (OR), feature films only.
+        genres = [g for g in text(client.hget(seed_key, "genres_tags")).split(",") if g]
+        query = f"@vote_count:[{min_votes} +inf] @runtime:[60 +inf]"
+        if genres:
+            query = f"@genres_tags:{{{' | '.join(escape_tag(g) for g in genres)}}} {query}"
```

Run `uv run python movies.py recommend 42` again: the short prequel is gone, and films about entering someone's mind lead the *Inception* row. Undo the change with `git checkout recommend.py`.

</details>

6. Clean up. `movies.py clean` drops both indexes, then deletes every `movie:`, watch and counter key with `SCAN` and `UNLINK`, a page at a time, so other clients keep being served:

:::caution
Dropping a large index frees its memory at once and blocks Valkey for a few seconds: the `FT._LIST` after the first drop below waits about 5 seconds. Do not drop a large index on a server that serves traffic.
:::

<!-- source: workshops/recommendations/indexes.py functions: drop, delete_keys -->

<details class="vk-expand"><summary>indexes.py · drop() and delete_keys(), used by movies.py clean</summary>

```python showLineNumbers
def drop(client, index: str) -> None:
    """FT.DROPINDEX removes the index only; the hashes stay."""
    if exists(client, index):
        run(client, "FT.DROPINDEX", index)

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
uv run python movies.py clean
```

<details class="vk-expand"><summary>Expected output</summary>

```text
> FT._LIST  5.00 ms
> FT.DROPINDEX idx:watch  72.38 ms
> FT._LIST  5121.81 ms
> FT.DROPINDEX idx:movies  2.42 ms
Deleted 4,734,206 keys
```

</details>

## Check

The indexes are gone:

```bash
FT._LIST
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(empty array)
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/exercises-and-clean-up/04.mp4" aria-label="Valkey Admin sending FT._LIST and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT._LIST in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/exercises-and-clean-up/04.mp4)

</details>

## Why it works

`FT.DROPINDEX` removes an index and keeps the hashes; deleting the keys is a separate step. `SCAN` with `MATCH` walks the keyspace in pages and `UNLINK` frees memory in a background thread, so a cleanup of 4.7 million keys never blocks the server the way `FLUSHDB` without `ASYNC` or one huge `DEL` would. The module used its own key prefixes, so the other modules' keys stay.

## Next

You have finished Valkey Search. Pick another module from the workshop home page.
