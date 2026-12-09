---
title: 7. The FAQ variant
sidebar:
  order: 1470
---

## Outcome

You can run a semantic cache in front of an FAQ, see a reworded question reuse an answer, and see the provider scope stop a false hit.

**Time:** 10 minutes

## Real-life use case

A support assistant answers questions about five managed Valkey services from curated FAQ pages. Answers change only when the FAQ changes, so they can be cached for an hour; but a question about OCI Cache must never get ElastiCache's answer, however similar the wording.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/faq-variant" title="The FAQ service checks the exact pointer, then similar cached questions in the same scope and corpus version, then the FAQ itself" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/faq-variant">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    q(["Question<br/>POST /ask"])
    cache[("Valkey Bundle<br/>exact, then ≥ 0.88")]
    faq[("FAQ catalog<br/>84 entries, ≥ 0.45")]
    scope[["Scope<br/>provider + version"]]
    q -->|"lookup"| cache
    q -->|"on a miss"| faq
    cache -->|"gate"| scope
```

</details>

## Do it

1. The FAQ project ships ready in `~/workshop/workshops/semantic-faq`; you read it instead of writing it. In terminal 2, go there:

```bash
cd ~/workshop/workshops/semantic-faq
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

```bash
uv sync --locked
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Resolved 86 packages in 0.66ms
```

</details>

2. Create its private `.env`. `setup_env.py` works as the weather project's does: it copies `.env.example` and the instance's Valkey password into `.env` (mode `0600`) without printing it:

<!-- source: workshops/semantic-faq/setup_env.py -->

<details class="vk-expand"><summary>Complete file: semantic-faq/setup_env.py (shipped, read only)</summary>

```python showLineNumbers
"""Create private workshop settings without printing credentials."""

from pathlib import Path
import os
import secrets

from dotenv import dotenv_values, set_key
from rich.console import Console

def provisioned_password(destination: Path) -> str | None:
    explicit = os.environ.get("WORKSHOP_CREDENTIALS_FILE")
    candidates = [Path(explicit).expanduser()] if explicit else []
    parent = destination.resolve().parent
    candidates.extend(folder / ".valkey.env" for folder in (parent, *parent.parents))
    candidates.extend(
        [
            Path.home() / "workshop/.valkey.env",
            Path.home() / "workshop/valkey/.valkey.env",
        ]
    )
    for candidate in dict.fromkeys(candidates):
        if candidate.is_file():
            password = dotenv_values(candidate).get("VALKEY_PASSWORD")
            if password:
                return password
    return None

def main() -> None:
    destination = Path(os.environ.get("WORKSHOP_ENV_FILE", ".env"))
    if not destination.exists():
        destination.write_text(Path(".env.example").read_text())
    destination.chmod(0o600)
    if not dotenv_values(destination).get("VALKEY_PASSWORD"):
        password = (
            os.environ.get("VALKEY_PASSWORD")
            or provisioned_password(destination)
            or secrets.token_urlsafe(32)
        )
        set_key(destination, "VALKEY_PASSWORD", password)
    Console().print(f"[green]Private configuration ready:[/green] {destination}")

if __name__ == "__main__":
    main()
```

</details>

```bash
uv run python setup_env.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Private configuration ready: .env
```

</details>

3. Read what differs from the weather cache. `semantic_cache/`:

| File | What it does |
| --- | --- |
| `catalog.py` | parses the five `data/*-faq.md` files into 84 entries, embeds their questions, and computes a SHA-256 `corpus_version` |
| `service.py` | normalizes the question (case, spaces), detects its scope (the provider it names), then exact → semantic → catalog |
| `cache.py` | `ValkeySemanticCache`: the same three keys under `semantic-faq-cache:v1:`, gated by `scope` and `corpus_version` |
| `api.py` | FastAPI: `POST /ask`, `GET /health`, `GET /metrics`, `DELETE /cache` |

