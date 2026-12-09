---
title: 5. The exact-match prompt cache
sidebar:
  order: 1350
---

## Outcome

You can store an answer under the digest of its normalized prompt and read it back with two GETs, without calling the weather service.

**Time:** 10 minutes

## Real-life use case

Most repeated questions are repeated word for word: the app's suggested questions, a refresh, a retry. An exact cache answers those with two reads from Valkey, so the forecast, the interpretation and, in module 13, the embedding model are skipped.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/exact-match-prompt-cache" title="A prompt pointer keyed by the digest of the normalized prompt points to a content-addressed answer; both expire" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/exact-match-prompt-cache">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    norm(["Normalized prompt<br/>lesson 3"])
    ptr[["prompt:<digest><br/>string, TTL 900 s"]]
    ans[["answer:<digest><br/>JSON string"]]
    emb[["embedding:<digest><br/>hash, module 13"]]
    norm -->|"GET"| ptr
    ptr -->|"GET"| ans
    norm -->|"HSET"| emb
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/exact-match-prompt-cache-sequence" title="A miss writes three keys in one transaction; a repeat reads two of them" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/exact-match-prompt-cache-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant app as Weather service
    participant valkey as Valkey Bundle
    Note over app,valkey: A miss
    app->>valkey: GET genai-weather:v3:prompt:bf947a10…
    valkey-->>app: (nil)
    app->>valkey: MULTI, 2 × SET … EX 900, HSET, EXPIRE, EXEC
    valkey-->>app: OK
    Note over app,valkey: An exact hit
    Note left of app: within 15 min
    app->>valkey: GET genai-weather:v3:prompt:bf947a10…
    valkey-->>app: answer key
    app->>valkey: GET genai-weather:v3:interpreted-answer:ec8de5e8…
    valkey-->>app: JSON answer
```

</details>

## Do it

1. In terminal 2, from the project folder with `GENAI_LAB` set, add the cache module. `cache.py` holds both halves of the answer cache in one class, `SemanticWeatherCache`; this lesson uses the exact half, and [Semantic caching](../../13-semantic-caching/) the other:

| Method | What it does |
| --- | --- |
| `get_exact(normalized_prompt)` | `GET` the pointer, then `GET` the answer it names; `None` if either is gone |
| `store(normalized, original, intent, answer, embedding)` | writes the answer, the pointer and the prompt's hash in one transaction |
| `link_exact(normalized, answer)` | adds a pointer for another wording of a cached answer (module 13) |
| `clear()` | `SCAN` and `UNLINK` of `genai-weather:v3:*` only |
| `find_semantic(...)` | the vector search (module 13) |

The keys:

| Key | Type | Holds |
| --- | --- | --- |
| `genai-weather:v3:prompt:<sha256 of the normalized prompt>` | string | the answer's key |
| `genai-weather:v3:interpreted-answer:<sha256 of the answer>` | string | the answer as JSON |
| `genai-weather:v3:embedding:<sha256 of the normalized prompt>` | hash | the prompts, the constraints and the vector |

The exact lookup:

```python
def get_exact(self, normalized_prompt: str) -> CacheLookup | None:
    pointer = self.client.get(self._prompt_key(normalized_prompt))   # GET genai-weather:v3:prompt:<digest>
    if not pointer:
        return None                                                  # a miss
    answer = self._get_answer(self._decode(pointer))                 # GET genai-weather:v3:interpreted-answer:<digest>
    if answer is None:
        return None                                                  # the answer expired first: a miss too
    return CacheLookup(answer=answer, cache_type="exact")
```

`store` writes the three keys with one TTL in a transaction (`Batch(is_atomic=True)`), so a reader never sees a pointer without its answer. The answer key is a digest of the answer itself, so identical answers share one key.

<details class="vk-expand"><summary>Create $GENAI_LAB/cache.py · copy all lines</summary>

```bash
cat > "$GENAI_LAB/cache.py" <<'PY'
"""Exact prompt and semantic vector caching with Valkey Search."""

