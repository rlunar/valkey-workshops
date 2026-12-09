---
title: "Prompt caching: the weather assistant"
sidebar:
  order: 1300
---

![Module 12: Prompt caching. Cache answers to repeated weather questions](/static/img/heroes/12-prompt-caching.svg)

A weather assistant answers the same questions all day. In 6 short lessons (about 1 hour) you measure what each answer costs, build the part that decides when two questions are the same (the city, a dated window in the city's time zone, the units), cache the raw forecast as Valkey JSON, and add an exact-match prompt cache in front of everything. You build the code yourself, file by file, in a package called `cache_me_if_you_can_genai_lab`; the finished `cache_me_if_you_can_genai` package beside it is the reference.

In this module, **prompt caching** means an application cache keyed by a normalized question. It is not a model provider's prompt-prefix caching. The assistant writes its answers from the forecast without a large language model, so you can see every step; with a model, each cache hit saves a model call.

**Level:** 300 · **Before you start:** [Getting started](../00-getting-started/), lessons 4 to 6 (the Valkey Bundle and the Workshop connection in Valkey Admin) · **Servers:** Valkey Bundle (`127.0.0.1:16379`, with JSON and Search) · **Python:** 3.13 with uv · **Weather data:** [Open-Meteo](https://open-meteo.com), no API key

## Architecture

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/architecture" title="A question goes to the weather service, which answers from the exact cache in the Valkey Bundle on a hit, and from Open-Meteo through a forecast cache on a miss" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/architecture">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
@@MERMAID:architecture@@
```

</details>

## Lessons

| Lesson | You can | Time |
| --- | --- | --- |
| [1. The assistant and what each answer costs](1-the-assistant-and-its-cost/) | Run the weather assistant with no cache, ask it the same question twice, and read what each answer cost | 8 min |
| [2. Model a weather question](2-model-the-question/) | Create your own lab package and resolve the city in a question to a location with coordinates and a time zone | 9 min |
| [3. Normalize the time window](3-normalize-the-time-window/) | Turn "today", "tomorrow" or "now" into an explicit window in the city's time zone, and see the normalized prompt that becomes the cache key | 9 min |
| [4. Fetch the forecast and write the answer](4-fetch-and-interpret/) | Fetch the forecast for a question from Open-Meteo through a Valkey JSON cache, and turn its records into the assistant's sentence | 10 min |
| [5. The exact-match prompt cache](5-exact-match-prompt-cache/) | Store an answer under the digest of its normalized prompt and read it back with two GETs, without calling the weather service | 10 min |
| [6. Measure the hit rate](6-measure-the-hit-rate/) | Run the assistant with both caches, produce a miss and an exact hit, read the hit rate and the calls saved, and clean up | 9 min |

The project is `~/workshop/workshops/genai-weather`. The module's keys start with `genai-weather:v3:` (answers) and `openmeteo:` (forecasts); lesson 6 deletes them.

Weather data by [Open-Meteo.com](https://open-meteo.com), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The free Open-Meteo API is for non-commercial use, such as this workshop; see its [terms](https://open-meteo.com/en/terms).
