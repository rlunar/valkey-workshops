---
title: 4. Orchestrate the service
sidebar:
  order: 1440
---

## Outcome

You can add the service that tries the exact cache, then the semantic cache, then the weather, and prove all three paths without the network.

**Time:** 10 minutes

## Real-life use case

The order of the lookups decides the cost of every answer: the cheapest check first, the model only when it can help, and the weather service only when nothing cached qualifies. A cache failure must never fail the answer.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/orchestrate-the-service" title="The service checks the exact pointer, then embeds and searches, then fetches and interprets, storing the answer on a miss" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/orchestrate-the-service">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    q(["Question<br/>normalized"])
    ex[("Exact cache<br/>two GETs")]
    sem["Semantic cache<br/>embed + KNN"]
    wx(["Weather + prose<br/>then store"])
    q -->|"1"| ex
    q -->|"2"| sem
    sem -->|"3"| wx
```

</details>

## Do it

1. In the project folder with `GENAI_LAB` set, add the service. `WeatherQuestionService` in `service.py`:

| Method | What it does |
| --- | --- |
| `ask(prompt, units)` | normalizes, then tries the three paths in order and returns the answer with its cache type and latency |
| `metrics()` | the counters: requests, hits by type, misses, calls made and avoided, hit rate |
| `clear_cache()` | clears the answer cache (`genai-weather:v3:*`) |
| `_cache_error(...)` | counts and logs a cache failure; the request continues on the next path |

The core of `ask`:

```python
intent = self.normalizer.normalize(prompt, units=units)
exact = self._get_exact(intent.normalized_prompt)            # 1. two GETs; None on a miss or an error
if exact is not None:
    return self._response(exact, intent, started)
semantic_probe = self.semantic_cache.find_semantic(intent.normalized_prompt, intent)   # 2. one embedding
if semantic_probe.lookup is not None:
    self.semantic_cache.link_exact(intent.normalized_prompt, semantic_probe.lookup.answer)
    return self._response(semantic_probe.lookup, intent, started)
weather = self.weather_provider.fetch(intent)                # 3. the forecast (with its own cache)
prose = self.interpreter.interpret(intent, weather)
self.semantic_cache.store(..., answer, semantic_probe.embedding)   # reuse the vector: embed once per miss
```

In the file, steps 2 and the store are wrapped in `try`/`except`, so a Valkey error only costs a slower answer.

<details class="vk-expand"><summary>Create $GENAI_LAB/service.py · copy all lines</summary>

```bash
cat > "$GENAI_LAB/service.py" <<'PY'
"""Orchestrate prompt normalization, prose interpretation, and caching."""

from __future__ import annotations

from copy import deepcopy
import logging
from threading import Lock
from time import perf_counter
from typing import Any

from .cache import CacheLookup, SemanticWeatherCache
from .interpreter import ProseWeatherInterpreter, WeatherInterpreter
from .normalizer import PromptNormalizer
from .weather import WeatherProvider

LOGGER = logging.getLogger(__name__)

