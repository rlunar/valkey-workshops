---
title: 2. Build the semantic cache
sidebar:
  order: 1420
---

## Outcome

You can store a question's vector in a Valkey hash, find it again with an HNSW index for a reworded question, and promote the match to an exact pointer.

**Time:** 10 minutes

## Real-life use case

The assistant stores every answered question's vector beside the answer. When a new wording misses the exact cache, a vector search in Valkey finds the nearest stored questions in about a millisecond, without scanning them all.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/build-the-semantic-cache" title="The prompt hash holds the vector; an HNSW index over the hashes returns the nearest prompts, which are checked and promoted" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/build-the-semantic-cache">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    q(["Wording B<br/>exact miss"])
    idx[("HNSW index<br/>FLOAT32, DIM 384")]
    gate["Gate<br/>constraints, 0.90"]
    ptr[["prompt:<B><br/>link_exact"]]
    q -->|"KNN 25"| idx
    idx -->|"candidates"| gate
    gate -->|"promote"| ptr
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/build-the-semantic-cache-sequence" title="Wording A is stored; wording B finds it by vector and becomes an exact hit next time" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/build-the-semantic-cache-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant app as Weather service
    participant model as Embedding model
    participant valkey as Valkey Bundle
    Note over app,valkey: Store A
    app->>model: embed wording A
    model-->>app: 384 floats
    app->>valkey: MULTI, SET answer, SET prompt:A, HSET embedding:A …, EXPIRE, EXEC
    valkey-->>app: OK
    Note over app,valkey: Find A from B
    app->>valkey: GET prompt:B
    valkey-->>app: (nil)
    app->>model: embed wording B
    model-->>app: 384 floats
    app->>valkey: FT.SEARCH … KNN 25 @embedding $vector
    valkey-->>app: embedding:A
    app->>valkey: HGETALL embedding:A, GET answer
    valkey-->>app: fields, answer
    app->>valkey: SET prompt:B EX 900
    valkey-->>app: OK
```

</details>

## Do it

1. In the project folder with `GENAI_LAB` set, read the semantic half of the `cache.py` you wrote in module 12:

| Method | What it does |
| --- | --- |
| `_ensure_index()` | `FT.INFO`; if the index is missing, `FT.CREATE` over the `genai-weather:v3:embedding:` hashes |
| `find_semantic(normalized, intent)` | embeds the prompt, asks the index for the nearest prompts, keeps those that pass the gate |
| `_candidate_keys(embedding)` | the KNN query, through `search_document_keys`; a bounded `SCAN` if Search is unavailable |
| `_mmr_rerank(...)` | orders the passing candidates by relevance with a little diversity (MMR, λ 0.85) |
| `link_exact(normalized, answer)` | writes an exact pointer for the new wording |

The index (`FT.CREATE`, in [Valkey Search](../../03-valkey-search/), lesson 2):

```text
FT.CREATE genai_weather_interpreted_prompts_v3 ON HASH PREFIX 1 genai-weather:v3:embedding:
  SCHEMA location_id TAG start_at TAG end_at TAG granularity TAG units TAG
         normalized_prompt TEXT
         embedding VECTOR HNSW 6 TYPE FLOAT32 DIM 384 DISTANCE_METRIC COSINE
```

The gate, for each candidate the index returns:

```python
fields = self._decode_hash(self.client.hgetall(key))
if not fields or any(fields.get(name) != value for name, value in intent.constraints.items()):
    continue                                   # another city, window, granularity or unit system
stored_embedding = np.frombuffer(fields["embedding"], dtype=np.float32)
similarity = self._cosine_similarity(embedding, stored_embedding)
if similarity < self.similarity_threshold:     # 0.90 by default
    continue
