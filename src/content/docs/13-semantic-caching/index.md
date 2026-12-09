---
title: "Semantic caching: reuse answers to questions that mean the same"
sidebar:
  order: 1400
---

![Module 13: Semantic caching. Reuse answers to questions that mean the same](/static/img/heroes/13-semantic-caching.svg)

The exact cache of [Prompt caching](../12-prompt-caching/) misses every rewording. In 7 short lessons (about 1 hour) you add the other half: an embedding for each question, an HNSW index in Valkey Search to find the nearest stored questions, a threshold and structured constraints that decide when an answer may be reused, and the service and API around it. You finish the weather lab of module 12, run the experiment, and then run the same design in front of an FAQ.

**Level:** 300 · **Before you start:** [Prompt caching](../12-prompt-caching/), lessons 2 to 5 (the lab package; lesson 1 here can copy it instead) and [Valkey Search](../03-valkey-search/), lessons 2 and 6 (indexes and vectors) · **Servers:** Valkey Bundle (`127.0.0.1:16379`, with JSON and Search) · **Python:** 3.13 with uv · **Model:** `all-MiniLM-L6-v2` (384 dimensions), run locally; no LLM and no API key

## Architecture

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/architecture" title="A question goes to the weather service, which answers from an exact pointer, from the nearest stored question found by vector, or from Open-Meteo" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/architecture">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
@@MERMAID:architecture@@
```

</details>

## Lessons

| Lesson | You can | Time |
| --- | --- | --- |
| [1. Why exact matches miss](1-why-exact-matches-miss/) | Show that two wordings of one question get two different exact-cache keys, and that their embeddings are almost the same | 8 min |
| [2. Build the semantic cache](2-build-the-semantic-cache/) | Store a question's vector in a Valkey hash, find it again with an HNSW index for a reworded question, and promote the match to an exact pointer | 10 min |
| [3. Choose a threshold: false hits and misses](3-choose-a-threshold/) | Measure how similar real rewordings are, see which ones a threshold accepts, and explain why the constraints must still decide | 9 min |
| [4. Orchestrate the service](4-orchestrate-the-service/) | Add the service that tries the exact cache, then the semantic cache, then the weather, and prove all three paths without the network | 10 min |
| [5. Expose the API](5-expose-the-api/) | Add the Flask API and the entry point to your lab, start your own service, and check its health | 8 min |
| [6. Run the experiment](6-run-the-experiment/) | Produce a miss, a semantic hit and an exact hit on your own service, read them in the metrics and in Valkey, and clean up | 10 min |
| [7. The FAQ variant](7-faq-variant/) | Run a semantic cache in front of an FAQ, see a reworded question reuse an answer, and see the provider scope stop a false hit | 10 min |

The projects are `~/workshop/workshops/genai-weather` and `~/workshop/workshops/semantic-faq`. The keys start with `genai-weather:v3:`, `openmeteo:` and `semantic-faq-cache:v1:`; lessons 6 and 7 delete them and drop the two indexes.

Weather data by [Open-Meteo.com](https://open-meteo.com), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); the free API is for non-commercial use. The FAQ corpus quotes the providers' public FAQ pages; each file names its source.