from __future__ import annotations
from dataclasses import dataclass
import hashlib
import json
import logging
from typing import Any, Protocol
import numpy as np
from glide_sync import Batch, ExpirySet, ExpiryType, RequestError
from valkey_client_manager import scan_keys, search_document_keys
from .models import WeatherIntent

LOGGER = logging.getLogger(__name__)
CACHE_PREFIX = "genai-weather:v3"
ANSWER_PREFIX = f"{CACHE_PREFIX}:interpreted-answer"
PROMPT_PREFIX = f"{CACHE_PREFIX}:prompt"
EMBEDDING_PREFIX = f"{CACHE_PREFIX}:embedding"
INDEX_NAME = "genai_weather_interpreted_prompts_v3"

class Embedder(Protocol):
    @property
    def dimension(self) -> int: ...

    def embed(self, text: str) -> np.ndarray: ...

class SentenceTransformerEmbedder:
    """Lazily load a SentenceTransformer model."""

    def __init__(self, model_name: str = "all-MiniLM-L6-v2") -> None:
        self.model_name = model_name
        self._model: Any | None = None

    def _load(self) -> Any:
        if self._model is None:
            from sentence_transformers import SentenceTransformer

            self._model = SentenceTransformer(self.model_name)
        return self._model

    @property
    def dimension(self) -> int:
        return int(self._load().get_sentence_embedding_dimension())

    def embed(self, text: str) -> np.ndarray:
        vector = self._load().encode(text, convert_to_numpy=True)
        return np.asarray(vector, dtype=np.float32).reshape(-1)

@dataclass(frozen=True)
class CacheLookup:
    answer: dict[str, Any]
    cache_type: str
    matched_prompt: str | None = None
    similarity: float | None = None

@dataclass(frozen=True)
class SemanticProbe:
    embedding: np.ndarray
    lookup: CacheLookup | None

@dataclass(frozen=True)
class _SemanticCandidate:
    lookup: CacheLookup
    embedding: np.ndarray

