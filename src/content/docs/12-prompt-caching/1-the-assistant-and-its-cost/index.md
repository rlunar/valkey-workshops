---
title: 1. The assistant and what each answer costs
sidebar:
  order: 1310
---

## Outcome

You can run the weather assistant with no cache, ask it the same question twice, and read what each answer cost.

**Time:** 8 minutes

## Real-life use case

A travel app's assistant answers "What is the weather today in Buenos Aires?" thousands of times a day. Without a cache, every answer calls the weather service again and repeats the same work, although the answer only changes every few minutes. This module adds a cache for repeated questions; [Semantic caching](../../13-semantic-caching/) extends it to questions worded differently.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/the-assistant-and-its-cost" title="A question goes to the weather service, which normalizes it, calls Open-Meteo and writes the answer, every time" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/the-assistant-and-its-cost">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    user(["Question<br/>HTTP POST /weather"])
    svc["Weather service<br/>Flask, port 5001"]
    meteo(["Open-Meteo<br/>forecast API"])
    prose["Interpreter<br/>records to prose"]
    user -->|"prompt"| svc
    svc -->|"forecast"| meteo
    svc -->|"records"| prose
```

</details>

## Do it

The assistant is a small Flask service in `~/workshop/workshops/genai-weather`. It reads weather from [Open-Meteo](https://open-meteo.com), which needs no API key. Its free API is for non-commercial use, and the data is licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): weather data by Open-Meteo.com. The package `cache_me_if_you_can_genai` is the finished reference; from lesson 2 on you build the same code in a package of your own.

1. Open a terminal (**Terminal** → **New Terminal** in code-server) and go to the project. This is **terminal 1**:

```bash
cd ~/workshop/workshops/genai-weather
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

2. Install the locked dependencies (Python 3.13, Flask, Valkey GLIDE, sentence-transformers):

```bash
uv sync --locked
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Resolved 87 packages in 0.70ms
```

</details>

The instance installed them already, so uv only checks them. On the instance, uv may also print `Uninstalled 1 package` and `Installed 1 package` (an NVIDIA library of PyTorch) on this and every `uv run`; it is harmless, and the expected outputs in this module leave those lines out.

3. Create the private settings file. `setup_env.py`:

| Function | What it does |
| --- | --- |
| `main()` | copies `.env.example` to `.env` (or `WORKSHOP_ENV_FILE`), sets mode `0600`, and fills in `VALKEY_PASSWORD` if it is empty |
| `provisioned_password(destination)` | finds the instance's password in a `.valkey.env` beside the file, above it, or in `~/workshop` |

It never prints the password; only when it finds none does it generate a random one, for a local Compose server.

<!-- source: workshops/genai-weather/setup_env.py -->

<details class="vk-expand"><summary>Complete file: setup_env.py</summary>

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

4. Start the service with both caches turned off:

```bash
env OPEN_METEO_CACHE_ENABLED=false GENAI_WEATHER_CACHE_ENABLED=false uv run python -m cache_me_if_you_can_genai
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

Leave it running. Your timestamps differ, and Rich wraps the log to the width of your terminal.

5. Open **terminal 2** (**Terminal** → **New Terminal**) and ask a question. HTTPie (`http`) sends the two fields as JSON:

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
    "latency_ms": 56.14,
    "metrics": {
        "avoided_embedding_calls": 0,
        "avoided_interpretation_calls": 0,
        "avoided_model_calls": 0,
        "avoided_weather_api_calls": 0,
        "cache_errors": 0,
        "cache_hits": 0,
        "embedding_calls": 0,
        "exact_hits": 0,
        "hit_rate": 0.0,
        "interpretation_calls": 1,
        "misses": 1,
        "model_calls": 0,
        "requests": 1,
        "semantic_hits": 0,
        "weather_api_calls": 1
    }
}
```

</details>

The answer is about the weather now, so yours differs. `latency_ms` is the time the service spent: mostly the round trip to Open-Meteo.

6. Ask exactly the same question again:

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
    "latency_ms": 16.315,
    "metrics": {
        "avoided_embedding_calls": 0,
        "avoided_interpretation_calls": 0,
        "avoided_model_calls": 0,
        "avoided_weather_api_calls": 0,
        "cache_errors": 0,
        "cache_hits": 0,
        "embedding_calls": 0,
        "exact_hits": 0,
        "hit_rate": 0.0,
        "interpretation_calls": 2,
        "misses": 2,
        "model_calls": 0,
        "requests": 2,
        "semantic_hits": 0,
        "weather_api_calls": 2
    }
}
```

</details>

The same work again: another call to Open-Meteo and another interpretation. The latency depends on the network; the second call often reuses the connection and is a little faster.

## Check

The service counts what it did. Two requests cost two weather calls and two interpretations, and nothing was reused:

```bash
http --pretty=format --print=b GET http://127.0.0.1:5001/metrics
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{
    "avoided_embedding_calls": 0,
    "avoided_interpretation_calls": 0,
    "avoided_model_calls": 0,
    "avoided_weather_api_calls": 0,
    "cache_errors": 0,
    "cache_hits": 0,
    "embedding_calls": 0,
    "exact_hits": 0,
    "hit_rate": 0.0,
    "interpretation_calls": 2,
    "misses": 2,
    "model_calls": 0,
    "requests": 2,
    "semantic_hits": 0,
    "weather_api_calls": 2
}
```

</details>

## Why it works

Nothing in this service remembers an answer, so its cost grows with the number of questions, not with the number of different questions. In this assistant the work is a weather call and a deterministic sentence; in an assistant built on a large language model it is a model call, which costs far more. Either way, a question asked again within a few minutes deserves the answer already computed. To reuse it safely the service must know when two questions are the same: same city, same time window, same units. Lessons 2 and 3 build that. Stop the service with **Ctrl+C** in terminal 1.

## Next

[2. Model a weather question](../2-model-the-question/)
