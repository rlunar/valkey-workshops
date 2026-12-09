---
title: Valkey Search
sidebar:
  order: 1250
---

![Module 03: Valkey Search. Full-text, filters and vector search on 250,000 movies](/static/img/heroes/03-valkey-search.svg)

A streaming service needs four things from its catalog at once: a search box that answers while the user types, filters such as "Korean thrillers with 1,000 votes", "more like this" suggestions that understand what a movie is about, and a personal row that says "Because you watched …". Teams often build these on separate systems: a search engine, a vector database, an analytics store, and a cache in front of them. [Valkey Search](https://valkey.io/topics/search/) indexes the hashes you already keep in Valkey: one index answers full-text, tag, numeric and vector queries, and a write is searchable as soon as the command returns. In 12 short lessons (about 1.5 hours) you load 250,000 real movies and 4.48 million watches and build each feature on two indexes.

**Level:** 300 · **Before you start:** [Getting started](../00-getting-started/), lesson 4 (the **Workshop** connection) · **Server:** Valkey 9.2 (Valkey Bundle with Valkey Search, `127.0.0.1:16379`), Ollama with `qwen3-embedding:0.6b` · **Memory:** about 7.4 GB while the module's data is loaded

## Architecture

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/architecture" title="Search box, filter panel and home page query idx:movies and idx:watch in Valkey Bundle; phrases are embedded by Ollama first" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/architecture">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
@@MERMAID:architecture@@
```

</details>

## Lessons

| Lesson | You can | Time |
| --- | --- | --- |
| [1. Load the catalog](1-load-the-catalog/) | Load 250,000 movies and 4.48 million watches into Valkey and read any movie or watch by its key | 8 min |
| [2. Indexes and field types](2-indexes-and-field-types/) | Create a Valkey Search index over existing hashes, choose a field type for each field, and tell when the index is ready | 8 min |
| [3. Full-text search and BM25](3-full-text-and-bm25/) | Search the catalog by words and phrases, combine words with AND, OR and NOT, and choose between relevance and popularity order | 7 min |
| [4. Type-ahead and term expansions](4-type-ahead-and-term-expansions/) | Answer a search box keystroke by keystroke with prefix and fuzzy queries, and you know why a short prefix can miss the best match | 6 min |
| [5. Tag and numeric filters](5-tag-and-numeric-filters/) | Filter the catalog by exact values and ranges, combine filters with AND, OR and NOT, and page through the results | 8 min |
| [6. Vectors and KNN](6-vectors-and-knn/) | Find the movies whose embeddings are nearest to a movie's own embedding with a KNN query | 6 min |
| [7. Hybrid search and EF_RUNTIME](7-hybrid-search-and-ef-runtime/) | Restrict a vector search to movies that match a filter, and raise EF_RUNTIME when a filter costs recall | 7 min |
| [8. Semantic search with Ollama](8-semantic-search-with-ollama/) | Search the catalog by meaning from a phrase a user types, by embedding it with the same model as the catalog | 8 min |
| [9. Watch history and single-slot indexes](9-watch-history-and-single-slot-indexes/) | Read one user's history from a global index, explain what a per-user index costs, and see a new watch become searchable at once | 9 min |
| [10. Aggregations and the result cap](10-aggregations-and-the-result-cap/) | Group and count documents with FT.AGGREGATE, recognize when the 100,000-document cap cut the answer, and choose a counter instead | 9 min |
| [11. Because you watched](11-because-you-watched/) | Build a "Because you watched X" row from a user's history, the seeds' vectors and hybrid KNN queries | 8 min |
| [12. Exercises and clean up](12-exercises-and-clean-up/) | Write catalog queries of your own, and you remove the module's indexes and keys | 10 min |

The commands go to Valkey from Valkey Admin's **Send Command** page or from `valkey-cli`. A vector query needs its vector as raw bytes, so those steps run a short Python program, `movies.py`, that prints every command it sends and how long the reply took.

## The data set

The movies come from "The Ultimate 1Million Movies Dataset (TMDB + IMDb)" by alanvourch on [Kaggle](https://www.kaggle.com/datasets/alanvourch/tmdb-movies-daily-updates), version 1074, published under the Apache License 2.0. Its data comes from [TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is not endorsed or certified by TMDB. The IMDb ids and ratings in the data set come from IMDb's [non-commercial datasets](https://developer.imdb.com/non-commercial-datasets/).

The workshop adds two things to that catalog:

- **A 1024-dimension embedding per movie**, computed from `"<title>. <tagline>. <overview>"` with [Qwen3-Embedding-0.6B](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B) (Apache License 2.0). Similar stories have vectors that point in similar directions.
- **A synthetic watch history**: 100,000 users and 4.48 million watches with ratings. No real user data is involved.

The catalog has 1,279,278 movies. The module loads the 250,000 most-voted ones, and ships embeddings only for those.
