---
title: 5. Expose the API
sidebar:
  order: 1450
---

## Outcome

You can add the Flask API and the entry point to your lab, start your own service, and check its health.

**Time:** 8 minutes

## Real-life use case

The assistant's chat front end calls one HTTP endpoint. The API builds the object graph once from the environment (Valkey clients, caches, Open-Meteo clients, model) and reports health and metrics for operations.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/expose-the-api" title="create_service_from_environment wires the caches, the Open-Meteo clients and the model into the service behind Flask" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/expose-the-api">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    env[[".env<br/>private, 0600"]]
    app["Flask app<br/>port 5001"]
    vk[("Valkey Bundle<br/>3 cache layers")]
    meteo(["Open-Meteo<br/>geocoding, forecast"])
    env -->|"settings"| app
    app -->|"GLIDE"| vk
    app -->|"HTTPS"| meteo
```

</details>

## Do it

1. In the project folder with `GENAI_LAB` set, add the API. `app.py`:

| Part | What it does |
| --- | --- |
| `create_service_from_environment()` | builds the forecast and geocoding caches, the Open-Meteo clients, the resolver, the embedder and the answer cache |
| `POST /weather` | `{"prompt", "units"}` in; the sentence, cache type, latency and metrics out, with `X-GenAI-Cache-*` headers |
| `GET /health`, `GET /metrics` | what is configured; the counters |
| `DELETE /cache` | clears the answer cache, only with `GENAI_WEATHER_CACHE_ALLOW_CLEAR=true` |
| error handlers | a bad prompt or unknown city is a 400; an Open-Meteo error keeps its status |

| Setting | Default | Layer |
| --- | --- | --- |
| `OPEN_METEO_GEOCODING_CACHE_TTL_SECONDS` | `86400` | places |
| `OPEN_METEO_CACHE_TTL_SECONDS` | `600` | forecasts |
| `GENAI_WEATHER_CACHE_TTL_SECONDS` | `900` | answers |
| `GENAI_WEATHER_SIMILARITY_THRESHOLD` | `0.90` | semantic gate |
| `GENAI_WEATHER_MMR_LAMBDA`, `GENAI_WEATHER_MMR_TOP_N` | `0.85`, `5` | reranking |

<details class="vk-expand"><summary>Create $GENAI_LAB/app.py · copy all lines</summary>

```bash
cat > "$GENAI_LAB/app.py" <<'PY'
"""Flask API for natural-language weather questions, answered from Open-Meteo."""

from __future__ import annotations

import os
from typing import Any

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from open_meteo_api.client import FORECAST_CACHE_KEY_PREFIX, OpenMeteoClient, OpenMeteoError
from open_meteo_api.geocoding import GEOCODING_CACHE_KEY_PREFIX, OpenMeteoGeocodingClient
from openweathermap_api.cache import ValkeyJsonCache
from timezonefinder import TimezoneFinder
from valkey_client_manager import ValkeyClientManager

from .cache import SemanticWeatherCache, SentenceTransformerEmbedder
from .locations import LocationResolver, UnknownLocationError
from .normalizer import PromptNormalizationError, PromptNormalizer
from .service import WeatherQuestionService
from .weather import OpenMeteoWeatherProvider

load_dotenv(os.environ.get("WORKSHOP_ENV_FILE", ".env"), override=False)

def _boolean(name: str, default: bool = False) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().casefold() in {"1", "true", "yes", "on"}

def _valkey_client(prefix: str, fallback_prefix: str) -> Any:
    manager = ValkeyClientManager(
        env_prefix=prefix, fallback_prefix=fallback_prefix, default_port=16379
    )
    return manager.client