| | Weather (lessons 1 to 6) | FAQ |
| --- | --- | --- |
| identity | city, window, granularity, units | provider scope, corpus version |
| reuse threshold | 0.90 | 0.88 |
| source | Open-Meteo, then a sentence | the closest FAQ entry, if similarity ≥ 0.45 |
| TTL | 15 minutes | 1 hour |

The gate in `lookup`:

```python
if fields.get("corpus_version") != corpus_version:   # the FAQ changed since: never reuse
    continue
if fields.get("scope") != scope:                     # another provider: never reuse
    continue
similarity = self._cosine_similarity(embedding, stored_embedding)
if similarity < self.similarity_threshold:           # 0.88
    continue
```

<!-- source: workshops/semantic-faq/semantic_cache/cache.py -->

<details class="vk-expand"><summary>Complete file: semantic_cache/cache.py (shipped, read only)</summary>

```python showLineNumbers
from __future__ import annotations
import hashlib
import json
import logging
from typing import Any
import numpy as np
from glide_sync import Batch, ExpirySet, ExpiryType, RequestError
from valkey_client_manager import scan_keys, search_document_keys
from .models import CacheLookup, CacheProbe, CachedAnswer, Embedder

LOGGER = logging.getLogger(__name__)
CACHE_PREFIX = "semantic-faq-cache:v1"
ANSWER_PREFIX = f"{CACHE_PREFIX}:answer"
PROMPT_PREFIX = f"{CACHE_PREFIX}:prompt"
EMBEDDING_PREFIX = f"{CACHE_PREFIX}:embedding"
INDEX_NAME = "semantic_faq_cache_v1"

class ValkeySemanticCache:
    """Exact pointers plus semantic vector reuse stored in Valkey."""

    def __init__(
        self,
        client: Any,
        embedder: Embedder,
        *,
        ttl_seconds: int = 3600,
        similarity_threshold: float = 0.88,
        search_candidates: int = 10,
    ) -> None:
        if ttl_seconds <= 0:
            raise ValueError("ttl_seconds must be greater than zero")
        if not 0.0 <= similarity_threshold <= 1.0:
            raise ValueError("similarity_threshold must be between zero and one")
        if search_candidates <= 0:
            raise ValueError("search_candidates must be greater than zero")
        self.client = client
        self.embedder = embedder
        self.ttl_seconds = ttl_seconds
        self.similarity_threshold = similarity_threshold
        self.search_candidates = search_candidates
        self._index_ready = False

    def lookup(
        self, normalized_question: str, corpus_version: str, scope: str
    ) -> CacheProbe:
        exact_key = self._prompt_key(normalized_question)
        pointer = self.client.get(exact_key)
        if pointer:
            answer = self._get_answer(self._decode(pointer))
            if answer is not None and answer.corpus_version == corpus_version:
                return CacheProbe(
                    embedding=None,
                    lookup=CacheLookup(
                        answer=answer, cache_type="exact", cache_key=exact_key
                    ),
                )
        embedding = self.embedder.embed(normalized_question)
        candidates: list[CacheLookup] = []
        for raw_key in self._candidate_keys(embedding):
            key = self._decode(raw_key)
            fields = self._decode_hash(self.client.hgetall(raw_key))
            if fields.get("corpus_version") != corpus_version:
                continue
            if fields.get("scope") != scope:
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
            if answer is None or answer.corpus_version != corpus_version:
                continue
            candidates.append(
                CacheLookup(
                    answer=answer,
                    cache_type="semantic",
                    matched_question=str(fields.get("original_question", "")),
                    similarity=similarity,
                    cache_key=key,
                )
            )
        lookup = (
            max(candidates, key=lambda candidate: candidate.similarity or 0.0)
            if candidates
            else None
        )
        return CacheProbe(embedding=embedding, lookup=lookup)

    def store(
        self,
        normalized_question: str,
        original_question: str,
        answer: CachedAnswer,
        embedding: np.ndarray,
        scope: str,
    ) -> str:
        answer_json = json.dumps(
            answer.to_dict(), separators=(",", ":"), sort_keys=True
        )
        answer_key = f"{ANSWER_PREFIX}:{self._digest(answer_json)}"
        prompt_key = self._prompt_key(normalized_question)
        embedding_key = f"{EMBEDDING_PREFIX}:{self._digest(normalized_question)}"
        pipeline = Batch(is_atomic=True)
        pipeline.set(
            answer_key, answer_json, expiry=ExpirySet(ExpiryType.SEC, self.ttl_seconds)
        )
        pipeline.set(
            prompt_key, answer_key, expiry=ExpirySet(ExpiryType.SEC, self.ttl_seconds)
        )
        pipeline.hset(
            embedding_key,
            field_value_map={
                "normalized_question": normalized_question,
                "original_question": original_question,
                "answer_key": answer_key,
                "corpus_version": answer.corpus_version,
                "scope": scope,
                "embedding": np.asarray(embedding, dtype=np.float32).tobytes(),
            },
        )
        pipeline.expire(embedding_key, self.ttl_seconds)
        self.client.exec(pipeline, raise_on_error=True)
        return embedding_key

    def link_exact(self, normalized_question: str, answer: CachedAnswer) -> str:
        answer_json = json.dumps(
            answer.to_dict(), separators=(",", ":"), sort_keys=True
        )
        answer_key = f"{ANSWER_PREFIX}:{self._digest(answer_json)}"
        prompt_key = self._prompt_key(normalized_question)
        pipeline = Batch(is_atomic=True)
        pipeline.set(
            answer_key, answer_json, expiry=ExpirySet(ExpiryType.SEC, self.ttl_seconds)
        )
        pipeline.set(
            prompt_key, answer_key, expiry=ExpirySet(ExpiryType.SEC, self.ttl_seconds)
        )
        self.client.exec(pipeline, raise_on_error=True)
        return prompt_key

    def stats(self) -> dict[str, int]:
        return {
            "answers": self._count(f"{ANSWER_PREFIX}:*"),
            "exact_questions": self._count(f"{PROMPT_PREFIX}:*"),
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

    def ping(self) -> bool:
        return bool(self.client.ping())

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
                    "corpus_version",
                    "TAG",
                    "scope",
                    "TAG",
                    "normalized_question",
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

    def _get_answer(self, answer_key: str) -> CachedAnswer | None:
        raw = self.client.get(answer_key)
        if not raw:
            return None
        value = json.loads(self._decode(raw))
        if not isinstance(value, dict):
            return None
        return CachedAnswer.from_dict(value)

    def _count(self, pattern: str) -> int:
        return sum((1 for _ in scan_keys(self.client, pattern=pattern, count=100)))

    @staticmethod
    def _prompt_key(normalized_question: str) -> str:
        return f"{PROMPT_PREFIX}:{ValkeySemanticCache._digest(normalized_question)}"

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
            name = ValkeySemanticCache._decode(raw_name)
            decoded[name] = (
                raw_value
                if name == "embedding"
                else ValkeySemanticCache._decode(raw_value)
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
```

