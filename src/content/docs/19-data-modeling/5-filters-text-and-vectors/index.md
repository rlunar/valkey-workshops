---
title: "5. When you need Search: filters, text and vectors"
sidebar:
  order: 2050
---

## Outcome

You can see what a plain-structures answer to a new filter costs, and recognise the questions that only a query language answers: ranges on several fields, words in a text, nearest by meaning.

**Time:** 10 minutes

## Real-life use case

Marketing asks for dramas of the 1990s rated 7.5 or more, best first. Next week it will be thrillers of the 2000s. Nobody can keep a structure ready for every combination.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/19-data-modeling/filters-text-and-vectors" title="Plain structures need a set intersection, a range read and a filter in the program; Search answers filters, words and vectors in one query" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/19-data-modeling/filters-text-and-vectors">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    sets[("Sets and zsets<br/>ZINTERSTORE + code")]
    idx[("idx:dm:movies<br/>tags, numbers, text")]
    q(["New question<br/>drama, 1990s, 7.5+"])
    vec["Embeddings<br/>KNN: like this one"]
    q -->|"3 steps"| sets
    q -->|"1 query"| idx
    idx -->|"vectors"| vec
```

</details>

## Do it

1. Open a console on the Workshop connection. With Search, the question is one query: a tag, two ranges, a sort:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/filters-text-and-vectors.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/19-data-modeling/filters-text-and-vectors.mp4). Recorded with rrweb on the workshop instance.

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
FT.SEARCH idx:dm:movies '@genres_tags:{Drama} @release_year:[1990 1999] @vote_average:[7.5 +inf]' SORTBY vote_count DESC RETURN 3 title release_year vote_average LIMIT 0 5
```

![What FT.SEARCH does: Five most voted dramas of the 1990s rated 7.5 or more](/static/diagrams/lessons/19-data-modeling/filters-text-and-vectors-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 105
 2) "dm:movie:550"
 3) 1) "title"
    2) "Fight Club"
    3) "release_year"
    4) "1999"
    5) "vote_average"
    6) "8.437"
 4) "dm:movie:278"
 5) 1) "title"
    2) "The Shawshank Redemption"
    3) "release_year"
    4) "1994"
    5) "vote_average"
    6) "8.735"
 6) "dm:movie:13"
 7) 1) "title"
    2) "Forrest Gump"
    3) "release_year"
    4) "1994"
    5) "vote_average"
    6) "8.462"
 8) "dm:movie:597"
 9) 1) "title"
    2) "Titanic"
    3) "release_year"
    4) "1997"
    5) "vote_average"
    6) "7.9"
10) "dm:movie:37165"
11) 1) "title"
    2) "The Truman Show"
    3) "release_year"
    4) "1998"
    5) "vote_average"
    6) "8.161"
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/filters-text-and-vectors/01.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/filters-text-and-vectors/01.mp4)

</details>

2. With plain structures you can intersect a genre set with the years sorted set (`dm:years` holds each movie's year as its score; the weights keep the year as the score of the result), then read a range of years. The second range, the rating, has no structure left to intersect with:

```bash
ZINTERSTORE dm:tmp:drama-years 2 dm:genre:Drama dm:years WEIGHTS 0 1
```

![What ZINTERSTORE does: Every drama, scored by its year](/static/diagrams/lessons/19-data-modeling/filters-text-and-vectors-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4327
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/filters-text-and-vectors/02.mp4" aria-label="Valkey Admin sending ZINTERSTORE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZINTERSTORE in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/filters-text-and-vectors/02.mp4)

</details>

```bash
ZRANGEBYSCORE dm:tmp:drama-years 1990 1999 LIMIT 0 5
```

![What ZRANGEBYSCORE does: Five dramas of the 1990s: no rating filter, no order by votes](/static/diagrams/lessons/19-data-modeling/filters-text-and-vectors-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "10173"
2) "10264"
3) "10847"
4) "11005"
5) "11060"
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/filters-text-and-vectors/03.mp4" aria-label="Valkey Admin sending ZRANGEBYSCORE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZRANGEBYSCORE in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/filters-text-and-vectors/03.mp4)

</details>

```bash
UNLINK dm:tmp:drama-years
```

![What UNLINK does: Remove the temporary key](/static/diagrams/lessons/19-data-modeling/filters-text-and-vectors-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/filters-text-and-vectors/04.mp4" aria-label="Valkey Admin sending UNLINK and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch UNLINK in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/filters-text-and-vectors/04.mp4)

</details>

<!-- source: workshops/data-modeling/compare.py functions: filters_plain, filters_search -->

<details class="vk-expand"><summary>compare.py: filters_plain, filters_search (shipped, read only)</summary>

