---
title: 6. Vectors and KNN
sidebar:
  order: 360
---

## Outcome

You can find the movies whose embeddings are nearest to a movie's own embedding with a KNN query.

**Time:** 6 minutes

## Real-life use case

"More like this" rows need movies that are about the same thing, even when they share no words with the movie on screen. Embeddings turn each overview into a vector, and a KNN query returns the nearest vectors.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/vectors-and-knn" title="The query vector is The Matrix's own embedding; KNN walks the HNSW graph and returns the nearest movies by cosine distance" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/vectors-and-knn">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    app["movies.py similar"]
    hash[("movie:603<br/>embedding: 4,096 bytes")]
    idx[("idx:movies<br/>HNSW graph")]
    app -->|"HGET vector"| hash
    app -->|"KNN query"| idx
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/vectors-and-knn.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/03-valkey-search/vectors-and-knn.mp4). Recorded with rrweb on the workshop instance.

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

2. Check the vector's size. Each `embedding` holds 1,024 FLOAT32 values that Qwen3-Embedding-0.6B computed from `"<title>. <tagline>. <overview>"`:

```bash
HSTRLEN movie:603 embedding
```

![What HSTRLEN does: 1,024 values × 4 bytes](/static/diagrams/lessons/03-valkey-search/vectors-and-knn-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4096
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/vectors-and-knn/01.mp4" aria-label="Valkey Admin sending HSTRLEN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSTRLEN in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/vectors-and-knn/01.mp4)

</details>

Texts with similar meaning get vectors that point in similar directions. The cosine distance, `1 − cos(angle)`, is 0 for the same direction and grows as meanings drift apart. A KNN (k nearest neighbours) query returns the k movies with the smallest distance to a query vector.

3. Run the query from Python. A KNN query takes the vector as 4,096 raw bytes in `PARAMS`, which you cannot type into Valkey Admin or valkey-cli, so this step runs in the terminal. `movies.py similar` reads the movie's vector and sends it:

| Function | What it does |
| --- | --- |
| `movie_vector()` | `HGET movie:<id> embedding`: the query vector, straight from the hash |
| `knn_clause()` | builds `[KNN k @embedding $vector AS distance]` |
| `knn()` | sends `FT.SEARCH idx:movies '<filter>=>[KNN …]' PARAMS 2 vector <bytes> … SORTBY distance DIALECT 2` |
| `similar()` | asks for k + 1 and drops the movie itself, which is at distance 0 |

The query, as `movies.py` prints it:

```text
FT.SEARCH idx:movies '*=>[KNN 6 @embedding $vector AS distance]'   # among all (*), the 6 nearest
  PARAMS 2 vector <4096-byte FLOAT32 vector>                          # the value of $vector
  RETURN 6 title release_year genres vote_average vote_count distance
  SORTBY distance ASC LIMIT 0 6                                       # nearest first
  DIALECT 2                                                           # the syntax with =>[KNN] and $params
```

<!-- source: workshops/recommendations/search.py functions: movie_vector, knn_clause, knn, similar -->

<details class="vk-expand"><summary>search.py · movie_vector(), knn_clause(), knn() and similar(), used by movies.py similar</summary>

```python showLineNumbers
def movie_vector(client, tmdb_id: int) -> bytes:
    vector = client.hget(f"{MOVIE_PREFIX}{tmdb_id}", "embedding")
    if vector is None:
        raise SystemExit(f"movie:{tmdb_id} has no embedding (not loaded, or no overview)")
    return vector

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

def similar(client, tmdb_id: int, *, k: int = 10, query: str = "*", ef_runtime: int | None = None):
    """More like this: KNN from a movie's own vector, without the movie itself."""
    total, rows = knn(client, movie_vector(client, tmdb_id), k=k + 1, query=query, ef_runtime=ef_runtime)
    return total, [(key, fields) for key, fields in rows if key != f"{MOVIE_PREFIX}{tmdb_id}"][:k]
```

</details>

```bash
uv run python movies.py similar 603 -k 5
```

