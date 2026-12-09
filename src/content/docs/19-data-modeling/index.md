---
title: "Data modeling: Valkey Search or plain data structures?"
sidebar:
  order: 2000
---

![Module 19: Data modeling. Valkey Search or plain data structures?](/static/img/heroes/19-data-modeling.svg)

Valkey answers a question with a key, a set, a sorted set, or a query over an index, and the choice decides the speed, the memory and the code you maintain. In 7 lessons (about 1 hours) you load one streaming service (10,000 movies and 344,162 watches) and answer the same questions both ways: lookup by id, membership, tags, a live ranking, filters on several fields, and "movies like this one". For each you run the plain structure and the Search query, compare the answers and the latency, add up the memory and the cost of writes, and end with a decision guide.

**Level:** 300 · **Before you start:** [Getting started](../00-getting-started/), lessons 4 to 6 (the Valkey Bundle and the Workshop connection); the data comes from the movie dataset of [Valkey Search](../03-valkey-search/), already on the instance, and the module loads its own copy under `dm:` · **Server:** Valkey Bundle (`127.0.0.1:16379`) · **Project:** `~/workshop/workshops/data-modeling`, Python 3.13 with Valkey GLIDE

## Architecture

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/19-data-modeling/architecture" title="The service writes hashes, answers fixed questions from sets and sorted sets, and open questions from Search indexes over the same hashes" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/19-data-modeling/architecture">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    app["The service<br/>six questions"]
    hash[("Hashes<br/>dm:movie, dm:watch")]
    plain[("Sets, sorted sets<br/>dm:seen, dm:views")]
    idx[("Search indexes<br/>tags, text, vectors")]
    app -->|"writes"| hash
    app -->|"keys"| plain
    app -->|"queries"| idx
    hash -->|"indexed"| idx
```

</details>

## Lessons

| Lesson | You can | Time |
| --- | --- | --- |
| [1. Start from the questions, not the data](1-start-from-the-questions/) | List the questions an application asks, say what each one needs (a result, a rate, a freshness), and load the streaming service this module answers them on | 10 min |
| [2. Lookup by id: a hash](2-lookup-by-id/) | Fetch the fields of one record by its key, ask for only the fields a page needs, and say why a Search query is the wrong tool for this question | 8 min |
| [3. Membership and tags: sets or TAG fields](3-membership-and-tags/) | Answer "is it in" and "how many are in both" with sets, answer them with TAG and NUMERIC fields, and say what each costs | 10 min |
| [4. Ranking and counters: sorted sets or FT.AGGREGATE](4-ranking-and-counters/) | Keep a live ranking in a sorted set, build the same ranking with FT.AGGREGATE, and see why the second is slower, and wrong until you raise a limit | 10 min |
| [5. When you need Search: filters, text and vectors](5-filters-text-and-vectors/) | See what a plain-structures answer to a new filter costs, and recognise the questions that only a query language answers: ranges on several fields, words in a text, nearest by meaning | 10 min |
| [6. The price of each way: memory and writes](6-the-price-of-each-way/) | Measure the memory each way holds and the cost of a write, and weigh them against the speed you measured | 9 min |
| [7. Decide, then clean up](7-decide-and-clean-up/) | Choose between a plain structure and Valkey Search for a question, from its shape, its rate and its freshness, and remove everything the module created | 8 min |

Every key of the module starts with `dm:`, and its indexes are `idx:dm:movies` and `idx:dm:watch`. Lesson 4 raises one Search setting for a while (`search.max-nonvector-search-results-fetched`) and puts it back; lesson 7 deletes the keys and indexes. The numbers in the expected outputs were measured on the workshop instance (8 vCPUs); yours differ.