```python showLineNumbers
async def filters_plain(c):
    """Genre and year range with two structures; the rating filter has no structure left, so the program does it."""
    await c.custom_command(["ZINTERSTORE", "dm:tmp:filters", "2", f"{GENRE}Drama", YEARS, "WEIGHTS", "0", "1"])
    ids = await c.custom_command(["ZRANGEBYSCORE", "dm:tmp:filters", "1990", "1999"])
    ratings = await c.zmscore(RATINGS, ids)
    await c.unlink(["dm:tmp:filters"])
    return sorted(int(text(i)) for i, r in zip(ids, ratings) if r is not None and r >= 7.5)

async def filters_search(c):
    reply = await c.custom_command(["FT.SEARCH", MOVIES_INDEX, "@genres_tags:{Drama} @release_year:[1990 1999] @vote_average:[7.5 +inf]",
                                    "NOCONTENT", "LIMIT", "0", "10000"])
    return sorted(search_ids(reply))

QUESTIONS = {
    "lookup": ("The page of movie 603", lookup_plain, lookup_search),
    "member": (f"Has user {USER} watched movie {WATCHED_ID}?", member_plain, member_search),
    "intersection": ("How many movies are Action and Crime?", intersection_plain, intersection_search),
    "top": ("The 10 most watched movies", top_plain, top_search),
    "filters": ("Dramas of 1990-1999 rated 7.5 or more", filters_plain, filters_search),
}
```

</details>

3. The program finishes the job (reads each movie's rating from `dm:ratings` and filters). Compare the two ways:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

This is a program; run it in the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
uv run python compare.py filters
```

![What the program returns: Same 105 movies; one query beats three steps and a loop](/static/diagrams/lessons/19-data-modeling/filters-text-and-vectors-commands/step-05.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
Dramas of 1990-1999 rated 7.5 or more            
┏━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━┳━━━━━━━━┓
┃ way              ┃ answer              ┃ p50 ms ┃ p99 ms ┃
┡━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━╇━━━━━━━━┩
│ plain structures │ 105 items, first 13 │  2.902 │  3.466 │
│ Valkey Search    │ 105 items, first 13 │  0.321 │  0.460 │
└──────────────────┴─────────────────────┴────────┴────────┘
same answer: yes
Search p50 is 0.1 times the plain p50
```

</details>

The plain way did a `ZINTERSTORE`, a range, a `ZMSCORE` and a filter in the program, and it is slower than the single query. It also needs `dm:years` and `dm:ratings` to exist: a new filter on the runtime or the director would need a new structure.

</div>

</div>

4. Two kinds of question have no plain answer at all. Words in a text: which movies mention a word in their title?

```bash
FT.SEARCH idx:dm:movies '@title:godfather' RETURN 2 title release_year LIMIT 0 5
```

![What FT.SEARCH does: Titles with a word: a text index finds them](/static/diagrams/lessons/19-data-modeling/filters-text-and-vectors-commands/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 4
2) "dm:movie:240"
3) 1) "title"
   2) "The Godfather Part II"
   3) "release_year"
   4) "1974"
4) "dm:movie:242"
5) 1) "title"
   2) "The Godfather Part III"
   3) "release_year"
   4) "1990"
6) "dm:movie:238"
7) 1) "title"
   2) "The Godfather"
   3) "release_year"
   4) "1972"
8) "dm:movie:13398"
9) 1) "title"
   2) "Tokyo Godfathers"
   3) "release_year"
   4) "2003"
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/filters-text-and-vectors/05.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/filters-text-and-vectors/05.mp4)

</details>

With sets you would build the word index yourself: one set per word, kept up to date on every write.

5. And nearest by meaning: the 6 movies most like The Matrix. The query vector is its stored embedding (4 KB of binary data), read with `HGET` and sent as a parameter, which needs a program; the second search keeps only Action movies from 1999 on:

<!-- source: workshops/data-modeling/similar.py -->

<details class="vk-expand"><summary>Complete file: similar.py (shipped, read only)</summary>

