---
title: 11. Because you watched
sidebar:
  order: 410
---

## Outcome

You can build a "Because you watched X" row from a user's history, the seeds' vectors and hybrid KNN queries.

**Time:** 8 minutes

## Real-life use case

The personal rows of a streaming home page combine everything in this module: the user's recent likes from the watch index, each liked movie's vector, and a hybrid KNN query that keeps the results in a genre the user enjoys.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/because-you-watched" title="recommend.py reads the seeds from idx:watch, each seed's vector from its hash, and runs one hybrid KNN query per seed on idx:movies" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/because-you-watched">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["FT.SEARCH idx:watch '@user_id:[42 42] @rating:[4 5]' RETURN 2 tmdb_id primary_genre SORTBY watched_at DESC LIMIT 0 3<br/>→ 23 matches"]
    s2["HGET movie:27205 genres_tags<br/>→ 'Action,Science Fiction,Crime'"]
    s3["uv run python movies.py recommend 42"]
    s1 --> s2
    s2 --> s3
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/because-you-watched-sequence" title="Two history queries, then a vector read and a hybrid KNN query per seed" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/because-you-watched-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant app as recommend.py
    participant valkey as Valkey
    app->>valkey: FT.SEARCH idx:watch "@user_id:[42 42] @rating:[4.0 5]" … LIMIT 0 3
    valkey-->>app: 3 seeds
    app->>valkey: FT.SEARCH idx:watch "@user_id:[42 42]" RETURN 1 tmdb_id …
    valkey-->>app: 47 ids
    Note over app,valkey: for each seed
    app->>valkey: HGET movie:27205 embedding
    valkey-->>app: 4,096 bytes
    app->>valkey: FT.SEARCH idx:movies "@genres_tags:{Action} …=>[KNN 20 …]"
    valkey-->>app: 20 candidates
    app->>app: drop watched and repeated, keep 5
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/because-you-watched.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/03-valkey-search/because-you-watched.mp4). Recorded with rrweb on the workshop instance.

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

2. Find the seeds: user 42's three most recent watches rated 4 or more. *Inception*, recorded in lesson 9, is the first:

```bash
FT.SEARCH idx:watch "@user_id:[42 42] @rating:[4 5]" RETURN 2 tmdb_id primary_genre SORTBY watched_at DESC LIMIT 0 3
```

![What FT.SEARCH does: The three seeds and their primary genre](/static/diagrams/lessons/03-valkey-search/because-you-watched/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 23
2) "user:{42}:watch:46"
3) 1) "tmdb_id"
   2) "27205"
   3) "primary_genre"
   4) "Action"
4) "user:{42}:watch:45"
5) 1) "tmdb_id"
   2) "398978"
   3) "primary_genre"
   4) "Crime"
6) "user:{42}:watch:44"
7) 1) "tmdb_id"
   2) "592983"
   3) "primary_genre"
   4) "Animation"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/because-you-watched/01.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/because-you-watched/01.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/because-you-watched&step=1)

</details>

```bash
HGET movie:27205 genres_tags
```