![What the program returns: The five nearest movies to The Matrix](/static/diagrams/lessons/03-valkey-search/vectors-and-knn-commands/step-02.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
> FT.SEARCH idx:movies '*=>[KNN 6 @embedding $vector AS distance]' PARAMS 2 vector <4096-byte FLOAT32 vector> RETURN 6 title release_year genres vote_average vote_count distance SORTBY distance ASC LIMIT 0 6 DIALECT 2  0.57 ms
More like The Matrix                                                                                                                                  
┏━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━┓
┃ tmdb_id ┃ title                                    ┃ release_year ┃ genres                            ┃ vote_average ┃ vote_count ┃ distance       ┃
┡━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━┩
│ 14543   │ The Matrix Revisited                     │ 2001         │ Documentary                       │ 6.8          │ 204        │ 0.320581763983 │
│ 605     │ The Matrix Revolutions                   │ 2003         │ Action, Thriller, Science Fiction │ 6.76         │ 11261      │ 0.376389235258 │
│ 1217455 │ The Matrix: Generation                   │ 2023         │ Documentary                       │ 6.9          │ 25         │ 0.381550759077 │
│ 684735  │ Making 'Enter the Matrix'                │ 2003         │ Documentary                       │ 5.8          │ 8          │ 0.381835460663 │
│ 684709  │ Mind Over Matter: The Physicality of the │ 2004         │ Documentary                       │ 6.8          │ 8          │ 0.386405348778 │
│         │ Matrix Future                            │              │                                   │              │            │                │
└─────────┴──────────────────────────────────────────┴──────────────┴───────────────────────────────────┴──────────────┴────────────┴────────────────┘
```

</details>

The whole search takes about half a millisecond. The nearest movies are close in meaning, but most are documentaries about the film that few people rated; lesson 7 filters them out. Your last digits of `distance` can differ.

4. Try a movie from another genre:

```bash
uv run python movies.py similar 862 -k 5
```

![What the program returns: The five nearest movies to Toy Story](/static/diagrams/lessons/03-valkey-search/vectors-and-knn-commands/step-03.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
> FT.SEARCH idx:movies '*=>[KNN 6 @embedding $vector AS distance]' PARAMS 2 vector <4096-byte FLOAT32 vector> RETURN 6 title release_year genres vote_average vote_count distance SORTBY distance ASC LIMIT 0 6 DIALECT 2  0.54 ms
More like Toy Story                                                                                                                                   
┏━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━┓
┃ tmdb_id ┃ title                                 ┃ release_year ┃ genres                               ┃ vote_average ┃ vote_count ┃ distance       ┃
┡━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━┩
│ 863     │ Toy Story 2                           │ 1999         │ Animation, Comedy, Family            │ 7.624        │ 15618      │ 0.21528634429  │
│ 10193   │ Toy Story 3                           │ 2010         │ Animation, Family, Comedy            │ 7.818        │ 16452      │ 0.217148646712 │
│ 301528  │ Toy Story 4                           │ 2019         │ Family, Comedy, Animation, Adventure │ 7.462        │ 11141      │ 0.22346034646  │
│ 1084244 │ Toy Story 5                           │ 2026         │ Animation, Family, Comedy, Adventure │ 8.236        │ 2925       │ 0.323784798384 │
│ 406122  │ Toy Story at 20: To Infinity and      │ 2015         │ Documentary                          │ 7.1          │ 15         │ 0.33104839921  │
│         │ Beyond                                │              │                                      │              │            │                │
└─────────┴───────────────────────────────────────┴──────────────┴──────────────────────────────────────┴──────────────┴────────────┴────────────────┘
```

</details>

## Check

The three movies nearest to *Inception*:

```bash
uv run python movies.py similar 27205 -k 3
```

<details class="vk-expand"><summary>Expected output</summary>

```text
> FT.SEARCH idx:movies '*=>[KNN 4 @embedding $vector AS distance]' PARAMS 2 vector <4096-byte FLOAT32 vector> RETURN 6 title release_year genres vote_average vote_count distance SORTBY distance ASC LIMIT 0 4 DIALECT 2  0.55 ms
More like Inception                                                                                                                              
┏━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━┓
┃ tmdb_id ┃ title                    ┃ release_year ┃ genres                                       ┃ vote_average ┃ vote_count ┃ distance       ┃
┡━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━┩
│ 64956   │ Inception: The Cobol Job │ 2010         │ Animation, Action, Thriller, Science Fiction │ 7.3          │ 321        │ 0.303669214249 │
│ 315959  │ Murder in My Mind        │ 1997         │ Thriller, Science Fiction, TV Movie          │ 4.5          │ 4          │ 0.42224919796  │
│ 29516   │ Fugitive Mind            │ 1999         │ Science Fiction, Thriller, Action            │ 6.2          │ 10         │ 0.43295994401  │
└─────────┴──────────────────────────┴──────────────┴──────────────────────────────────────────────┴──────────────┴────────────┴────────────────┘
```

</details>

## Why it works

HNSW (Hierarchical Navigable Small World) links each vector to its 16 nearest neighbours in layered graphs. A search enters at the top layer and walks towards the query vector, so it visits a few hundred vectors instead of all 242,142. The answer is approximate: it can miss a true neighbour, which lesson 7 measures and fixes.

## Next

[7. Hybrid search and EF_RUNTIME](../7-hybrid-search-and-ef-runtime/)