```python showLineNumbers
"""Movies like this one: vector search on idx:dm:movies, plain and with a filter.

  uv run python similar.py [--movie 603] [--genre Action] [--year-from 1999]

The query vector is the stored embedding of the movie (1,024 FLOAT32, 4 KB of binary data), read
with HGET and sent as a parameter of FT.SEARCH. Plain structures have no command for "nearest by
meaning": a set or a sorted set orders by a name or a number. The second query keeps only movies
of one genre from a year on, inside the same search.
"""

from __future__ import annotations

import argparse
import asyncio

from rich.table import Table

from common import MOVIE, MOVIES_INDEX, connect, console, measure, text

def knn(k: int, filter_: str = "*") -> str:
    return f"{filter_}=>[KNN {k} @embedding $vec EF_RUNTIME 100 AS distance]"

async def search(client, vector: bytes, query: str, k: int):
    reply = await client.custom_command(["FT.SEARCH", MOVIES_INDEX, query, "PARAMS", "2", "vec", vector, "SORTBY", "distance",
                                         "RETURN", "3", "title", "release_year", "distance", "LIMIT", "0", str(k), "DIALECT", "2"])
    return [(text(f[b"title"]), text(f.get(b"release_year", b"")), float(text(f[b"distance"]))) for f in reply[1].values()]

async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--movie", type=int, default=603, help="the movie to find neighbours of")
    parser.add_argument("--genre", default="Action", help="genre for the filtered search")
    parser.add_argument("--year-from", type=int, default=1999, help="earliest release year for the filtered search")
    parser.add_argument("--k", type=int, default=6, help="results, the movie itself included")
    args = parser.parse_args()

    client = await connect("dm-similar")
    vector = await client.hget(f"{MOVIE}{args.movie}", "embedding")
    if not vector:
        raise SystemExit(f"{MOVIE}{args.movie} has no embedding: run load_streaming.py first")
    title = text(await client.hget(f"{MOVIE}{args.movie}", "title"))
    runs = (("nearest by meaning", knn(args.k)),
            (f"{args.genre}, from {args.year_from}", knn(args.k, f"(@genres_tags:{{{args.genre}}} @release_year:[{args.year_from} +inf])")))
    for label, query in runs:
        rows, p50, p99 = await measure(lambda query=query: search(client, vector, query, args.k), 100)
        table = Table(title=f"Movies like {title!r}: {label} (p50 {p50:.2f} ms, p99 {p99:.2f} ms)")
        for column in ("title", "year", "distance"):
            table.add_column(column, justify="right" if column == "distance" else "left")
        for name, year, distance in rows:
            table.add_row(name, year, f"{distance:.3f}")
        console.print(table)
    await client.close()

if __name__ == "__main__":
    asyncio.run(main())
```

</details>

6. Run it:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

The vector is binary; a program sends it. Use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
uv run python similar.py
```

![What the program returns: Nearest by meaning, then with a filter](/static/diagrams/lessons/19-data-modeling/filters-text-and-vectors-commands/step-07.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
Movies like 'The Matrix': nearest by meaning 
          (p50 0.63 ms, p99 0.87 ms)          
┏━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━┳━━━━━━━━━━┓
┃ title                    ┃ year ┃ distance ┃
┡━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━╇━━━━━━━━━━┩
│ The Matrix               │ 1999 │    0.000 │
│ The Matrix Revolutions   │ 2003 │    0.376 │
│ The Matrix Reloaded      │ 2003 │    0.389 │
│ The Matrix Resurrections │ 2021 │    0.393 │
│ Bigbug                   │ 2022 │    0.427 │
│ The Animatrix            │ 2003 │    0.430 │
└──────────────────────────┴──────┴──────────┘
 Movies like 'The Matrix': Action, from 1999 (p50 
              1.08 ms, p99 1.66 ms)               
┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━┳━━━━━━━━━━┓
┃ title                        ┃ year ┃ distance ┃
┡━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━╇━━━━━━━━━━┩
│ The Matrix                   │ 1999 │    0.000 │
│ The Matrix Revolutions       │ 2003 │    0.376 │
│ The Matrix Reloaded          │ 2003 │    0.389 │
│ The Matrix Resurrections     │ 2021 │    0.393 │
│ Rogue One: A Star Wars Story │ 2016 │    0.467 │
│ Mad Max: Fury Road           │ 2015 │    0.477 │
└──────────────────────────────┴──────┴──────────┘
```

</details>

The Matrix's own sequels and their neighbours come first; the second table is the same search restricted to Action movies from 1999, in one query.

</div>

</div>

## Check

A question nobody planned for, answered with the same index:

```bash
FT.SEARCH idx:dm:movies '@genres_tags:{Horror} @release_year:[1980 1989] @vote_average:[7 +inf]' LIMIT 0 0
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 27
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/filters-text-and-vectors/06.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/filters-text-and-vectors/06.mp4)

</details>

## Why it works

Plain structures answer questions whose shape you know when you write the data: each needs its own key, kept up to date. They can combine one range with one set, not several ranges, and they know nothing about words or meaning. A Search index over the hashes answers any combination of its fields, text and vectors included, at the price of memory (lesson 6) and a query that is slower than a key. The practical rule: fixed and frequent questions get a structure; open-ended ones get the index.

## Next

[6. The price of each way: memory and writes](../6-the-price-of-each-way/)
