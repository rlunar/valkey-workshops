---
title: 7. Hybrid search and EF_RUNTIME
sidebar:
  order: 370
---

## Outcome

You can restrict a vector search to movies that match a filter, and raise EF_RUNTIME when a filter costs recall.

**Time:** 7 minutes

## Real-life use case

"More like this" should show films people know, in the same language or genre, never the documentary about the film. A hybrid query puts the filter in front of the KNN clause, so the vector search only ranks movies that pass it.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/hybrid-search-and-ef-runtime" title="A filter before =&gt; selects candidates; KNN ranks them by distance; EF_RUNTIME widens the search through the HNSW graph" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/hybrid-search-and-ef-runtime">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    app["movies.py similar"]
    filter[("filter<br/>@vote_count:[1000 …]")]
    knn[("KNN 6 @embedding<br/>HNSW, EF_RUNTIME")]
    rows["6 nearest that pass"]
    app -->|"filter=>"| filter
    filter -->|"candidates"| knn
    knn -->|"by distance"| rows
```

</details>

## Do it

1. Keep only movies with 1,000 votes or more. `--filter` puts the expression in front of `=>`:

`movies.py similar` is the program from lesson 6; `--filter` becomes the `query` argument of `knn()`, and `--ef-runtime` is passed to `knn_clause()`.

<!-- source: workshops/recommendations/search.py functions: knn_clause, knn -->

<details class="vk-expand"><summary>search.py · knn_clause() and knn(), used by movies.py similar --filter</summary>

```python showLineNumbers
def knn_clause(k: int, ef_runtime: int | None = None) -> str:
    """The KNN part of a query. EF_RUNTIME keeps more candidates while walking the HNSW graph."""
    ef = f" EF_RUNTIME {ef_runtime}" if ef_runtime else ""
    return f"[KNN {k} @embedding $vector{ef} AS distance]"

def knn(client, vector: bytes, *, k: int = 10, query: str = "*", fields: list[str] | None = None,
        ef_runtime: int | None = None):
    """Vector search: the k nearest movies to `vector`, optionally among those matching `query`.

    `query=>[KNN ...]` is a hybrid query: the filter selects candidates first and
    the vector search ranks only those. `distance` is the cosine distance (0 = same direction).
    """
    fields = fields or [*LIST_FIELDS, "distance"]
    return search_reply(run(client, "FT.SEARCH", MOVIES_INDEX, f"{query}=>{knn_clause(k, ef_runtime)}",
                            "PARAMS", "2", "vector", vector, *returned(fields),
                            "SORTBY", "distance", "ASC", "LIMIT", "0", str(k), "DIALECT", "2"))
```

</details>

```bash
uv run python movies.py similar 862 -k 5 --filter '@vote_count:[1000 +inf]'
```

![What the program returns: Toy Story's neighbours among movies with 1,000 votes or more](/static/diagrams/lessons/03-valkey-search/hybrid-search-and-ef-runtime-commands/step-01.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
> FT.SEARCH idx:movies '@vote_count:[1000 +inf]=>[KNN 6 @embedding $vector AS distance]' PARAMS 2 vector <4096-byte FLOAT32 vector> RETURN 6 title release_year genres vote_average vote_count distance SORTBY distance ASC LIMIT 0 6 DIALECT 2  1.11 ms
More like Toy Story                                                                                                                  
┏━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━┓
┃ tmdb_id ┃ title                ┃ release_year ┃ genres                               ┃ vote_average ┃ vote_count ┃ distance       ┃
┡━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━┩
│ 863     │ Toy Story 2          │ 1999         │ Animation, Comedy, Family            │ 7.624        │ 15618      │ 0.21528634429  │
│ 10193   │ Toy Story 3          │ 2010         │ Animation, Family, Comedy            │ 7.818        │ 16452      │ 0.217148646712 │
│ 301528  │ Toy Story 4          │ 2019         │ Family, Comedy, Animation, Adventure │ 7.462        │ 11141      │ 0.22346034646  │
│ 1084244 │ Toy Story 5          │ 2026         │ Animation, Family, Comedy, Adventure │ 8.236        │ 2925       │ 0.323784798384 │
│ 213121  │ Toy Story of Terror! │ 2013         │ Adventure, Animation, Comedy, Family │ 7.3          │ 1093       │ 0.377000749111 │
└─────────┴──────────────────────┴──────────────┴──────────────────────────────────────┴──────────────┴────────────┴────────────────┘
```