class WeatherQuestionService:
    """Answer natural-language weather questions through two cache layers."""

    def __init__(
        self,
        normalizer: PromptNormalizer,
        weather_provider: WeatherProvider,
        semantic_cache: SemanticWeatherCache | None = None,
        interpreter: WeatherInterpreter | None = None,
    ) -> None:
        self.normalizer = normalizer
        self.weather_provider = weather_provider
        self.semantic_cache = semantic_cache
        self.interpreter = interpreter or ProseWeatherInterpreter()
        self._metrics = {
            "requests": 0,
            "exact_hits": 0,
            "semantic_hits": 0,
            "misses": 0,
            "weather_api_calls": 0,
            "interpretation_calls": 0,
            "embedding_calls": 0,
            "model_calls": 0,
            "avoided_weather_api_calls": 0,
            "avoided_interpretation_calls": 0,
            "avoided_embedding_calls": 0,
            "avoided_model_calls": 0,
            "cache_errors": 0,
        }
        self._metrics_lock = Lock()

    def ask(self, prompt: str, *, units: str = "metric") -> dict[str, Any]:
        started = perf_counter()
        intent = self.normalizer.normalize(prompt, units=units)
        self._increment("requests")

        exact = self._get_exact(intent.normalized_prompt)
        if exact is not None:
            self._increment(
                "exact_hits",
                "avoided_weather_api_calls",
                "avoided_interpretation_calls",
                "avoided_embedding_calls",
                "avoided_model_calls",
            )
            return self._response(exact, intent, started)

        semantic_probe = None
        if self.semantic_cache is not None:
            try:
                self._increment("embedding_calls", "model_calls")
                semantic_probe = self.semantic_cache.find_semantic(
                    intent.normalized_prompt,
                    intent,
                )
                if semantic_probe.lookup is not None:
                    self.semantic_cache.link_exact(
                        intent.normalized_prompt,
                        semantic_probe.lookup.answer,
                    )
                    self._increment(
                        "semantic_hits",
                        "avoided_weather_api_calls",
                        "avoided_interpretation_calls",
                    )
                    return self._response(semantic_probe.lookup, intent, started)
            except Exception as error:
                self._cache_error("semantic lookup", error)

        self._increment("misses", "weather_api_calls", "interpretation_calls")
        weather = self.weather_provider.fetch(intent)
        prose = self.interpreter.interpret(intent, weather)
        answer = {
            "prose": prose,
            "location": intent.location.to_dict(),
            "period": {
                "label": intent.period,
                "start_at": intent.start_at.isoformat(),
                "end_at": intent.end_at.isoformat(),
                "granularity": intent.granularity,
            },
            "units": intent.units,
        }

        if self.semantic_cache is not None and semantic_probe is not None:
            try:
                self.semantic_cache.store(
                    intent.normalized_prompt,
                    intent.original_prompt,
                    intent,
                    answer,
                    semantic_probe.embedding,
                )
            except Exception as error:
                self._cache_error("interpreted answer cache write", error)

        return self._response(
            CacheLookup(answer=answer, cache_type="miss"),
            intent,
            started,
        )

    def metrics(self) -> dict[str, Any]:
        with self._metrics_lock:
            snapshot = dict(self._metrics)
        hits = snapshot["exact_hits"] + snapshot["semantic_hits"]
        snapshot["cache_hits"] = hits
        snapshot["hit_rate"] = (
            round(hits / snapshot["requests"], 4) if snapshot["requests"] else 0.0
        )
        if self.semantic_cache is not None:
            try:
                snapshot["interpreted_cache_items"] = self.semantic_cache.stats()
            except Exception as error:
                LOGGER.warning("Unable to read cache stats: %s", type(error).__name__)
                snapshot["interpreted_cache_items"] = None
        return snapshot

    def clear_cache(self) -> int:
        if self.semantic_cache is None:
            raise RuntimeError("interpreted answer cache is not configured")
        return self.semantic_cache.clear()

    def _get_exact(self, normalized_prompt: str) -> CacheLookup | None:
        if self.semantic_cache is None:
            return None
        try:
            return self.semantic_cache.get_exact(normalized_prompt)
        except Exception as error:
            self._cache_error("exact interpreted answer lookup", error)
            return None

    def _response(
        self,
        lookup: CacheLookup,
        intent: Any,
        started: float,
    ) -> dict[str, Any]:
        answer = deepcopy(lookup.answer)
        return {
            "prose": answer["prose"],
            "query": {
                "original_prompt": intent.original_prompt,
                "normalized_prompt": intent.normalized_prompt,
                "resolved_intent": intent.to_dict(),
            },
            "cache": {
                "hit": lookup.cache_type != "miss",
                "type": lookup.cache_type,
                "similarity": (
                    round(lookup.similarity, 4)
                    if lookup.similarity is not None
                    else None
                ),
                "matched_prompt": lookup.matched_prompt,
            },
            "latency_ms": round((perf_counter() - started) * 1000, 3),
            "metrics": self.metrics(),
        }

    def _cache_error(self, operation: str, error: Exception) -> None:
        self._increment("cache_errors")
        LOGGER.warning(
            "GenAI weather %s failed; continuing without it (%s)",
            operation,
            type(error).__name__,
        )

    def _increment(self, *names: str) -> None:
        with self._metrics_lock:
            for name in names:
                self._metrics[name] += 1