```

<!-- source: workshops/genai-weather/valkey_client_manager.py functions: search_document_keys -->

<details class="vk-expand"><summary>Complete function: search_document_keys in valkey_client_manager.py</summary>

```python showLineNumbers
def search_document_keys(
    client: GlideClient, index: str, vector: bytes, candidates: int
) -> list[bytes]:
    """Issue binary FLOAT32 KNN parameters directly through GLIDE."""
    response = client.custom_command(
        [
            "FT.SEARCH",
            index,
            f"*=>[KNN {candidates} @embedding $vector AS vector_distance]",
            "NOCONTENT",
            "PARAMS",
            "2",
            "vector",
            vector,
            "LIMIT",
            "0",
            str(candidates),
            "DIALECT",
            "2",
        ]
    )
    return search_reply_keys(response)
```

</details>

Create a check that does what the service does on a miss for wording A (probe, then store with the probe's vector), then finds A from wording B and promotes B:

<details class="vk-expand"><summary>Create check_semantic_cache.py · copy all lines</summary>

```bash
cat > check_semantic_cache.py <<'PY'
from datetime import datetime, timezone

from rich.console import Console
from valkey_client_manager import ValkeyClientManager

from cache_me_if_you_can_genai_lab.cache import SemanticWeatherCache, SentenceTransformerEmbedder
from cache_me_if_you_can_genai_lab.normalizer import PromptNormalizer

console = Console()
normalizer = PromptNormalizer(clock=lambda: datetime(2026, 9, 22, 12, 0, tzinfo=timezone.utc))
first = normalizer.normalize("What is the weather today in Buenos Aires?")
second = normalizer.normalize("How is the weather in Buenos Aires today?")
answer = {"prose": "Workshop semantic-cache answer"}
with ValkeyClientManager(env_prefix="GENAI_WEATHER_CACHE", default_port=16379) as manager:
    cache = SemanticWeatherCache(manager.client, SentenceTransformerEmbedder(), ttl_seconds=900, similarity_threshold=0.90)
    # As the service does on a miss: probe first (this creates the index), then store with the probe's vector.
    seed = cache.find_semantic(first.normalized_prompt, first)
    console.print(f"semantic for A: {seed.lookup}")
    cache.store(first.normalized_prompt, first.original_prompt, first, answer, seed.embedding)
    console.print(f"exact for B: {cache.get_exact(second.normalized_prompt)}")
    probe = cache.find_semantic(second.normalized_prompt, second)
    console.print(f"semantic for B: {probe.lookup.cache_type}, similarity {probe.lookup.similarity:.4f}, matched '{probe.lookup.matched_prompt}'")
    cache.link_exact(second.normalized_prompt, probe.lookup.answer)
    console.print(f"exact for B after promotion: {cache.get_exact(second.normalized_prompt).cache_type}")
PY
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

</details>

2. Run it:

```bash
uv run python check_semantic_cache.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
semantic for A: None
exact for B: None
semantic for B: semantic, similarity 0.9404, matched 'What is the weather today in Buenos Aires?'
exact for B after promotion: exact

Error executing command: Index: with name 'genai_weather_interpreted_prompts_v3' not found in database 0
```

</details>

The probe for A found nothing and created the index; GLIDE logs the `FT.INFO` error it answers by creating it (`Error executing command: … not found`). Wording B missed the exact cache, found A's answer by vector, and now has its own pointer. The probe comes before the store on purpose: a hash written before `FT.CREATE` is indexed by a background scan, so a search right after creating the index may not see it yet.

3. Open a console on the Workshop connection and look at what the check stored.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/13-semantic-caching/build-the-semantic-cache.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/13-semantic-caching/build-the-semantic-cache.mp4). Recorded with rrweb on the workshop instance.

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
FT._LIST
```

![What FT._LIST does: The answer index exists, beside any other module's index](/static/diagrams/lessons/13-semantic-caching/build-the-semantic-cache-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) genai_weather_interpreted_prompts_v3
```