</details>

2. Exclude a genre. A `-` in front of a clause excludes its matches; write `--filter=…` so the leading `-` is not read as an option:

```bash
uv run python movies.py similar 603 -k 6 --filter='-@genres_tags:{Documentary}'
```

![What the program returns: The Matrix's neighbours without documentaries](/static/diagrams/lessons/03-valkey-search/hybrid-search-and-ef-runtime-commands/step-02.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
> FT.SEARCH idx:movies '-@genres_tags:{Documentary}=>[KNN 7 @embedding $vector AS distance]' PARAMS 2 vector <4096-byte FLOAT32 vector> RETURN 6 title release_year genres vote_average vote_count distance SORTBY distance ASC LIMIT 0 7 DIALECT 2  1.01 ms
More like The Matrix                                                                                                                   
┏━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━┓
┃ tmdb_id ┃ title                    ┃ release_year ┃ genres                             ┃ vote_average ┃ vote_count ┃ distance       ┃
┡━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━┩
│ 605     │ The Matrix Revolutions   │ 2003         │ Action, Thriller, Science Fiction  │ 6.76         │ 11261      │ 0.376389235258 │
│ 604     │ The Matrix Reloaded      │ 2003         │ Action, Thriller, Science Fiction  │ 7.1          │ 12523      │ 0.389358401299 │
│ 624860  │ The Matrix Resurrections │ 2021         │ Science Fiction, Action, Adventure │ 6.296        │ 6876       │ 0.393323123455 │
│ 24660   │ A Detective Story        │ 2003         │ Science Fiction, Animation, Crime  │ 7.2          │ 156        │ 0.403677105904 │
│ 933398  │ 12 Hours                 │ 2022         │ Action, Crime, Adventure           │ 6.8          │ 10         │ 0.406890302896 │
│ 1098447 │ The Stratum              │ 2023         │ Science Fiction, Action, Thriller  │ 5.2          │ 10         │ 0.409507334232 │
└─────────┴──────────────────────────┴──────────────┴────────────────────────────────────┴──────────────┴────────────┴────────────────┘
```

</details>

HNSW is approximate. Skipping the nodes that fail the filter changes the path through the graph, and the search can miss a neighbour that passes the filter.

3. Keep more candidates while walking the graph. `EF_RUNTIME` (default 10) sets how many:

```bash
uv run python movies.py similar 603 -k 6 --filter='-@genres_tags:{Documentary}' --ef-runtime 100
```

![What the program returns: EF_RUNTIME 100 finds the neighbours the default missed](/static/diagrams/lessons/03-valkey-search/hybrid-search-and-ef-runtime-commands/step-03.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
> FT.SEARCH idx:movies '-@genres_tags:{Documentary}=>[KNN 7 @embedding $vector EF_RUNTIME 100 AS distance]' PARAMS 2 vector <4096-byte FLOAT32 vector> RETURN 6 title release_year genres vote_average vote_count distance SORTBY distance ASC LIMIT 0 7 DIALECT 2  1.84 ms
More like The Matrix                                                                                                                   
┏━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━┓
┃ tmdb_id ┃ title                    ┃ release_year ┃ genres                             ┃ vote_average ┃ vote_count ┃ distance       ┃
┡━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━┩
│ 605     │ The Matrix Revolutions   │ 2003         │ Action, Thriller, Science Fiction  │ 6.76         │ 11261      │ 0.376389235258 │
│ 604     │ The Matrix Reloaded      │ 2003         │ Action, Thriller, Science Fiction  │ 7.1          │ 12523      │ 0.389358401299 │
│ 624860  │ The Matrix Resurrections │ 2021         │ Science Fiction, Action, Adventure │ 6.296        │ 6876       │ 0.393323123455 │
│ 24660   │ A Detective Story        │ 2003         │ Science Fiction, Animation, Crime  │ 7.2          │ 156        │ 0.403677105904 │
│ 120172  │ Another World            │ 2014         │ Action, Drama, Science Fiction     │ 3.8          │ 69         │ 0.405910909176 │
│ 933398  │ 12 Hours                 │ 2022         │ Action, Crime, Adventure           │ 6.8          │ 10         │ 0.406890302896 │
└─────────┴──────────────────────────┴──────────────┴────────────────────────────────────┴──────────────┴────────────┴────────────────┘
```

</details>

Compare the two lists. With `EF_RUNTIME 100`, *Another World* (distance 0.406) appears ahead of *12 Hours* (0.407): the default search had skipped it. The query takes about twice as long. Which neighbours the default misses depends on how the graph was built, so your lists can differ; higher values raise recall further at a growing cost.

4. Open a console and look at how Valkey Search chooses its strategy.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/hybrid-search-and-ef-runtime.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/03-valkey-search/hybrid-search-and-ef-runtime.mp4). Recorded with rrweb on the workshop instance.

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