class SemanticWeatherCache:
    """Store exact mappings, weather answers, and prompt vectors."""

    def __init__(
        self,
        client: Any,
        embedder: Embedder,
        *,
        ttl_seconds: int = 900,
        similarity_threshold: float = 0.9,
        search_candidates: int = 25,
        mmr_lambda: float = 0.85,
        mmr_top_n: int = 5,
    ) -> None:
        if ttl_seconds <= 0:
            raise ValueError("ttl_seconds must be greater than zero")
        if not 0.0 <= similarity_threshold <= 1.0:
            raise ValueError("similarity_threshold must be between zero and one")
        if not 0.0 <= mmr_lambda <= 1.0:
            raise ValueError("mmr_lambda must be between zero and one")
        if mmr_top_n <= 0:
            raise ValueError("mmr_top_n must be greater than zero")
        self.client = client
        self.embedder = embedder
        self.ttl_seconds = ttl_seconds
        self.similarity_threshold = similarity_threshold
        self.search_candidates = search_candidates
        self.mmr_lambda = mmr_lambda
        self.mmr_top_n = mmr_top_n
        self._index_ready = False

    def get_exact(self, normalized_prompt: str) -> CacheLookup | None:
        pointer = self.client.get(self._prompt_key(normalized_prompt))
        if not pointer:
            return None
        answer = self._get_answer(self._decode(pointer))
        if answer is None:
            return None
        return CacheLookup(answer=answer, cache_type="exact")

    def find_semantic(
        self, normalized_prompt: str, intent: WeatherIntent
    ) -> SemanticProbe:
        embedding = self.embedder.embed(normalized_prompt)
        candidate_keys = self._candidate_keys(embedding)
        candidates: list[_SemanticCandidate] = []
        for key in candidate_keys:
            fields = self._decode_hash(self.client.hgetall(key))
            if not fields or any(
                (
                    fields.get(name) != value
                    for name, value in intent.constraints.items()
                )
            ):
                continue
            stored = fields.get("embedding")
            if not isinstance(stored, bytes):
                continue
            stored_embedding = np.frombuffer(stored, dtype=np.float32)
            similarity = self._cosine_similarity(embedding, stored_embedding)
            if similarity < self.similarity_threshold:
                continue
            answer_key = fields.get("answer_key")
            if not isinstance(answer_key, str):
                continue
            answer = self._get_answer(answer_key)
            if answer is None:
                continue
            candidates.append(
                _SemanticCandidate(
                    lookup=CacheLookup(
                        answer=answer,
                        cache_type="semantic",
                        matched_prompt=str(fields.get("original_prompt", "")),
                        similarity=similarity,
                    ),
                    embedding=stored_embedding,
                )
            )
        reranked = self._mmr_rerank(embedding, candidates)
        lookup = reranked[0].lookup if reranked else None
        return SemanticProbe(embedding=embedding, lookup=lookup)

    def _mmr_rerank(
        self, query_embedding: np.ndarray, candidates: list[_SemanticCandidate]
    ) -> list[_SemanticCandidate]:
        """Rerank qualified candidates using Maximal Marginal Relevance."""
        if not candidates:
            return []
        remaining = list(range(len(candidates)))
        first = max(
            remaining, key=lambda index: candidates[index].lookup.similarity or 0.0
        )
        selected = [first]
        remaining.remove(first)
        while remaining and len(selected) < min(self.mmr_top_n, len(candidates)):
            scored: list[tuple[float, float, int]] = []
            for index in remaining:
                relevance = candidates[index].lookup.similarity or 0.0
                redundancy = max(
                    (
                        self._cosine_similarity(
                            candidates[index].embedding,
                            candidates[selected_index].embedding,
                        )
                        for selected_index in selected
                    )
                )
                mmr_score = (
                    self.mmr_lambda * relevance - (1.0 - self.mmr_lambda) * redundancy
                )
                scored.append((mmr_score, relevance, index))
            next_index = max(scored)[2]
            selected.append(next_index)
            remaining.remove(next_index)
        return [candidates[index] for index in selected]

    def store(
        self,
        normalized_prompt: str,
        original_prompt: str,
        intent: WeatherIntent,
        answer: dict[str, Any],
        embedding: np.ndarray,
    ) -> None:
        answer_json = json.dumps(answer, separators=(",", ":"), sort_keys=True)
        answer_key = f"{ANSWER_PREFIX}:{self._digest(answer_json)}"
        prompt_key = self._prompt_key(normalized_prompt)
        embedding_key = f"{EMBEDDING_PREFIX}:{self._digest(normalized_prompt)}"
        mapping: dict[str, Any] = {
            "normalized_prompt": normalized_prompt,
            "original_prompt": original_prompt,
            "answer_key": answer_key,
            "embedding": np.asarray(embedding, dtype=np.float32).tobytes(),
            **intent.constraints,
        }
        pipeline = Batch(is_atomic=True)
        pipeline.set(
            answer_key, answer_json, expiry=ExpirySet(ExpiryType.SEC, self.ttl_seconds)
        )
        pipeline.set(
            prompt_key, answer_key, expiry=ExpirySet(ExpiryType.SEC, self.ttl_seconds)
        )
        pipeline.hset(embedding_key, field_value_map=mapping)
        pipeline.expire(embedding_key, self.ttl_seconds)
        self.client.exec(pipeline, raise_on_error=True)

    def link_exact(self, normalized_prompt: str, answer: dict[str, Any]) -> None:
        answer_json = json.dumps(answer, separators=(",", ":"), sort_keys=True)
        answer_key = f"{ANSWER_PREFIX}:{self._digest(answer_json)}"
        pipeline = Batch(is_atomic=True)
        pipeline.set(
            answer_key, answer_json, expiry=ExpirySet(ExpiryType.SEC, self.ttl_seconds)
        )
        pipeline.set(
            self._prompt_key(normalized_prompt),
            answer_key,
            expiry=ExpirySet(ExpiryType.SEC, self.ttl_seconds),
        )
        self.client.exec(pipeline, raise_on_error=True)

    def stats(self) -> dict[str, int]:
        return {
            "answers": self._count(f"{ANSWER_PREFIX}:*"),
            "exact_prompts": self._count(f"{PROMPT_PREFIX}:*"),
            "embeddings": self._count(f"{EMBEDDING_PREFIX}:*"),
        }

    def clear(self) -> int:
        cleared = 0
        batch: list[Any] = []
        for key in scan_keys(self.client, pattern=f"{CACHE_PREFIX}:*", count=100):
            batch.append(key)
            if len(batch) == 100:
                cleared += int(self.client.unlink(batch))
                batch.clear()
        if batch:
            cleared += int(self.client.unlink(batch))
        return cleared

    def _candidate_keys(self, embedding: np.ndarray) -> list[Any]:
        try:
            self._ensure_index()
            return search_document_keys(
                self.client,
                INDEX_NAME,
                np.asarray(embedding, dtype=np.float32).tobytes(),
                self.search_candidates,
            )
        except Exception as error:
            LOGGER.warning(
                "Valkey Search unavailable; using bounded scan fallback (%s)",
                type(error).__name__,
            )
            from itertools import islice

            return list(
                islice(
                    scan_keys(self.client, f"{EMBEDDING_PREFIX}:*", count=100),
                    self.search_candidates,
                )
            )

    def _ensure_index(self) -> None:
        if self._index_ready:
            return
        try:
            self.client.custom_command(["FT.INFO", INDEX_NAME])
        except RequestError as error:
            message = str(error).casefold()
            if "unknown index" not in message and "not found" not in message:
                raise
            self.client.custom_command(
                [
                    "FT.CREATE",
                    INDEX_NAME,
                    "ON",
                    "HASH",
                    "PREFIX",
                    "1",
                    f"{EMBEDDING_PREFIX}:",
                    "SCHEMA",
                    "location_id",
                    "TAG",
                    "start_at",
                    "TAG",
                    "end_at",
                    "TAG",
                    "granularity",
                    "TAG",
                    "units",
                    "TAG",
                    "normalized_prompt",
                    "TEXT",
                    "embedding",
                    "VECTOR",
                    "HNSW",
                    "6",
                    "TYPE",
                    "FLOAT32",
                    "DIM",
                    str(self.embedder.dimension),
                    "DISTANCE_METRIC",
                    "COSINE",
                ]
            )
        self._index_ready = True

    def _get_answer(self, answer_key: str) -> dict[str, Any] | None:
        raw = self.client.get(answer_key)
        if not raw:
            return None
        decoded = self._decode(raw)
        value = json.loads(decoded)
        return value if isinstance(value, dict) else None

    def _count(self, pattern: str) -> int:
        return sum((1 for _ in scan_keys(self.client, pattern=pattern, count=100)))

    @staticmethod
    def _prompt_key(normalized_prompt: str) -> str:
        return f"{PROMPT_PREFIX}:{SemanticWeatherCache._digest(normalized_prompt)}"

    @staticmethod
    def _digest(value: str) -> str:
        return hashlib.sha256(value.encode("utf-8")).hexdigest()

    @staticmethod
    def _decode(value: Any) -> str:
        return value.decode("utf-8") if isinstance(value, bytes) else str(value)

    @staticmethod
    def _decode_hash(values: dict[Any, Any]) -> dict[str, Any]:
        decoded: dict[str, Any] = {}
        for raw_name, raw_value in values.items():
            name = SemanticWeatherCache._decode(raw_name)
            decoded[name] = (
                raw_value
                if name == "embedding"
                else SemanticWeatherCache._decode(raw_value)
            )
        return decoded

    @staticmethod
    def _cosine_similarity(left: np.ndarray, right: np.ndarray) -> float:
        if left.shape != right.shape:
            return 0.0
        denominator = float(np.linalg.norm(left) * np.linalg.norm(right))
        if denominator == 0.0:
            return 0.0
        return float(np.dot(left, right) / denominator)
