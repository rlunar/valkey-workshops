---
title: 6. Measure the hit rate
sidebar:
  order: 1360
---

## Outcome

You can run the assistant with both caches, produce a miss and an exact hit, read the hit rate and the calls saved, and clean up.

**Time:** 9 minutes

## Real-life use case

Before rolling a cache out, a team wants numbers: how many questions it answers, how much faster, and which work it saves. The service counts every path, so a short replay of real questions shows the hit rate.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/measure-the-hit-rate" title="Three questions: a miss, an exact hit of the same question, and a miss for the same question in imperial units" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/measure-the-hit-rate">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    user(["Question<br/>POST /weather"])
    svc["Weather service<br/>metrics"]
    vk[("Valkey Bundle<br/>answers, forecasts")]
    meteo(["Open-Meteo<br/>on a miss"])
    user -->|"prompt"| svc
    svc -->|"exact?"| vk
    svc -->|"forecast"| meteo
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/measure-the-hit-rate-sequence" title="Same question twice, then in other units" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/measure-the-hit-rate-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant user as Client
    participant app as Weather service
    participant valkey as Valkey Bundle
    participant meteo as Open-Meteo
    Note over user,meteo: A miss
    user->>app: today in Buenos Aires, metric
    app->>valkey: GET prompt:<digest>
    valkey-->>app: (nil)
    app->>meteo: forecast
    meteo-->>app: JSON
    app->>valkey: MULTI … EXEC
    valkey-->>app: OK
    Note over user,meteo: An exact hit
    user->>app: the same question
    app->>valkey: GET prompt, GET answer
    valkey-->>app: answer
    Note over user,meteo: A miss
    user->>app: same question, imperial
```

</details>

## Do it

1. In terminal 1, start the reference service with both caches on. `GENAI_WEATHER_CACHE_ALLOW_CLEAR=true` lets you clear the answer cache over HTTP, which is off by default:

```bash
cd ~/workshop/workshops/genai-weather
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

```bash
env GENAI_WEATHER_CACHE_ALLOW_CLEAR=true uv run python -m cache_me_if_you_can_genai
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Valkey GLIDE weather workshop
 * Serving Flask app 'cache_me_if_you_can_genai.app'
 * Debug mode: off
[11/30/26 01:41:56] INFO     INFO:werkzeug:WARNING: This is a development server. Do not use it in a   _internal.py:97
                             production deployment. Use a production WSGI server instead.
                              * Running on http://127.0.0.1:5001
                    INFO     INFO:werkzeug:Press CTRL+C to quit                                       _internal.py:97
```

</details>

Leave it running.

2. In terminal 2, start from an empty answer cache (it removes the keys of lesson 5):

```bash
http --pretty=format --print=b DELETE http://127.0.0.1:5001/cache
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
    "cleared_interpreted_items": 3,
    "status": "ok"
}
```

</details>

3. Ask the question of lesson 1:

```bash
http --ignore-stdin --pretty=format --print=b POST http://127.0.0.1:5001/weather prompt='What is the weather today in Buenos Aires?' units=metric
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
    "bot-reply": "The weather in Buenos Aires, Argentina 🇦🇷 today, Sunday November 29th, 2026, is cloudy ⛅ at 32.5 degrees Celsius. Average humidity is 45 percent. The highest chance of precipitation is 0 percent.",
    "cache": {
        "hit": false,
        "matched_prompt": null,
        "similarity": null,
        "type": "miss"
    },
    "latency_ms": 3191.493,
    "metrics": {
        "avoided_embedding_calls": 0,
        "avoided_interpretation_calls": 0,
        "avoided_model_calls": 0,
        "avoided_weather_api_calls": 0,
        "cache_errors": 0,
        "cache_hits": 0,
        "embedding_calls": 1,
        "exact_hits": 0,
        "hit_rate": 0.0,
        "interpretation_calls": 1,
        "interpreted_cache_items": {
            "answers": 1,
            "embeddings": 1,
            "exact_prompts": 1
        },
        "misses": 1,
        "model_calls": 1,
        "requests": 1,
        "semantic_hits": 0,
        "weather_api_calls": 1
    }
}
```

</details>

A miss. The first miss also loads the embedding model, which takes several seconds; the service stores a vector for each new question, for module 13.

4. Ask it again, word for word:

```bash
http --ignore-stdin --pretty=format --print=b POST http://127.0.0.1:5001/weather prompt='What is the weather today in Buenos Aires?' units=metric
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
    "bot-reply": "The weather in Buenos Aires, Argentina 🇦🇷 today, Sunday November 29th, 2026, is cloudy ⛅ at 32.5 degrees Celsius. Average humidity is 45 percent. The highest chance of precipitation is 0 percent.",
    "cache": {
        "hit": true,
        "matched_prompt": null,
        "similarity": null,
        "type": "exact"
    },
    "latency_ms": 1.282,
    "metrics": {
        "avoided_embedding_calls": 1,
        "avoided_interpretation_calls": 1,
        "avoided_model_calls": 1,
        "avoided_weather_api_calls": 1,
        "cache_errors": 0,
        "cache_hits": 1,
        "embedding_calls": 1,
        "exact_hits": 1,
        "hit_rate": 0.5,
        "interpretation_calls": 1,
        "interpreted_cache_items": {
            "answers": 1,
            "embeddings": 1,
            "exact_prompts": 1
        },
        "misses": 1,
        "model_calls": 1,
        "requests": 2,
        "semantic_hits": 0,
        "weather_api_calls": 1
    }
}
```

</details>

