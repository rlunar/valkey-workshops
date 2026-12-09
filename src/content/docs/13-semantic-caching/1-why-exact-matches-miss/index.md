---
title: 1. Why exact matches miss
sidebar:
  order: 1410
---

## Outcome

You can show that two wordings of one question get two different exact-cache keys, and that their embeddings are almost the same.

**Time:** 8 minutes

## Real-life use case

People rarely ask the same question the same way. "What is the weather today in Buenos Aires?" and "How is the weather in Buenos Aires today?" want the same answer, but the exact cache of [Prompt caching](../../12-prompt-caching/) keys on the wording, so the second one pays for the forecast and the interpretation again. A semantic cache compares meanings instead.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/why-exact-matches-miss" title="Two wordings normalize to two strings with different SHA-256 digests, but their embedding vectors are close" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/13-semantic-caching/why-exact-matches-miss">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    a(["Wording A<br/>what is … today"])
    b(["Wording B<br/>how is … today"])
    hash["SHA-256<br/>two keys"]
    model["Embedding model<br/>all-MiniLM-L6-v2"]
    cos[["Cosine similarity<br/>about 0.94"]]
    a -->|"bf947a10…"| hash
    b -->|"137f06ba…"| hash
    a -->|"384 floats"| model
    b -->|"384 floats"| model
    model -->|"compare"| cos
```

</details>

## Do it

This module extends the weather lab of [Prompt caching](../../12-prompt-caching/), lessons 2 to 5: the package `cache_me_if_you_can_genai_lab` in `~/workshop/workshops/genai-weather`. Embeddings are explained in [Valkey Search](../../03-valkey-search/), lesson 6.

1. In a terminal, go to the project and name the lab package:

```bash
cd ~/workshop/workshops/genai-weather
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

```bash
export GENAI_LAB=cache_me_if_you_can_genai_lab
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

2. Only if you did not build the lab in module 12, copy its seven files from the reference package now:

```bash
mkdir -p "$GENAI_LAB"
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

```bash
cp cache_me_if_you_can_genai/{__init__,models,locations,normalizer,weather,interpreter,cache}.py "$GENAI_LAB"/
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

The files are the same as the ones module 12 has you write.

3. The embedder is in the `cache.py` you wrote. `SentenceTransformerEmbedder` loads the model on first use and returns a `FLOAT32` vector:

```python
def embed(self, text: str) -> np.ndarray:
    vector = self._load().encode(text, convert_to_numpy=True)    # all-MiniLM-L6-v2: 384 numbers
    return np.asarray(vector, dtype=np.float32).reshape(-1)     # FLOAT32, as Valkey Search stores it
```

Cosine similarity compares two vectors by their angle: 1 for the same direction, 0 for unrelated.

Create a check that compares the two wordings both ways, with the fixed clock of module 12:

<details class="vk-expand"><summary>Create check_prompt_similarity.py · copy all lines</summary>

```bash
cat > check_prompt_similarity.py <<'PY'
import hashlib
from datetime import datetime, timezone

import numpy as np
from rich.console import Console

from cache_me_if_you_can_genai_lab.cache import SentenceTransformerEmbedder
from cache_me_if_you_can_genai_lab.normalizer import PromptNormalizer

console = Console()
normalizer = PromptNormalizer(clock=lambda: datetime(2026, 9, 22, 12, 0, tzinfo=timezone.utc))
first = normalizer.normalize("What is the weather today in Buenos Aires?").normalized_prompt
second = normalizer.normalize("How is the weather in Buenos Aires today?").normalized_prompt
for prompt in (first, second):
    console.print(f"{hashlib.sha256(prompt.encode()).hexdigest()[:12]}  {prompt}")

embedder = SentenceTransformerEmbedder()
left, right = embedder.embed(first), embedder.embed(second)
similarity = float(np.dot(left, right) / (np.linalg.norm(left) * np.linalg.norm(right)))
console.print(f"dimensions={left.size} similarity={similarity:.4f}")
PY
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

</details>

4. Run it. The first run loads the model, which takes a few seconds:

```bash
uv run python check_prompt_similarity.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
bf947a10a49b  what is the weather date:2026-09-22 in location:buenos-aires-ar units:metric
137f06ba5341  how is the weather in location:buenos-aires-ar date:2026-09-22 units:metric
dimensions=384 similarity=0.9404
```

</details>

Two digests, so two exact-cache keys; a cosine similarity of approximately `0.94`. The model also prints a progress bar (`Loading weights`), a warning about unauthenticated requests to the Hugging Face Hub, and a `FutureWarning` about a renamed method; all are harmless, and the expected outputs in this module leave them out.

## Check

The model's vectors have 384 dimensions; that is the `DIM` of the index in lesson 2:

```bash
uv run python -c 'import cache_me_if_you_can_genai_lab.cache as c; print(c.SentenceTransformerEmbedder().dimension)'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
384
```

</details>

## Why it works

A digest changes completely when one character changes, which is what an exact key needs and why it cannot see that two questions mean the same. An embedding model maps text to a point in a 384-dimensional space where texts with similar meaning lie close together, so "what is" and "how is" land near each other. Comparing vectors finds reusable answers the exact cache misses, at the price of running the model for every question that misses the exact cache, and of deciding how close is close enough (lesson 3).

## Next

[2. Build the semantic cache](../2-build-the-semantic-cache/)