def create_service_from_environment() -> WeatherQuestionService:
    response_cache = None
    if _boolean("OPEN_METEO_CACHE_ENABLED", True):
        response_cache = ValkeyJsonCache(
            _valkey_client("OPEN_METEO_CACHE", "VECTOR"),
            ttl_seconds=int(os.getenv("OPEN_METEO_CACHE_TTL_SECONDS", "600")),
            key_prefix=FORECAST_CACHE_KEY_PREFIX,
        )
    geocoding_cache = None
    if _boolean("OPEN_METEO_GEOCODING_CACHE_ENABLED", True):
        geocoding_cache = ValkeyJsonCache(
            _valkey_client("OPEN_METEO_GEOCODING_CACHE", "VECTOR"),
            ttl_seconds=int(os.getenv("OPEN_METEO_GEOCODING_CACHE_TTL_SECONDS", "86400")),
            key_prefix=GEOCODING_CACHE_KEY_PREFIX,
        )
    timeout_seconds = float(os.getenv("OPEN_METEO_TIMEOUT_SECONDS", "10"))
    geocoding_client = OpenMeteoGeocodingClient(
        base_url=os.getenv("OPEN_METEO_GEOCODING_BASE_URL", "https://geocoding-api.open-meteo.com/v1/search"),
        timeout_seconds=timeout_seconds,
        cache=geocoding_cache,
    )
    location_resolver = LocationResolver(
        geocoder=geocoding_client, timezone_finder=TimezoneFinder(in_memory=True)
    )
    weather_client = OpenMeteoClient(
        base_url=os.getenv("OPEN_METEO_BASE_URL", "https://api.open-meteo.com/v1/forecast"),
        timeout_seconds=timeout_seconds,
        cache=response_cache,
    )
    weather_provider = OpenMeteoWeatherProvider(weather_client)
    semantic_cache = None
    if _boolean("GENAI_WEATHER_CACHE_ENABLED", True):
        cache_client = _valkey_client("GENAI_WEATHER_CACHE", "VECTOR")
        embedder = SentenceTransformerEmbedder(
            os.getenv(
                "GENAI_WEATHER_EMBEDDING_MODEL",
                os.getenv("EMBEDDING_MODEL", "all-MiniLM-L6-v2"),
            )
        )
        semantic_cache = SemanticWeatherCache(
            cache_client,
            embedder,
            ttl_seconds=int(os.getenv("GENAI_WEATHER_CACHE_TTL_SECONDS", "900")),
            similarity_threshold=float(
                os.getenv("GENAI_WEATHER_SIMILARITY_THRESHOLD", "0.90")
            ),
            mmr_lambda=float(os.getenv("GENAI_WEATHER_MMR_LAMBDA", "0.85")),
            mmr_top_n=int(os.getenv("GENAI_WEATHER_MMR_TOP_N", "5")),
        )
    return WeatherQuestionService(
        PromptNormalizer(location_resolver), weather_provider, semantic_cache
    )

def create_app(
    service: WeatherQuestionService | None = None,
    *,
    allow_cache_clear: bool | None = None,
) -> Flask:
    app = Flask(__name__)
    app.json.ensure_ascii = False
    question_service = service or create_service_from_environment()
    if allow_cache_clear is None:
        allow_cache_clear = _boolean("GENAI_WEATHER_CACHE_ALLOW_CLEAR", False)

    @app.errorhandler(PromptNormalizationError)
    @app.errorhandler(UnknownLocationError)
    def handle_prompt_error(error: ValueError) -> tuple[Any, int]:
        return (jsonify({"error": str(error)}), 400)

    @app.errorhandler(OpenMeteoError)
    def handle_weather_error(error: OpenMeteoError) -> tuple[Any, int]:
        return (jsonify({"error": error.message}), error.status_code)

    @app.get("/")
    def index() -> Any:
        return jsonify(
            {
                "service": "Cache Me If You Can: GenAI Weather",
                "endpoint": "POST /weather returns a compact JSON bot-reply envelope",
                "example": {
                    "prompt": "What's the weather today in Buenos Aires?",
                    "units": "metric",
                },
                "attribution": "Weather data by Open-Meteo.com (CC BY 4.0)",
                "cache_layers": [
                    "Open-Meteo geocoding cache (Valkey JSON)",
                    "Open-Meteo forecast cache (Valkey JSON)",
                    "Interpreted answer cache (exact + semantic)",
                ],
            }
        )

    @app.get("/health")
    def health() -> Any:
        return jsonify(
            {
                "status": "ok",
                "weather_provider": "open-meteo",
                "weather_configured": question_service.weather_provider.is_configured,
                "weather_response_cache_enabled": question_service.weather_provider.response_cache_enabled,
                "interpreted_answer_cache_enabled": question_service.semantic_cache
                is not None,
                "cache_clear_allowed": allow_cache_clear,
            }
        )

    @app.post("/weather")
    def weather() -> Any:
        body = request.get_json(silent=True)
        if not isinstance(body, dict):
            return (jsonify({"error": "Request body must be a JSON object."}), 400)
        prompt = body.get("prompt")
        if not isinstance(prompt, str):
            return (jsonify({"error": "Prompt must be a string."}), 400)
        units = body.get("units", "metric")
        if not isinstance(units, str):
            return (jsonify({"error": "Units must be a string."}), 400)
        result = question_service.ask(prompt, units=units.casefold())
        response = jsonify(
            {
                "bot-reply": result["prose"],
                "latency_ms": result["latency_ms"],
                "cache": result["cache"],
                "metrics": result["metrics"],
            }
        )
        response.headers["X-GenAI-Cache-Hit"] = str(result["cache"]["hit"]).lower()
        response.headers["X-GenAI-Cache-Type"] = result["cache"]["type"]
        response.headers["X-Total-Time-Ms"] = f"{result['latency_ms']:.3f}"
        response.headers["Server-Timing"] = f"total;dur={result['latency_ms']:.3f}"
        if result["cache"]["similarity"] is not None:
            response.headers["X-Semantic-Similarity"] = str(
                result["cache"]["similarity"]
            )
        return response

    @app.get("/metrics")
    def metrics() -> Any:
        return jsonify(question_service.metrics())

    @app.delete("/cache")
    def clear_cache() -> tuple[Any, int] | Any:
        if not allow_cache_clear:
            return (
                jsonify({"error": "Interpreted answer cache clearing is disabled"}),
                403,
            )
        try:
            cleared = question_service.clear_cache()
        except RuntimeError as error:
            return (jsonify({"error": str(error)}), 503)
        return jsonify({"status": "ok", "cleared_interpreted_items": cleared})

    return app