PY
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

</details>

Create a check with a stand-in weather provider, so the three paths run without Open-Meteo. It starts by clearing the answer cache:

<details class="vk-expand"><summary>Create check_service_paths.py · copy all lines</summary>

```bash
cat > check_service_paths.py <<'PY'
from datetime import datetime, timezone

from rich.console import Console
from valkey_client_manager import ValkeyClientManager

from cache_me_if_you_can_genai_lab.cache import SemanticWeatherCache, SentenceTransformerEmbedder
from cache_me_if_you_can_genai_lab.normalizer import PromptNormalizer
from cache_me_if_you_can_genai_lab.service import WeatherQuestionService

console = Console()

class FakeWeatherProvider:
    is_configured, response_cache_enabled = True, False

    def fetch(self, intent):
        return {"records": [{"temp": 17.44, "humidity": 82, "pop": 0.20, "weather": [{"description": "cloudy"}]}]}

with ValkeyClientManager(env_prefix="GENAI_WEATHER_CACHE", default_port=16379) as manager:
    cache = SemanticWeatherCache(manager.client, SentenceTransformerEmbedder(), ttl_seconds=900, similarity_threshold=0.90)
    cache.clear()
    service = WeatherQuestionService(
        PromptNormalizer(clock=lambda: datetime(2026, 9, 22, 12, 0, tzinfo=timezone.utc)), FakeWeatherProvider(), cache)
    for prompt in ("What is the weather today in Buenos Aires?", "How is the weather in Buenos Aires today?",
                   "How is the weather in Buenos Aires today?"):
        result = service.ask(prompt)
        console.print(f"{result['cache']['type']:8} {result['latency_ms']:9.1f} ms  {prompt}")
    metrics = service.metrics()
    console.print(f"weather calls {metrics['weather_api_calls']}, embeddings {metrics['embedding_calls']}, hit rate {metrics['hit_rate']}")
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
uv run python check_service_paths.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
miss        3261.6 ms  What is the weather today in Buenos Aires?
semantic       9.1 ms  How is the weather in Buenos Aires today?
exact          0.3 ms  How is the weather in Buenos Aires today?
weather calls 1, embeddings 2, hit rate 0.6667
```

</details>

A miss (which also loads the model), a semantic hit, an exact hit: one weather call and two embeddings for three answers. Your latencies differ.

## Check

The lab now has eight modules:

```bash
ls "$GENAI_LAB"/*.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
cache_me_if_you_can_genai_lab/cache.py
cache_me_if_you_can_genai_lab/__init__.py
cache_me_if_you_can_genai_lab/interpreter.py
cache_me_if_you_can_genai_lab/locations.py
cache_me_if_you_can_genai_lab/models.py
cache_me_if_you_can_genai_lab/normalizer.py
cache_me_if_you_can_genai_lab/service.py
cache_me_if_you_can_genai_lab/weather.py
```

</details>

## Why it works

Each path is only tried when the cheaper one failed, and each step reuses what the previous one computed: the miss stores the vector the semantic probe already made, so a question is embedded at most once. The counters make the savings measurable (`avoided_weather_api_calls`, `avoided_embedding_calls`). Treating every cache error as a miss keeps Valkey off the critical path: if it is unreachable, answers are slower but still correct.

## Next

[5. Expose the API](../5-expose-the-api/)