</details>

4. In **terminal 1** (stop your weather service first with **Ctrl+C**), start the FAQ service with cache clearing allowed:

```bash
cd ~/workshop/workshops/semantic-faq
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

```bash
env SEMANTIC_FAQ_CACHE_ALLOW_CLEAR=true uv run python -m semantic_cache
```

<details class="vk-expand"><summary>Expected output</summary>

```text
FAQ semantic cache · http://127.0.0.1:8000
INFO:     Started server process [148364]
INFO:     Waiting for application startup.
INFO:     Application startup complete.
INFO:     Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)
```

</details>

Leave it running.

5. In terminal 2, ask a question:

```bash
http --ignore-stdin --pretty=format --print=b POST http://127.0.0.1:8000/ask question='What deployment choices does ElastiCache provide?'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
    "answer": "ElastiCache offers two deployment options: **serverless** and **node-based**.\n\n- **Serverless** — Zero infrastructure management, zero downtime maintenance, and instant scaling to any application demand.\n- **Node-based** — Select specific node types and sizes for fine-grained control over configuration and resource allocation. For users with fixed capacity needs and specific node type requirements.",
    "cache": {
        "hit": false,
        "key": "semantic-faq-cache:v1:embedding:89050633ce791186cce0b3d990c306234566c6a47e9c5bd01ebf61790fdb9334",
        "matched_question": null,
        "similarity": null,
        "type": "miss"
    },
    "latency_ms": 3479.032,
    "metrics": {
        "cache_bypasses": 0,
        "cache_errors": 0,
        "cache_hits": 0,
        "cache_items": {
            "answers": 1,
            "embeddings": 1,
            "exact_questions": 1
        },
        "embedding_calls": 1,
        "exact_hits": 0,
        "faq_retrievals": 1,
        "hit_rate": 0.0,
        "misses": 1,
        "requests": 1,
        "semantic_hits": 0
    },
    "question": "What deployment choices does ElastiCache provide?",
    "retrieval": {
        "similarity": 0.9366
    },
    "source": {
        "faq_question": "What deployment options do I have for ElastiCache?",
        "file": "aws-elasticache-faq.md",
        "provider": "Amazon ElastiCache",
        "section": "General"
    }
}
```

</details>

A miss: the catalog picked the closest FAQ entry (`retrieval.similarity`), and the service cached it. The first request also loads the model and embeds the 84 FAQ questions, so it takes several seconds.

6. Ask it in other words:

```bash
http --ignore-stdin --pretty=format --print=b POST http://127.0.0.1:8000/ask question='Which deployment options are available for Amazon ElastiCache?'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
    "answer": "ElastiCache offers two deployment options: **serverless** and **node-based**.\n\n- **Serverless** — Zero infrastructure management, zero downtime maintenance, and instant scaling to any application demand.\n- **Node-based** — Select specific node types and sizes for fine-grained control over configuration and resource allocation. For users with fixed capacity needs and specific node type requirements.",
    "cache": {
        "hit": true,
        "key": "semantic-faq-cache:v1:embedding:89050633ce791186cce0b3d990c306234566c6a47e9c5bd01ebf61790fdb9334",
        "matched_question": "What deployment choices does ElastiCache provide?",
        "similarity": 0.8909,
        "type": "semantic"
    },
    "latency_ms": 9.923,
    "metrics": {
        "cache_bypasses": 0,
        "cache_errors": 0,
        "cache_hits": 1,
        "cache_items": {
            "answers": 1,
            "embeddings": 1,
            "exact_questions": 2
        },
        "embedding_calls": 2,
        "exact_hits": 0,
        "faq_retrievals": 1,
        "hit_rate": 0.5,
        "misses": 1,
        "requests": 2,
        "semantic_hits": 1
    },
    "question": "Which deployment options are available for Amazon ElastiCache?",
    "retrieval": {
        "similarity": 0.9366
    },
    "source": {
        "faq_question": "What deployment options do I have for ElastiCache?",
        "file": "aws-elasticache-faq.md",
        "provider": "Amazon ElastiCache",
        "section": "General"
    }
}
```

</details>

A semantic hit at about 0.89, just above the 0.88 threshold: the same answer, no catalog search.

7. Ask the same thing about another provider:

```bash
http --ignore-stdin --pretty=format --print=b POST http://127.0.0.1:8000/ask question='What deployment options does OCI Cache provide?'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
    "answer": "The corpus contains several cache providers so you can test provider isolation.\nA question about OCI Cache must retrieve an answer from `oci-cache-faq.md`.\nEven when two questions have similar wording, the semantic cache must not reuse\nan Amazon ElastiCache answer for an OCI Cache request.",
    "cache": {
        "hit": false,
        "key": "semantic-faq-cache:v1:embedding:aac982759b1dfb0f74c43018194e6dcde454e0476e534f482de9d2ba8c272890",
        "matched_question": null,
        "similarity": null,
        "type": "miss"
    },
    "latency_ms": 13.765,
    "metrics": {
        "cache_bypasses": 0,
        "cache_errors": 0,
        "cache_hits": 1,
        "cache_items": {
            "answers": 2,
            "embeddings": 2,
            "exact_questions": 3
        },
        "embedding_calls": 3,
        "exact_hits": 0,
        "faq_retrievals": 2,
        "hit_rate": 0.3333,
        "misses": 2,
        "requests": 3,
        "semantic_hits": 1
    },
    "question": "What deployment options does OCI Cache provide?",
    "retrieval": {
        "similarity": 0.6915
    },
    "source": {
        "faq_question": "Why does this workshop include OCI Cache questions?",
        "file": "oci-cache-faq.md",
        "provider": "OCI Cache",
        "section": "Provider scope"
    }
}
```

</details>

A miss, answered from `oci-cache-faq.md`: the wording is close to the cached question, but its scope is OCI Cache, so the cached ElastiCache answer is never considered. The corpus includes an OCI entry written for this test.

8. Open a console on the Workshop connection and look at the FAQ cache.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/13-semantic-caching/faq-variant.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/13-semantic-caching/faq-variant.mp4). Recorded with rrweb on the workshop instance.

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
SCAN 0 MATCH semantic-faq-cache:v1:embedding:* COUNT 10000
```