![What HGET does: Inception's genres; the row filters on the first one, Action](/static/diagrams/lessons/03-valkey-search/because-you-watched/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"Action,Science Fiction,Crime"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/because-you-watched/02.mp4" aria-label="Valkey Admin sending HGET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HGET in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/because-you-watched/02.mp4)

[Watch HGET in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/because-you-watched&step=2)

</details>

3. Read the pipeline. `because_you_watched()` runs the steps of the sequence diagram above:

| Step | Code | Why |
| --- | --- | --- |
| 1. Seeds | `user_history(client, user_id, min_rating=4.0, limit=3)` | recent and liked: a better signal than everything ever watched |
| 2. Seen | `watched_ids(client, user_id)` | never recommend a movie the user already watched |
| 3. Seed vector | `movie_vector(client, tmdb_id)` | the query vector, straight from the hash |
| 4. Candidates | `knn(…, k=20, query="@genres_tags:{Action} @vote_count:[200 +inf]")` | close in meaning, in a genre the user just enjoyed, known enough to show |
| 5. Rank | the loop over `candidates` | 20 candidates so that 5 remain after removing watched and repeated movies |

<!-- source: workshops/recommendations/recommend.py -->

<details class="vk-expand"><summary>Complete implementation · recommend.py, used by movies.py recommend</summary>

```python showLineNumbers
"""Because you watched ...": personal recommendations from the two indexes.

1. idx:watch  the user's most recent highly rated watches (the seeds) and
              everything they have already watched
2. movie:<id> each seed's embedding, read straight from its hash
3. idx:movies KNN from each seed's vector, filtered to the seed's main genre
              and to movies with enough votes to be worth recommending
4. the application removes watched movies and duplicates, keeps the closest
"""

from __future__ import annotations

from dataclasses import dataclass

from common import MOVIE_PREFIX, escape_tag, text
from history import user_history, watched_ids
from search import knn, movie_vector

@dataclass
class Row:
    seed: str
    title: str
    year: str
    distance: float
    votes: str

def because_you_watched(client, user_id: int, *, seeds: int = 3, per_seed: int = 5, min_votes: int = 200) -> list[Row]:
    _, recent = user_history(client, user_id, min_rating=4.0, limit=seeds)
    if not recent:
        return []
    seen = watched_ids(client, user_id)
    rows: list[Row] = []
    picked: set[str] = set()
    for _, watch in recent:
        seed_key = f"{MOVIE_PREFIX}{watch['tmdb_id']}"
        seed_title = text(client.hget(seed_key, "title"))
        genre = watch.get("primary_genre")
        query = f"@vote_count:[{min_votes} +inf]"
        if genre:
            query = f"@genres_tags:{{{escape_tag(genre)}}} {query}"
        # Ask for extra candidates: some are already watched or picked for another seed.
        _, candidates = knn(client, movie_vector(client, int(watch["tmdb_id"])), k=per_seed * 4,
                            query=query, fields=["title", "release_year", "vote_count", "distance"])
        kept = 0
        for key, fields in candidates:
            tmdb_id = key.removeprefix(MOVIE_PREFIX)
            if tmdb_id in seen or key in picked:
                continue
            picked.add(key)
            rows.append(Row(seed_title, fields.get("title", ""), fields.get("release_year", ""),
                            float(fields.get("distance", "nan")), fields.get("vote_count", "")))
            kept += 1
            if kept == per_seed:
                break
    return rows
```

</details>

4. Build the row:

```bash
uv run python movies.py recommend 42
```

![What the program returns: Five recommendations per seed](/static/diagrams/lessons/03-valkey-search/because-you-watched/step-03.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
> FT.SEARCH idx:watch '@user_id:[42 42] @rating:[4.0 5]' RETURN 4 tmdb_id rating watched_at primary_genre SORTBY watched_at DESC LIMIT 0 3  5.23 ms
> FT.SEARCH idx:watch '@user_id:[42 42]' RETURN 1 tmdb_id LIMIT 0 10000  0.38 ms
> FT.SEARCH idx:movies '@genres_tags:{Action} @vote_count:[200 +inf]=>[KNN 20 @embedding $vector AS distance]' PARAMS 2 vector <4096-byte FLOAT32 vector> RETURN 4 title release_year vote_count distance SORTBY distance ASC LIMIT 0 20 DIALECT 2  3.88 ms
> FT.SEARCH idx:movies '@genres_tags:{Crime} @vote_count:[200 +inf]=>[KNN 20 @embedding $vector AS distance]' PARAMS 2 vector <4096-byte FLOAT32 vector> RETURN 4 title release_year vote_count distance SORTBY distance ASC LIMIT 0 20 DIALECT 2  1.83 ms
> FT.SEARCH idx:movies '@genres_tags:{Animation} @vote_count:[200 +inf]=>[KNN 20 @embedding $vector AS distance]' PARAMS 2 vector <4096-byte FLOAT32 vector> RETURN 4 title release_year vote_count distance SORTBY distance ASC LIMIT 0 20 DIALECT 2  2.63 ms
Recommendations for user 42                                                        
┏━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━┳━━━━━━━┳━━━━━━━━━━┓
┃ because you watched ┃ title                           ┃ year ┃ votes ┃ distance ┃
┡━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━╇━━━━━━━╇━━━━━━━━━━┩
│ Inception           │ Inception: The Cobol Job        │ 2010 │ 321   │ 0.304    │
│ Inception           │ Mission: Impossible             │ 1996 │ 10486 │ 0.456    │
│ Inception           │ Hitman                          │ 2007 │ 3816  │ 0.478    │
│ Inception           │ Hollow Man                      │ 2000 │ 3000  │ 0.479    │
│ Inception           │ Ink                             │ 2009 │ 360   │ 0.481    │
│ The Irishman        │ The Devil's Own                 │ 1997 │ 1434  │ 0.416    │
│ The Irishman        │ Kill the Irishman               │ 2011 │ 752   │ 0.423    │
│ The Irishman        │ In the Line of Fire             │ 1993 │ 1925  │ 0.449    │
│ The Irishman        │ The Guard                       │ 2011 │ 1493  │ 0.468    │
│ The Irishman        │ The Punisher: One Last Kill     │ 2026 │ 2433  │ 0.480    │
│ Spellbound          │ Tangled                         │ 2010 │ 12909 │ 0.367    │
│ Spellbound          │ Strange Magic                   │ 2015 │ 611   │ 0.394    │
│ Spellbound          │ Spirited Away                   │ 2001 │ 19274 │ 0.400    │
│ Spellbound          │ Cinderella III: A Twist in Time │ 2007 │ 1366  │ 0.403    │
│ Spellbound          │ Earwig and the Witch            │ 2021 │ 321   │ 0.404    │
└─────────────────────┴─────────────────────────────────┴──────┴───────┴──────────┘
```

</details>

Five queries and six `HGET`s produce the row in about 20 ms of Valkey time.

5. Read the results critically:

- **The Inception row is filtered by the wrong genre.** The seed's `primary_genre` is the first in its list, *Action*, so the filter excludes most of the science fiction close to *Inception*.
- **Making-of films and shorts rank first.** *Inception: The Cobol Job* is a short prequel; `@runtime:[60 +inf]` keeps features only.
- **Distance alone ignores quality.** A real ranker also weighs rating, popularity and recency.

Exercise 4 in the next lesson fixes the first two.

## Check

Another user's row; users with no watch rated 4 or more get an empty row, which the trending counter from lesson 10 can fill:

```bash
uv run python movies.py recommend 777
```

<details class="vk-expand"><summary>Expected output</summary>

```text
> FT.SEARCH idx:watch '@user_id:[777 777] @rating:[4.0 5]' RETURN 4 tmdb_id rating watched_at primary_genre SORTBY watched_at DESC LIMIT 0 3  5.11 ms
> FT.SEARCH idx:watch '@user_id:[777 777]' RETURN 1 tmdb_id LIMIT 0 10000  0.26 ms
> FT.SEARCH idx:movies '@genres_tags:{Western} @vote_count:[200 +inf]=>[KNN 20 @embedding $vector AS distance]' PARAMS 2 vector <4096-byte FLOAT32 vector> RETURN 4 title release_year vote_count distance SORTBY distance ASC LIMIT 0 20 DIALECT 2  4.59 ms
> FT.SEARCH idx:movies '@genres_tags:{War} @vote_count:[200 +inf]=>[KNN 20 @embedding $vector AS distance]' PARAMS 2 vector <4096-byte FLOAT32 vector> RETURN 4 title release_year vote_count distance SORTBY distance ASC LIMIT 0 20 DIALECT 2  2.63 ms
> FT.SEARCH idx:movies '@genres_tags:{Comedy} @vote_count:[200 +inf]=>[KNN 20 @embedding $vector AS distance]' PARAMS 2 vector <4096-byte FLOAT32 vector> RETURN 4 title release_year vote_count distance SORTBY distance ASC LIMIT 0 20 DIALECT 2  3.81 ms
Recommendations for user 777                                                                
┏━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━┳━━━━━━━┳━━━━━━━━━━┓
┃ because you watched   ┃ title                                  ┃ year ┃ votes ┃ distance ┃
┡━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━╇━━━━━━━╇━━━━━━━━━━┩
│ Desperate Riders      │ The Kid                                │ 2019 │ 339   │ 0.427    │
│ Desperate Riders      │ The Rider                              │ 2018 │ 586   │ 0.431    │
│ Desperate Riders      │ The Cowboys                            │ 1972 │ 278   │ 0.444    │
│ Desperate Riders      │ Butch Cassidy and the Sundance Kid     │ 1969 │ 2601  │ 0.450    │
│ Desperate Riders      │ The Missing                            │ 2003 │ 724   │ 0.452    │
│ 1917                  │ Deathwatch                             │ 2002 │ 241   │ 0.365    │
│ 1917                  │ Joyeux Noel                            │ 2005 │ 957   │ 0.419    │
│ 1917                  │ U-571                                  │ 2000 │ 1448  │ 0.450    │
│ 1917                  │ Don't Look Now... We're Being Shot At! │ 1966 │ 1517  │ 0.457    │
│ 1917                  │ Fury                                   │ 2014 │ 13436 │ 0.469    │
│ State buoni se potete │ La scuola più bella del mondo          │ 2014 │ 229   │ 0.458    │
│ State buoni se potete │ Sotto una buona stella                 │ 2014 │ 294   │ 0.460    │
│ State buoni se potete │ Ciao, Professore!                      │ 1992 │ 406   │ 0.478    │
│ State buoni se potete │ Un Natale al Sud                       │ 2016 │ 236   │ 0.480    │
│ State buoni se potete │ Miracle in Milan                       │ 1951 │ 276   │ 0.481    │
└───────────────────────┴────────────────────────────────────────┴──────┴───────┴──────────┘
```

</details>

## Why it works

Each step is an index lookup or a key read, so the row costs a few milliseconds of Valkey time however large the catalog grows. The application owns the ranking: Valkey returns candidates that are close and pass the filters, and the code decides what is worth a slot on the page. A finished row can be cached per user for a few minutes with `SET … EX 300`.

## Next

[12. Exercises and clean up](../12-exercises-and-clean-up/)