```bash
CONFIG GET search.prefiltering-threshold-ratio
```

![What CONFIG GET does: Below 0.1% of the documents, the filter's matches are compared one by one](/static/diagrams/lessons/03-valkey-search/hybrid-search-and-ef-runtime-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "search.prefiltering-threshold-ratio"
2) "0.001"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/hybrid-search-and-ef-runtime/01.mp4" aria-label="Valkey Admin sending CONFIG GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/hybrid-search-and-ef-runtime/01.mp4)

</details>

When a filter matches fewer than 0.1% of the documents, Valkey Search computes the exact distance to each match (pre-filtering); otherwise it walks the HNSW graph and skips non-matching nodes. Either way the reply has k movies that pass the filter.

## Check

The Matrix's three nearest well-known films:

```bash
uv run python movies.py similar 603 -k 3 --filter '@vote_count:[5000 +inf]'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
> FT.SEARCH idx:movies '@vote_count:[5000 +inf]=>[KNN 4 @embedding $vector AS distance]' PARAMS 2 vector <4096-byte FLOAT32 vector> RETURN 6 title release_year genres vote_average vote_count distance SORTBY distance ASC LIMIT 0 4 DIALECT 2  2.22 ms
More like The Matrix                                                                                                                   
┏━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━┓
┃ tmdb_id ┃ title                    ┃ release_year ┃ genres                             ┃ vote_average ┃ vote_count ┃ distance       ┃
┡━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━┩
│ 605     │ The Matrix Revolutions   │ 2003         │ Action, Thriller, Science Fiction  │ 6.76         │ 11261      │ 0.376389235258 │
│ 604     │ The Matrix Reloaded      │ 2003         │ Action, Thriller, Science Fiction  │ 7.1          │ 12523      │ 0.389358401299 │
│ 624860  │ The Matrix Resurrections │ 2021         │ Science Fiction, Action, Adventure │ 6.296        │ 6876       │ 0.393323123455 │
└─────────┴──────────────────────────┴──────────────┴────────────────────────────────────┴──────────────┴────────────┴────────────────┘
```

</details>

## Why it works

A hybrid query is a filter and a ranking in one request: the filter is any `FT.SEARCH` expression (tags, ranges, words, negations), and only its matches are ranked by distance. With a selective filter, a graph walk visits mostly non-matching nodes, so it stops early and can miss neighbours; `EF_RUNTIME` makes it keep a larger candidate list. Measure recall on your own queries before raising it everywhere.

## Next

[8. Semantic search with Ollama](../8-semantic-search-with-ollama/)
