---
title: 5. Ties and fairness
sidebar:
  order: 850
---

## Outcome

You can see how a sorted set orders equal scores, and encode a tie-break in the score so that whoever got there first ranks higher.

**Time:** 8 minutes

## Real-life use case

Hundreds of settlements share a population at any moment. Ordering them alphabetically, as a sorted set does by default, is arbitrary; a fair board ranks first the player who reached the score first.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/ties-and-fairness" title="Equal scores sort by member name; adding a fraction that shrinks with time puts the earlier player first" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/ties-and-fairness">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    pop[["Population 120<br/>integer part"]]
    time[["Reached at t<br/>world seconds"]]
    score[("120.999999<br/>earlier = larger")]
    pop -->|"+"| score
    time -->|"1 − t/10⁷"| score
```

</details>

## Do it

1. Open a console on the Workshop connection. Give three players the same score:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/ties-and-fairness.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/07-leaderboards/ties-and-fairness.mp4). Recorded with rrweb on the workshop instance.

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
ZADD game:{h1}:ties 120 ana 120 zoe 120 max
```

![What ZADD does: Three players at 120](/static/diagrams/lessons/07-leaderboards/ties-and-fairness-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/ties-and-fairness/01.mp4" aria-label="Valkey Admin sending ZADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/ties-and-fairness/01.mp4)

</details>

```bash
ZRANGE game:{h1}:ties 0 -1 REV
```

![What ZRANGE does: Equal scores sort by member, reversed: zoe, max, ana](/static/diagrams/lessons/07-leaderboards/ties-and-fairness-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "zoe"
2) "max"
3) "ana"
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/ties-and-fairness/02.mp4" aria-label="Valkey Admin sending ZRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/ties-and-fairness/02.mp4)

</details>

At equal scores a sorted set orders members byte by byte, and `REV` reverses that too. Nobody earned that order.

2. Encode the time instead. `encode` in `harvest/board.py` adds a fraction below 1 that is larger for whoever reached the population first:

```python
TIE_SCALE = 1e7  # world seconds; the fraction stays below 1 for 115 days

def encode(population: int, reached_at: float) -> float:
    return population + (1 - reached_at / TIE_SCALE)

def decode(score: float) -> int:
    return math.floor(score)  # the population
```

Say max reached 120 at 50 s, ana at 300 s and zoe at 900 s:

```bash
ZADD game:{h1}:ties 120.999995 max 120.99997 ana 120.99991 zoe
```

![What ZADD does: The same population, a time-based fraction](/static/diagrams/lessons/07-leaderboards/ties-and-fairness-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/ties-and-fairness/03.mp4" aria-label="Valkey Admin sending ZADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/ties-and-fairness/03.mp4)

</details>

```bash
ZRANGE game:{h1}:ties 0 -1 REV
```

![What ZRANGE does: Now the earliest is first: max, ana, zoe](/static/diagrams/lessons/07-leaderboards/ties-and-fairness-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "max"
2) "ana"
3) "zoe"
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/ties-and-fairness/04.mp4" aria-label="Valkey Admin sending ZRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/ties-and-fairness/04.mp4)

</details>

```bash
ZCOUNT game:{h1}:ties 120 (121
```

![What ZCOUNT does: Counting by population still works: all three are in [120, 121)](/static/diagrams/lessons/07-leaderboards/ties-and-fairness-commands/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/ties-and-fairness/05.mp4" aria-label="Valkey Admin sending ZCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/ties-and-fairness/05.mp4)

</details>

3. The live board uses the same encoding. A score with the time in it:

```bash
ZSCORE game:{h1}:board bot:0001
```

![What ZSCORE does: A population plus its tie-break](/static/diagrams/lessons/07-leaderboards/ties-and-fairness-commands/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"25.99999765"
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/ties-and-fairness/06.mp4" aria-label="Valkey Admin sending ZSCORE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZSCORE in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/ties-and-fairness/06.mp4)

</details>

The digits after the point shrink as the game goes on; the integer part is the population.

## Check

The first place goes to whoever reached 120 first:

```bash
ZRANGE game:{h1}:ties 0 0 REV
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "max"
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/ties-and-fairness/07.mp4" aria-label="Valkey Admin sending ZRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/ties-and-fairness/07.mp4)

</details>

## Why it works

A sorted set has one ordering key, the score, and breaks ties by member name. Putting the tie-break inside the score keeps every read a single range, with no second sort in the application. A double has 53 bits of precision (about 15 significant digits), enough for populations into the millions and a time resolution of a tenth of a second over 115 days; a game that needs more stores rank-relevant integers, for example population × 10⁹ + (10⁹ − seconds), which is exact up to 2⁵³.

## Next

[6. Live updates with Pub/Sub](../6-live-updates/)