<video class="vk-video" src="/static/recordings/lessons/13-semantic-caching/build-the-semantic-cache/01.mp4" aria-label="Valkey Admin sending FT._LIST and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT._LIST in Valkey Admin as a video (MP4)](/static/recordings/lessons/13-semantic-caching/build-the-semantic-cache/01.mp4)

</details>

Other indexes from other modules (for example `movies`) may be listed too.

```bash
HMGET genai-weather:v3:embedding:bf947a10a49b0508daf6e8fb29a7663cb5d17e6f4387a7469d60b1cd7ebd23e6 original_prompt location_id start_at units
```

![What HMGET does: Wording A's hash: the prompt and its constraints](/static/diagrams/lessons/13-semantic-caching/build-the-semantic-cache-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "What is the weather today in Buenos Aires?"
2) "buenos-aires-ar"
3) "2026-09-22T00:00:00-03:00"
4) "metric"
```

<video class="vk-video" src="/static/recordings/lessons/13-semantic-caching/build-the-semantic-cache/02.mp4" aria-label="Valkey Admin sending HMGET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HMGET in Valkey Admin as a video (MP4)](/static/recordings/lessons/13-semantic-caching/build-the-semantic-cache/02.mp4)

</details>

```bash
HSTRLEN genai-weather:v3:embedding:bf947a10a49b0508daf6e8fb29a7663cb5d17e6f4387a7469d60b1cd7ebd23e6 embedding
```

![What HSTRLEN does: The vector: 384 FLOAT32 numbers, 4 bytes each](/static/diagrams/lessons/13-semantic-caching/build-the-semantic-cache-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1536
```

<video class="vk-video" src="/static/recordings/lessons/13-semantic-caching/build-the-semantic-cache/03.mp4" aria-label="Valkey Admin sending HSTRLEN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSTRLEN in Valkey Admin as a video (MP4)](/static/recordings/lessons/13-semantic-caching/build-the-semantic-cache/03.mp4)

</details>

```bash
SCAN 0 MATCH genai-weather:v3:prompt:* COUNT 10000
```

![What SCAN does: Two exact pointers: A from the store, B from the promotion](/static/diagrams/lessons/13-semantic-caching/build-the-semantic-cache-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "genai-weather:v3:prompt:bf947a10a49b0508daf6e8fb29a7663cb5d17e6f4387a7469d60b1cd7ebd23e6"
   2) "genai-weather:v3:prompt:137f06ba5341c464f05c6c52f1670fc1b1b2fd7f8c695f52e4e8a4f73ede0c9b"
```

<video class="vk-video" src="/static/recordings/lessons/13-semantic-caching/build-the-semantic-cache/04.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/13-semantic-caching/build-the-semantic-cache/04.mp4)

</details>

## Check

Wording B's pointer names the same answer as wording A's:

```bash
GET genai-weather:v3:prompt:137f06ba5341c464f05c6c52f1670fc1b1b2fd7f8c695f52e4e8a4f73ede0c9b
```

<details class="vk-expand"><summary>Expected response</summary>

```text
"genai-weather:v3:interpreted-answer:8e49ef1dd7a4de240d3a5741c3ef723f56f01e836c566bf0d757001ab9b90a36"
```

<video class="vk-video" src="/static/recordings/lessons/13-semantic-caching/build-the-semantic-cache/05.mp4" aria-label="Valkey Admin sending GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/13-semantic-caching/build-the-semantic-cache/05.mp4)

</details>

## Why it works

The vector lives in the same hash as the prompt and its constraints, so one `HGETALL` gives the gate everything it needs, and the index covers exactly the hashes under its prefix. HNSW finds approximate nearest neighbours without comparing against every stored prompt; the code then recomputes the exact cosine similarity, so the threshold means the same whether the candidate came from the index or from the fallback `SCAN`. Promotion is what makes the semantic cache cheap over time: a wording pays for the model once, then becomes an exact hit.

## Next

[3. Choose a threshold: false hits and misses](../3-choose-a-threshold/)
