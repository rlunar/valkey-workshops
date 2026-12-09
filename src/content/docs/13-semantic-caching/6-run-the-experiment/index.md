---
title: 6. Run the experiment
sidebar:
  order: 1460
---

## Outcome

You can produce a miss, a semantic hit and an exact hit on your own service, read them in the metrics and in Valkey, and clean up.

**Time:** 10 minutes

## Real-life use case

Before a launch, the team replays a few real questions and their rewordings against the service and checks three things: rewordings are reused, repeats are exact hits, and the counters add up.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/run-the-experiment" title="Wording A misses; wording B is a semantic hit and is promoted; wording B again is an exact hit" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/run-the-experiment">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    a(["Wording A<br/>miss"])
    b(["Wording B<br/>semantic, then exact"])
    svc["Your service<br/>port 5001"]
    vk[("Valkey Bundle<br/>1 answer, 2 pointers")]
    a -->|"POST"| svc
    b -->|"POST ×2"| svc
    svc -->|"store, find"| vk
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/run-the-experiment-sequence" title="One miss seeds the cache; a reworded question hits it by meaning, then by exact key" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/run-the-experiment-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant user as Client
    participant app as Weather service
    participant model as Embedding model
    participant valkey as Valkey Bundle
    Note over user,valkey: A miss
    user->>app: wording A
    app->>model: embed A
    model-->>app: vector
    app->>valkey: KNN, then store answer + pointer + vector
    valkey-->>app: OK
    Note over user,valkey: A semantic hit
    user->>app: wording B
    app->>model: embed B
    model-->>app: vector
    app->>valkey: KNN → A, gate, SET prompt:B
    valkey-->>app: answer
    Note over user,valkey: An exact hit
    user->>app: wording B again
    app->>valkey: GET prompt:B, GET answer
    valkey-->>app: answer
```

</details>

## Do it

1. Keep your service from lesson 5 running in terminal 1. In terminal 2, start from an empty answer cache:

```bash
http --pretty=format --print=b DELETE http://127.0.0.1:5001/cache
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
    "cleared_interpreted_items": 4,
    "status": "ok"
}
```

</details>

2. Ask wording A:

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
    "latency_ms": 3274.257,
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

A miss. The first miss of a fresh process also loads the model, so it takes a few seconds.

3. Ask wording B:

```bash
http --ignore-stdin --pretty=format --print=b POST http://127.0.0.1:5001/weather prompt='How is the weather in Buenos Aires today?' units=metric
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
    "bot-reply": "The weather in Buenos Aires, Argentina 🇦🇷 today, Sunday November 29th, 2026, is cloudy ⛅ at 32.5 degrees Celsius. Average humidity is 45 percent. The highest chance of precipitation is 0 percent.",
    "cache": {
        "hit": true,
        "matched_prompt": "What is the weather today in Buenos Aires?",
        "similarity": 0.939,
        "type": "semantic"
    },
    "latency_ms": 10.886,
    "metrics": {
        "avoided_embedding_calls": 0,
        "avoided_interpretation_calls": 1,
        "avoided_model_calls": 0,
        "avoided_weather_api_calls": 1,
        "cache_errors": 0,
        "cache_hits": 1,
        "embedding_calls": 2,
        "exact_hits": 0,
        "hit_rate": 0.5,
        "interpretation_calls": 1,
        "interpreted_cache_items": {
            "answers": 1,
            "embeddings": 1,
            "exact_prompts": 2
        },
        "misses": 1,
        "model_calls": 2,
        "requests": 2,
        "semantic_hits": 1,
        "weather_api_calls": 1
    }
}
```

</details>

A semantic hit with a similarity of about 0.94: `matched_prompt` is wording A, and no forecast was fetched. The weather in the answer is today's, so yours differs.

4. Ask wording B again:

```bash
http --ignore-stdin --pretty=format --print=b POST http://127.0.0.1:5001/weather prompt='How is the weather in Buenos Aires today?' units=metric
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
    "latency_ms": 0.639,
    "metrics": {
        "avoided_embedding_calls": 1,
        "avoided_interpretation_calls": 2,
        "avoided_model_calls": 1,
        "avoided_weather_api_calls": 2,
        "cache_errors": 0,
        "cache_hits": 2,
        "embedding_calls": 2,
        "exact_hits": 1,
        "hit_rate": 0.6667,
        "interpretation_calls": 1,
        "interpreted_cache_items": {
            "answers": 1,
            "embeddings": 1,
            "exact_prompts": 2
        },
        "misses": 1,
        "model_calls": 2,
        "requests": 3,
        "semantic_hits": 1,
        "weather_api_calls": 1
    }
}
```

</details>

An exact hit: the semantic hit added a pointer for wording B.

5. Open a console on the Workshop connection and count the keys.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/13-semantic-caching/run-the-experiment.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/13-semantic-caching/run-the-experiment.mp4). Recorded with rrweb on the workshop instance.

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

![What SCAN does: Two exact pointers, one per wording](/static/diagrams/lessons/13-semantic-caching/run-the-experiment-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "genai-weather:v3:prompt:c4c0668e3f30694d5f1ccc319dcb57a4cf975409bc39ffc2f0ccdac599a6aa48"
   2) "genai-weather:v3:prompt:4d9e29ff1569a9387524de65dee31e34f673ad4cfb9e3938375e7302db09e8ef"
```