def main() -> None:
    import logging

    from rich.console import Console
    from rich.logging import RichHandler

    logging.basicConfig(
        level=logging.INFO, handlers=[RichHandler(rich_tracebacks=True)]
    )
    Console().print("[bold]Valkey GLIDE weather workshop[/bold]")
    app = create_app()
    app.run(
        host=os.getenv("GENAI_WEATHER_API_HOST", "127.0.0.1"),
        port=int(os.getenv("GENAI_WEATHER_API_PORT", "5001")),
        debug=_boolean("FLASK_DEBUG", False),
    )

if __name__ == "__main__":
    main()
PY
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

</details>

`__main__.py` lets `python -m cache_me_if_you_can_genai_lab` start the API:

<details class="vk-expand"><summary>Create $GENAI_LAB/__main__.py · copy all lines</summary>

```bash
cat > "$GENAI_LAB/__main__.py" <<'PY'
"""Run the GenAI weather API with python -m cache_me_if_you_can_genai."""

from .app import main

main()
PY
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

</details>

2. In **terminal 1**, start your service, with cache clearing allowed for lesson 6:

```bash
cd ~/workshop/workshops/genai-weather
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

```bash
env GENAI_WEATHER_CACHE_ALLOW_CLEAR=true uv run python -m cache_me_if_you_can_genai_lab
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Valkey GLIDE weather workshop
 * Serving Flask app 'cache_me_if_you_can_genai_lab.app'
 * Debug mode: off
[11/30/26 02:30:12] INFO     INFO:werkzeug:WARNING: This is a development server. Do not use it in a   _internal.py:97
                             production deployment. Use a production WSGI server instead.
                              * Running on http://127.0.0.1:5001
                    INFO     INFO:werkzeug:Press CTRL+C to quit                                       _internal.py:97
```

</details>

Leave it running. Your timestamps differ.

3. In **terminal 2**, ask for the service description:

```bash
http --pretty=format --print=b GET http://127.0.0.1:5001/
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
    "attribution": "Weather data by Open-Meteo.com (CC BY 4.0)",
    "cache_layers": [
        "Open-Meteo geocoding cache (Valkey JSON)",
        "Open-Meteo forecast cache (Valkey JSON)",
        "Interpreted answer cache (exact + semantic)"
    ],
    "endpoint": "POST /weather returns a compact JSON bot-reply envelope",
    "example": {
        "prompt": "What's the weather today in Buenos Aires?",
        "units": "metric"
    },
    "service": "Cache Me If You Can: GenAI Weather"
}
```

</details>

## Check

Your service is up, reads Open-Meteo through its cache, and can clear its answer cache:

```bash
http --pretty=format --print=b GET http://127.0.0.1:5001/health
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
    "cache_clear_allowed": true,
    "interpreted_answer_cache_enabled": true,
    "status": "ok",
    "weather_configured": true,
    "weather_provider": "open-meteo",
    "weather_response_cache_enabled": true
}
```

</details>

## Why it works

All the wiring happens once, at start-up, from environment variables: the code does not change between a laptop, the workshop instance and production, only the `.env` does. Each cache layer has its own TTL because each kind of data ages differently: a city's coordinates for a day, a forecast for ten minutes, a sentence for fifteen. The clear endpoint is off unless you turn it on, because anyone who can reach the API could otherwise empty the cache.

## Next

[6. Run the experiment](../6-run-the-experiment/)
