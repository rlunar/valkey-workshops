---
title: "3. Choose a threshold: false hits and misses"
sidebar:
  order: 1430
---

## Outcome

You can measure how similar real rewordings are, see which ones a threshold accepts, and explain why the constraints must still decide.

**Time:** 9 minutes

## Real-life use case

A semantic cache that is too strict misses rewordings and saves nothing; one that is too loose gives a user tomorrow's forecast for today, or another city's. Teams pick the threshold from their own questions, and never let similarity alone decide.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/choose-a-threshold" title="Rewordings score above 0.90 and are reused; tomorrow, another city and other units are refused by the constraints" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/choose-a-threshold">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    cand[["Candidate<br/>from the index"]]
    sim["Similarity ≥ 0.90?<br/>false hits vs misses"]
    con["Same constraints?<br/>city, window, units"]
    hit(["Reuse<br/>semantic hit"])
    cand -->|"cosine"| sim
    cand -->|"fields"| con
    sim -->|"yes"| hit
    con -->|"yes"| hit
```

</details>

## Do it

1. In the project folder with `GENAI_LAB` set: the service's threshold is `GENAI_WEATHER_SIMILARITY_THRESHOLD`, `0.90` by default (in `.env`). A **false hit** reuses an answer for a question it does not answer; a **miss** recomputes an answer the cache had. The threshold moves one against the other; the constraints of [Prompt caching](../../12-prompt-caching/2-model-the-question/) remove the dangerous false hits whatever the threshold.

Create a check that scores six questions against one cached question, as the cache's gate does. An optional argument sets the threshold:

<details class="vk-expand"><summary>Create check_thresholds.py · copy all lines</summary>

```bash
cat > check_thresholds.py <<'PY'
import sys
from datetime import datetime, timezone

import numpy as np
from rich.console import Console

from cache_me_if_you_can_genai_lab.cache import SentenceTransformerEmbedder
from cache_me_if_you_can_genai_lab.normalizer import PromptNormalizer

console = Console()
threshold = float(sys.argv[1]) if len(sys.argv) > 1 else 0.90  # the service's default
normalizer = PromptNormalizer(clock=lambda: datetime(2026, 9, 22, 12, 0, tzinfo=timezone.utc))
embedder = SentenceTransformerEmbedder()
cached = normalizer.normalize("What is the weather today in Buenos Aires?")
cached_vector = embedder.embed(cached.normalized_prompt)
console.print(f"cached: {cached.original_prompt} (threshold {threshold})")
for prompt, units in (
    ("How is the weather in Buenos Aires today?", "metric"),
    ("Buenos Aires weather today?", "metric"),
    ("Is it going to rain today in Buenos Aires?", "metric"),
    ("What is the weather tomorrow in Buenos Aires?", "metric"),
    ("What is the weather today in New York City?", "metric"),
    ("What is the weather today in Buenos Aires?", "imperial"),
):
    intent = normalizer.normalize(prompt, units=units)
    vector = embedder.embed(intent.normalized_prompt)
    similarity = float(np.dot(vector, cached_vector) / (np.linalg.norm(vector) * np.linalg.norm(cached_vector)))
    same = intent.constraints == cached.constraints
    decision = "reuse" if similarity >= threshold and same else ("miss: other constraints" if not same else "miss: below threshold")
    console.print(f"{similarity:.4f}  {prompt} ({units}) -> {decision}")
PY
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

</details>

2. Run it with the default threshold:

```bash
uv run python check_thresholds.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
cached: What is the weather today in Buenos Aires? (threshold 0.9)
0.9404  How is the weather in Buenos Aires today? (metric) -> reuse
0.9629  Buenos Aires weather today? (metric) -> reuse
0.8607  Is it going to rain today in Buenos Aires? (metric) -> miss: below threshold
0.9945  What is the weather tomorrow in Buenos Aires? (metric) -> miss: other constraints
0.7877  What is the weather today in New York City? (metric) -> miss: other constraints
0.9611  What is the weather today in Buenos Aires? (imperial) -> miss: other constraints
```

</details>

The rewordings score high and are reused. "Tomorrow", New York City and imperial units score high too, because most of the words are the same, and only the constraints refuse them.

## Check

Lower the threshold to 0.80: more rewordings pass the first gate, and the constraints still refuse the other day, city and units:

```bash
uv run python check_thresholds.py 0.80
```

<details class="vk-expand"><summary>Expected output</summary>

```text
cached: What is the weather today in Buenos Aires? (threshold 0.8)
0.9404  How is the weather in Buenos Aires today? (metric) -> reuse
0.9629  Buenos Aires weather today? (metric) -> reuse
0.8607  Is it going to rain today in Buenos Aires? (metric) -> reuse
0.9945  What is the weather tomorrow in Buenos Aires? (metric) -> miss: other constraints
0.7877  What is the weather today in New York City? (metric) -> miss: other constraints
0.9611  What is the weather today in Buenos Aires? (imperial) -> miss: other constraints
```

</details>

## Why it works

Embeddings measure how alike two texts are, not whether one answers the other: "today" and "tomorrow" differ by one word and score close to 1. That is why the cache compares the structured constraints first and uses the vector only among questions that ask for the same thing. Within those, the threshold is a business choice: measure your users' real rewordings, start high (0.90 here, 0.88 for the FAQ in lesson 7), and lower it while the false-hit rate stays acceptable. Some caches also write the constraints into the search query as `TAG` filters, so the index only returns compatible candidates; this one indexes the tags and checks them in code.

## Next

[4. Orchestrate the service](../4-orchestrate-the-service/)