![What SCAN does: Two vectors: one per miss](/static/diagrams/lessons/13-semantic-caching/faq-variant-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "semantic-faq-cache:v1:embedding:89050633ce791186cce0b3d990c306234566c6a47e9c5bd01ebf61790fdb9334"
   2) "semantic-faq-cache:v1:embedding:aac982759b1dfb0f74c43018194e6dcde454e0476e534f482de9d2ba8c272890"
```

<video class="vk-video" src="/static/recordings/lessons/13-semantic-caching/faq-variant/01.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/13-semantic-caching/faq-variant/01.mp4)

</details>

9. Clean up. Clear the FAQ cache in terminal 2:

```bash
http --pretty=format --print=b DELETE http://127.0.0.1:8000/cache
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
    "cleared_items": 7,
    "status": "ok"
}
```

</details>

```bash
FT.DROPINDEX semantic_faq_cache_v1
```

![What FT.DROPINDEX does: The FAQ index is dropped](/static/diagrams/lessons/13-semantic-caching/faq-variant-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/13-semantic-caching/faq-variant/02.mp4" aria-label="Valkey Admin sending FT.DROPINDEX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.DROPINDEX in Valkey Admin as a video (MP4)](/static/recordings/lessons/13-semantic-caching/faq-variant/02.mp4)

</details>

## Check

The counters: two misses and one semantic hit, three embeddings, two catalog searches. Then stop the FAQ service with **Ctrl+C**:

```bash
http --pretty=format --print=b GET http://127.0.0.1:8000/metrics
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
    "cache_bypasses": 0,
    "cache_errors": 0,
    "cache_hits": 1,
    "cache_items": {
        "answers": 0,
        "embeddings": 0,
        "exact_questions": 0
    },
    "embedding_calls": 3,
    "exact_hits": 0,
    "faq_retrievals": 2,
    "hit_rate": 0.3333,
    "misses": 2,
    "requests": 3,
    "semantic_hits": 1
}
```

</details>

## Why it works

The two thresholds answer different questions: 0.45 asks "is this FAQ entry relevant at all?", 0.88 asks "did someone already ask this?". The corpus version, a digest of the FAQ files, invalidates every cached answer at once when the FAQ changes, without deleting anything: old entries simply stop matching and expire. The scope plays the role the city and the date play for the weather: it is the part of the question that changes the answer, so it is compared exactly, never by similarity.

## Next

You have finished the semantic caching module. Pick another module from the workshop home page.