<video class="vk-video" src="/static/recordings/lessons/13-semantic-caching/run-the-experiment/01.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/13-semantic-caching/run-the-experiment/01.mp4)

</details>

The digests include today's date, so yours differ.

```bash
SCAN 0 MATCH genai-weather:v3:embedding:* COUNT 10000
```

![What SCAN does: One vector: only the miss stored one](/static/diagrams/lessons/13-semantic-caching/run-the-experiment-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "genai-weather:v3:embedding:c4c0668e3f30694d5f1ccc319dcb57a4cf975409bc39ffc2f0ccdac599a6aa48"
```

<video class="vk-video" src="/static/recordings/lessons/13-semantic-caching/run-the-experiment/02.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/13-semantic-caching/run-the-experiment/02.mp4)

</details>

6. Read the counters in terminal 2:

```bash
http --pretty=format --print=b GET http://127.0.0.1:5001/metrics
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
    "avoided_embedding_calls": 1,
    "avoided_interpretation_calls": 2,
    "avoided_model_calls": 1,
    "avoided_weather_api_calls": 2,
    "cache_errors": 0,
    "cache_hits": 2,
    "embedding_calls": 2,
    "exact_hits": 1,
    "hit_rate": 0.6667,
    "interpretation_calls": 1,
    "interpreted_cache_items": {
        "answers": 1,
        "embeddings": 1,
        "exact_prompts": 2
    },
    "misses": 1,
    "model_calls": 2,
    "requests": 3,
    "semantic_hits": 1,
    "weather_api_calls": 1
}
```

</details>

Three requests: one miss, one semantic hit, one exact hit, a hit rate of 0.6667; one weather call, two embeddings, one embedding avoided.

7. Clean up. Clear the answer cache:

```bash
http --pretty=format --print=b DELETE http://127.0.0.1:5001/cache
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
    "cleared_interpreted_items": 4,
    "status": "ok"
}
```

</details>

8. In the console, delete the forecasts and drop the index:

```bash
EVAL "local n, c = 0, '0' repeat local r = server.call('SCAN', c, 'MATCH', ARGV[1], 'COUNT', 1000) c = r[1] for _, k in ipairs(r[2]) do server.call('UNLINK', k) n = n + 1 end until c == '0' return n" 0 openmeteo:*
```

![What EVAL does: The forecast documents are deleted](/static/diagrams/lessons/13-semantic-caching/run-the-experiment-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/13-semantic-caching/run-the-experiment/03.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/13-semantic-caching/run-the-experiment/03.mp4)

</details>

Valkey Admin asks you to confirm `EVAL`; type the first two words to run it.

```bash
FT.DROPINDEX genai_weather_interpreted_prompts_v3
```

![What FT.DROPINDEX does: The index of the answer vectors is dropped](/static/diagrams/lessons/13-semantic-caching/run-the-experiment-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/13-semantic-caching/run-the-experiment/04.mp4" aria-label="Valkey Admin sending FT.DROPINDEX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.DROPINDEX in Valkey Admin as a video (MP4)](/static/recordings/lessons/13-semantic-caching/run-the-experiment/04.mp4)

</details>

## Check

Nothing of the weather assistant is left. Stop your service with **Ctrl+C** in terminal 1:

```bash
SCAN 0 MATCH genai-weather:v3:* COUNT 10000
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) (empty array)
```

<video class="vk-video" src="/static/recordings/lessons/13-semantic-caching/run-the-experiment/05.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/13-semantic-caching/run-the-experiment/05.mp4)

</details>

## Why it works

The semantic hit is the one the exact cache of module 12 could not make: same city, same day, same units, different words. It cost one embedding and a vector search instead of a forecast and an interpretation, and it left a pointer behind, so the next identical wording costs two `GET`s. Over a day of traffic, the hit rate grows with the repetition in the questions, and the counters tell you which path paid for each answer.

## Next

[7. The FAQ variant](../7-faq-variant/)