PY
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

</details>

Create a check that stores one answer for the fixed clock of lesson 3 and reads it back. The cache needs an embedder; a stand-in returns a fixed vector, because the exact half never uses it:

<details class="vk-expand"><summary>Create check_exact_cache.py · copy all lines</summary>

```bash
cat > check_exact_cache.py <<'PY'
from datetime import datetime, timezone

import numpy as np
from rich.console import Console
from valkey_client_manager import ValkeyClientManager

from cache_me_if_you_can_genai_lab.cache import SemanticWeatherCache
from cache_me_if_you_can_genai_lab.normalizer import PromptNormalizer

class FixedEmbedder:
    """Stands in for the embedding model of module 13."""
    dimension = 3

    def embed(self, text):
        return np.array([1.0, 0.0, 0.0], dtype=np.float32)

console = Console()
normalizer = PromptNormalizer(clock=lambda: datetime(2026, 9, 22, 12, 0, tzinfo=timezone.utc))
intent = normalizer.normalize("What is the weather today in Buenos Aires?")
other_units = normalizer.normalize("What is the weather today in Buenos Aires?", units="imperial")
answer = {"prose": "Workshop exact-cache answer"}
with ValkeyClientManager(env_prefix="GENAI_WEATHER_CACHE", default_port=16379) as manager:
    cache = SemanticWeatherCache(manager.client, FixedEmbedder(), ttl_seconds=900)
    console.print(f"before store: {cache.get_exact(intent.normalized_prompt)}")
    cache.store(intent.normalized_prompt, intent.original_prompt, intent, answer, FixedEmbedder().embed(""))
    lookup = cache.get_exact(intent.normalized_prompt)
    console.print(f"after store:  {lookup.cache_type} {lookup.answer['prose']}")
    console.print(f"imperial:     {cache.get_exact(other_units.normalized_prompt)}")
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
uv run python check_exact_cache.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
before store: None
after store:  exact Workshop exact-cache answer
imperial:     None
```

