---
title: 8. Semantic search with Ollama
sidebar:
  order: 380
---

## Outcome

You can search the catalog by meaning from a phrase a user types, by embedding it with the same model as the catalog.

**Time:** 8 minutes

## Real-life use case

Users describe what they want to watch: "a story about traveling back in time". Word search misses films that never use those words. Semantic search embeds the phrase and finds the nearest movies.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/semantic-search-with-ollama" title="The phrase goes to Ollama, which returns a 1024-dimension vector; the vector goes to a hybrid KNN query on idx:movies" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/semantic-search-with-ollama">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    user(["a phrase"])
    app["movies.py semantic"]
    ollama["Ollama<br/>qwen3-embedding:0.6b"]
    idx[("idx:movies<br/>KNN")]
    user --> app
    app -->|"/api/embed"| ollama
    app -->|"KNN query"| idx
```

</details>

## Do it

1. Check that Ollama has the embedding model. The workshop instance runs [Ollama](https://ollama.com/) on `127.0.0.1:11434`:

```bash
curl -s 127.0.0.1:11434/api/tags | jq -r '.models[].name'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
qwen3-embedding:0.6b
nomic-embed-text-v2-moe:latest
all-minilm:l6-v2
gpt-oss:20b
codellama:latest
```

</details>

2. Read how the phrase becomes a vector. `embed_query()` sends the phrase to Ollama and normalizes the reply to length 1:

```python
body = {"model": model, "input": f"{QUERY_INSTRUCTION}{words}"}   # the instruction the model card asks for
vector = np.asarray(json.load(response)["embeddings"][0], dtype=np.float32)
return (vector / np.linalg.norm(vector)).tobytes()                # 4,096 bytes, like the stored vectors
```

Qwen3-Embedding embeds documents as they are and expects an instruction in front of each query: `Instruct: Given a web search query, retrieve relevant passages that answer the query\nQuery:`. Vectors from different models, or from the same model with a different instruction, are not comparable.

<!-- source: workshops/recommendations/search.py functions: embed_query, semantic -->

<details class="vk-expand"><summary>search.py · embed_query() and semantic(), used by movies.py semantic</summary>

```python showLineNumbers
def embed_query(words: str) -> bytes:
    """Embed a search phrase with the same model as the catalog, through Ollama."""
    import numpy as np

    host = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434").rstrip("/")
    model = os.environ.get("EMBEDDING_MODEL", "qwen3-embedding:0.6b")
    body = json.dumps({"model": model, "input": f"{QUERY_INSTRUCTION}{words}"}).encode()
    request = urllib.request.Request(f"{host}/api/embed", data=body, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            vector = np.asarray(json.load(response)["embeddings"][0], dtype=np.float32)
    except OSError as error:
        raise SystemExit(f"Ollama at {host} did not answer ({error}); run: ollama pull {model}") from error
    return (vector / np.linalg.norm(vector)).tobytes()

def semantic(client, words: str, *, k: int = 10, query: str = "*"):
    return knn(client, embed_query(words), k=k, query=query)
```

</details>

3. Search by meaning, among movies with 1,000 votes or more:

```bash
uv run python movies.py semantic "a story about traveling back in time" -k 5 --filter '@vote_count:[1000 +inf]'
```

![What the program returns: Movies about time travel, found by meaning](/static/diagrams/lessons/03-valkey-search/semantic-search-with-ollama-commands/step-01.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
embedded the query with Ollama  4484 ms
> FT.SEARCH idx:movies '@vote_count:[1000 +inf]=>[KNN 5 @embedding $vector AS distance]' PARAMS 2 vector <4096-byte FLOAT32 vector> RETURN 6 title release_year genres vote_average vote_count distance SORTBY distance ASC LIMIT 0 5 DIALECT 2  7.15 ms
Semantic search: a story about traveling back in time                                                                                    
┏━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━┓
┃ tmdb_id ┃ title                      ┃ release_year ┃ genres                             ┃ vote_average ┃ vote_count ┃ distance       ┃
┡━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━┩
│ 14139   │ Timecrimes                 │ 2007         │ Science Fiction, Thriller          │ 7.0          │ 1582       │ 0.37003877759  │
│ 105     │ Back to the Future         │ 1985         │ Adventure, Comedy, Science Fiction │ 8.331        │ 22831      │ 0.392409354448 │
│ 2135    │ The Time Machine           │ 2002         │ Science Fiction, Adventure, Action │ 6.4          │ 2735       │ 0.400216966867 │
│ 24420   │ The Time Traveler's Wife   │ 2009         │ Drama, Romance, Fantasy            │ 7.0          │ 2848       │ 0.417221397161 │
│ 165     │ Back to the Future Part II │ 1989         │ Adventure, Comedy, Science Fiction │ 7.784        │ 14537      │ 0.434932172298 │
└─────────┴────────────────────────────┴──────────────┴────────────────────────────────────┴──────────────┴────────────┴────────────────┘
```

</details>

*Back to the Future* is second, although its overview never says "time travel", so the word search in lesson 3 could not rank it. The first call takes a few seconds while Ollama loads the model; later calls take about 100 ms. The Valkey query itself takes a few milliseconds.

4. Run a search without the popularity filter, then with it:

```bash
uv run python movies.py semantic "a heist that goes wrong in a casino" -k 5
```

![What the program returns: Without a filter: close in meaning, barely known](/static/diagrams/lessons/03-valkey-search/semantic-search-with-ollama-commands/step-02.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
embedded the query with Ollama  108 ms
> FT.SEARCH idx:movies '*=>[KNN 5 @embedding $vector AS distance]' PARAMS 2 vector <4096-byte FLOAT32 vector> RETURN 6 title release_year genres vote_average vote_count distance SORTBY distance ASC LIMIT 0 5 DIALECT 2  7.94 ms
Semantic search: a heist that goes wrong in a casino                                                                          
┏━━━━━━━━━┳━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━┓
┃ tmdb_id ┃ title     ┃ release_year ┃ genres                                   ┃ vote_average ┃ vote_count ┃ distance       ┃
┡━━━━━━━━━╇━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━┩
│ 336004  │ Heist     │ 2015         │ Action, Crime, Thriller, Drama, TV Movie │ 6.1          │ 1039       │ 0.357460647821 │
│ 364895  │ The Heist │ 1961         │ Drama, Crime                             │ 5.6          │ 4          │ 0.370047599077 │
│ 62583   │ Windfall  │ 2002         │ Action, Thriller                         │ 5.0          │ 14         │ 0.373440027237 │
│ 1170944 │ Heist 88  │ 2023         │ Crime, Drama                             │ 6.6          │ 116        │ 0.39015302062  │
│ 58631   │ 29 Palms  │ 2002         │ Comedy, Crime, Drama, Thriller           │ 4.7          │ 38         │ 0.391504406929 │
└─────────┴───────────┴──────────────┴──────────────────────────────────────────┴──────────────┴────────────┴────────────────┘
```

</details>

```bash
uv run python movies.py semantic "a heist that goes wrong in a casino" -k 5 --filter '@vote_count:[1000 +inf]'
```

![What the program returns: With a filter: close in meaning and worth showing](/static/diagrams/lessons/03-valkey-search/semantic-search-with-ollama-commands/step-03.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
embedded the query with Ollama  108 ms
> FT.SEARCH idx:movies '@vote_count:[1000 +inf]=>[KNN 5 @embedding $vector AS distance]' PARAMS 2 vector <4096-byte FLOAT32 vector> RETURN 6 title release_year genres vote_average vote_count distance SORTBY distance ASC LIMIT 0 5 DIALECT 2  7.76 ms
Semantic search: a heist that goes wrong in a casino                                                                                                  
┏━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━┓
┃ tmdb_id ┃ title                               ┃ release_year ┃ genres                                 ┃ vote_average ┃ vote_count ┃ distance       ┃
┡━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━┩
│ 336004  │ Heist                               │ 2015         │ Action, Crime, Thriller, Drama, TV     │ 6.1          │ 1039       │ 0.357460647821 │
│         │                                     │              │ Movie                                  │              │            │                │
│ 59108   │ Tower Heist                         │ 2011         │ Action, Comedy                         │ 6.119        │ 3326       │ 0.414973109961 │
│ 430040  │ The Hurricane Heist                 │ 2018         │ Action, Adventure, Crime, Thriller     │ 5.67         │ 1109       │ 0.423647165298 │
│ 100     │ Lock, Stock and Two Smoking Barrels │ 1998         │ Comedy, Crime                          │ 8.093        │ 7551       │ 0.436050713062 │
│ 163     │ Ocean's Twelve                      │ 2004         │ Thriller, Crime                        │ 6.572        │ 8285       │ 0.464917272329 │
└─────────┴─────────────────────────────────────┴──────────────┴────────────────────────────────────────┴──────────────┴────────────┴────────────────┘
```

</details>

Most of the 250,000 movies are small productions with short overviews that can match a phrase closely. Similarity answers "what is closest in meaning"; a product also has to answer "what is worth showing".

## Check

A search of your own:

```bash
uv run python movies.py semantic "a robot who falls in love" -k 3 --filter '@vote_count:[1000 +inf]'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
embedded the query with Ollama  116 ms
> FT.SEARCH idx:movies '@vote_count:[1000 +inf]=>[KNN 3 @embedding $vector AS distance]' PARAMS 2 vector <4096-byte FLOAT32 vector> RETURN 6 title release_year genres vote_average vote_count distance SORTBY distance ASC LIMIT 0 3 DIALECT 2  7.76 ms
Semantic search: a robot who falls in love                                                                                              
┏━━━━━━━━━┳━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━┳━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━┓
┃ tmdb_id ┃ title          ┃ release_year ┃ genres                                        ┃ vote_average ┃ vote_count ┃ distance       ┃
┡━━━━━━━━━╇━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━╇━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━┩
│ 2048    │ I, Robot       │ 2004         │ Action, Science Fiction                       │ 6.976        │ 13212      │ 0.437569767237 │
│ 1184918 │ The Wild Robot │ 2024         │ Family, Animation, Science Fiction, Adventure │ 8.307        │ 6865       │ 0.442539960146 │
│ 84329   │ Robot & Frank  │ 2012         │ Science Fiction, Comedy, Crime                │ 6.9          │ 1212       │ 0.449359238148 │
└─────────┴────────────────┴──────────────┴───────────────────────────────────────────────┴──────────────┴────────────┴────────────────┘
```

</details>

## Why it works

The catalog and the query live in the same vector space only because the same model with the documented query instruction embedded both. Valkey stores and searches the vectors; the model runs outside it. In an application the embedding call is usually the slowest step, which is why the semantic caching module caches embeddings and answers.

## Next

[9. Watch history and single-slot indexes](../9-watch-history-and-single-slot-indexes/)