An exact hit, in about a millisecond: no forecast, no interpretation, no embedding.

5. Ask it in imperial units:

```bash
http --ignore-stdin --pretty=format --print=b POST http://127.0.0.1:5001/weather prompt='What is the weather today in Buenos Aires?' units=imperial
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
    "bot-reply": "The weather in Buenos Aires, Argentina 🇦🇷 today, Sunday November 29th, 2026, is cloudy ⛅ at 90.5 degrees Fahrenheit. Average humidity is 45 percent. The highest chance of precipitation is 0 percent.",
    "cache": {
        "hit": false,
        "matched_prompt": null,
        "similarity": null,
        "type": "miss"
    },
    "latency_ms": 66.271,
    "metrics": {
        "avoided_embedding_calls": 1,
        "avoided_interpretation_calls": 1,
        "avoided_model_calls": 1,
        "avoided_weather_api_calls": 1,
        "cache_errors": 0,
        "cache_hits": 1,
        "embedding_calls": 2,
        "exact_hits": 1,
        "hit_rate": 0.3333,
        "interpretation_calls": 2,
        "interpreted_cache_items": {
            "answers": 2,
            "embeddings": 2,
            "exact_prompts": 2
        },
        "misses": 2,
        "model_calls": 2,
        "requests": 3,
        "semantic_hits": 0,
        "weather_api_calls": 2
    }
}
```

</details>

A miss: the normalized prompt ends in `units:imperial`, another key. The forecast is fetched again too, because Fahrenheit is another request to Open-Meteo.

6. Open a console on the Workshop connection and count the pointers.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/12-prompt-caching/measure-the-hit-rate.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/12-prompt-caching/measure-the-hit-rate.mp4). Recorded with rrweb on the workshop instance.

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
SCAN 0 MATCH genai-weather:v3:prompt:* COUNT 10000
```

![What SCAN does: Two pointers: one per normalized prompt](/static/diagrams/lessons/12-prompt-caching/measure-the-hit-rate-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "genai-weather:v3:prompt:c4c0668e3f30694d5f1ccc319dcb57a4cf975409bc39ffc2f0ccdac599a6aa48"
   2) "genai-weather:v3:prompt:7467ed39966c1df96f05201b75b9eddeb8b0908ce584b7811381b98922e24cff"
```

<video class="vk-video" src="/static/recordings/lessons/12-prompt-caching/measure-the-hit-rate/01.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/12-prompt-caching/measure-the-hit-rate/01.mp4)

</details>

The digests include today's date, so yours differ.

7. Clean up. In terminal 2, clear the answer cache:

```bash
http --pretty=format --print=b DELETE http://127.0.0.1:5001/cache
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
    "cleared_interpreted_items": 6,
    "status": "ok"
}
```

</details>

8. In the console, delete the forecast and geocoding documents, and the vector index the service created:

```bash
EVAL "local n, c = 0, '0' repeat local r = server.call('SCAN', c, 'MATCH', ARGV[1], 'COUNT', 1000) c = r[1] for _, k in ipairs(r[2]) do server.call('UNLINK', k) n = n + 1 end until c == '0' return n" 0 openmeteo:*
```

![What EVAL does: The forecast documents are deleted](/static/diagrams/lessons/12-prompt-caching/measure-the-hit-rate-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/12-prompt-caching/measure-the-hit-rate/02.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/12-prompt-caching/measure-the-hit-rate/02.mp4)

</details>

Valkey Admin asks you to confirm `EVAL`; type the first two words to run it.

```bash
FT.DROPINDEX genai_weather_interpreted_prompts_v3
```

![What FT.DROPINDEX does: The index of the answer vectors is dropped](/static/diagrams/lessons/12-prompt-caching/measure-the-hit-rate-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/12-prompt-caching/measure-the-hit-rate/03.mp4" aria-label="Valkey Admin sending FT.DROPINDEX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.DROPINDEX in Valkey Admin as a video (MP4)](/static/recordings/lessons/12-prompt-caching/measure-the-hit-rate/03.mp4)

</details>

## Check

The counters cover the three questions: one exact hit, two misses, a hit rate of one in three, and one weather call, one interpretation and one embedding saved:

```bash
http --pretty=format --print=b GET http://127.0.0.1:5001/metrics
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
    "avoided_embedding_calls": 1,
    "avoided_interpretation_calls": 1,
    "avoided_model_calls": 1,
    "avoided_weather_api_calls": 1,
    "cache_errors": 0,
    "cache_hits": 1,
    "embedding_calls": 2,
    "exact_hits": 1,
    "hit_rate": 0.3333,
    "interpretation_calls": 2,
    "interpreted_cache_items": {
        "answers": 0,
        "embeddings": 0,
        "exact_prompts": 0
    },
    "misses": 2,
    "model_calls": 2,
    "requests": 3,
    "semantic_hits": 0,
    "weather_api_calls": 2
}
```

</details>

## Why it works

The exact cache is checked before anything else, so a hit costs two `GET`s and nothing more: on a large language model assistant, that is a model call saved for every repeated question. Its limit shows in question 3, and in any rewording ("How is the weather in Buenos Aires today?"): a different normalized prompt is a different key. [Semantic caching](../../13-semantic-caching/) uses the vectors stored on every miss to reuse answers across wordings, with the constraints of lesson 2 as a guard. Stop the service with **Ctrl+C** in terminal 1.

## Next

[Semantic caching](../../13-semantic-caching/) reuses answers across different wordings of a question, with the vectors this module stores. Or pick another module from the workshop home page.