</details>

The imperial question normalizes to a different string, so it misses: it must not get the Celsius answer.

3. Open a console on the Workshop connection and follow the lookup by hand.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/12-prompt-caching/exact-match-prompt-cache.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/12-prompt-caching/exact-match-prompt-cache.mp4). Recorded with rrweb on the workshop instance.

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
SCAN 0 MATCH genai-weather:v3:* COUNT 10000
```

![What SCAN does: Three keys: the pointer, the answer and the prompt's hash](/static/diagrams/lessons/12-prompt-caching/exact-match-prompt-cache-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "genai-weather:v3:interpreted-answer:ec8de5e8481521ed3458fb9bb5be05e537e28544ee8b0383e26fa99f46948989"
   2) "genai-weather:v3:prompt:bf947a10a49b0508daf6e8fb29a7663cb5d17e6f4387a7469d60b1cd7ebd23e6"
   3) "genai-weather:v3:embedding:bf947a10a49b0508daf6e8fb29a7663cb5d17e6f4387a7469d60b1cd7ebd23e6"
```

<video class="vk-video" src="/static/recordings/lessons/12-prompt-caching/exact-match-prompt-cache/01.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/12-prompt-caching/exact-match-prompt-cache/01.mp4)

</details>

The digests are the same as yours, because the fixed clock and the answer are the same.

```bash
GET genai-weather:v3:prompt:bf947a10a49b0508daf6e8fb29a7663cb5d17e6f4387a7469d60b1cd7ebd23e6
```

![What GET does: The pointer holds the answer's key](/static/diagrams/lessons/12-prompt-caching/exact-match-prompt-cache-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"genai-weather:v3:interpreted-answer:ec8de5e8481521ed3458fb9bb5be05e537e28544ee8b0383e26fa99f46948989"
```

<video class="vk-video" src="/static/recordings/lessons/12-prompt-caching/exact-match-prompt-cache/02.mp4" aria-label="Valkey Admin sending GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/12-prompt-caching/exact-match-prompt-cache/02.mp4)

</details>

```bash
GET genai-weather:v3:interpreted-answer:ec8de5e8481521ed3458fb9bb5be05e537e28544ee8b0383e26fa99f46948989
```

![What GET does: The answer, as JSON](/static/diagrams/lessons/12-prompt-caching/exact-match-prompt-cache-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"{\"prose\":\"Workshop exact-cache answer\"}"
```

<video class="vk-video" src="/static/recordings/lessons/12-prompt-caching/exact-match-prompt-cache/03.mp4" aria-label="Valkey Admin sending GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/12-prompt-caching/exact-match-prompt-cache/03.mp4)

</details>

```bash
TTL genai-weather:v3:prompt:bf947a10a49b0508daf6e8fb29a7663cb5d17e6f4387a7469d60b1cd7ebd23e6
```

![What TTL does: Both expire 15 minutes after the store](/static/diagrams/lessons/12-prompt-caching/exact-match-prompt-cache-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 900
```

<video class="vk-video" src="/static/recordings/lessons/12-prompt-caching/exact-match-prompt-cache/04.mp4" aria-label="Valkey Admin sending TTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/12-prompt-caching/exact-match-prompt-cache/04.mp4)

</details>

Your value is a little lower: the TTL counts down from the store.

```bash
HMGET genai-weather:v3:embedding:bf947a10a49b0508daf6e8fb29a7663cb5d17e6f4387a7469d60b1cd7ebd23e6 normalized_prompt location_id start_at units
```

![What HMGET does: The prompt's hash keeps the normalized prompt and the constraints](/static/diagrams/lessons/12-prompt-caching/exact-match-prompt-cache-commands/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "what is the weather date:2026-09-22 in location:buenos-aires-ar units:metric"
2) "buenos-aires-ar"
3) "2026-09-22T00:00:00-03:00"
4) "metric"
```

<video class="vk-video" src="/static/recordings/lessons/12-prompt-caching/exact-match-prompt-cache/05.mp4" aria-label="Valkey Admin sending HMGET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HMGET in Valkey Admin as a video (MP4)](/static/recordings/lessons/12-prompt-caching/exact-match-prompt-cache/05.mp4)

</details>

The hash also holds the vector, as raw `FLOAT32` bytes; module 13 searches it.

## Check

All three keys exist until their TTL ends:

```bash
EXISTS genai-weather:v3:prompt:bf947a10a49b0508daf6e8fb29a7663cb5d17e6f4387a7469d60b1cd7ebd23e6 genai-weather:v3:interpreted-answer:ec8de5e8481521ed3458fb9bb5be05e537e28544ee8b0383e26fa99f46948989 genai-weather:v3:embedding:bf947a10a49b0508daf6e8fb29a7663cb5d17e6f4387a7469d60b1cd7ebd23e6
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/12-prompt-caching/exact-match-prompt-cache/06.mp4" aria-label="Valkey Admin sending EXISTS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXISTS in Valkey Admin as a video (MP4)](/static/recordings/lessons/12-prompt-caching/exact-match-prompt-cache/06.mp4)

</details>

## Why it works

The key is the digest of the normalized prompt, not of the raw text, so case, punctuation, the city's alias and the relative date are already folded in; anything that changes the answer (another city, day or unit system) changes the string and therefore the key. A fixed-length digest keeps keys short however long the question is. Splitting pointer and answer lets several wordings point to one stored answer, which module 13 uses. One TTL on all three keys bounds how stale an answer can be and leaves no orphans behind.

## Next

[6. Measure the hit rate](../6-measure-the-hit-rate/)
