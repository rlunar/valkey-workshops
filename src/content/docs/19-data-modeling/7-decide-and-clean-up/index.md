---
title: 7. Decide, then clean up
sidebar:
  order: 2070
---

## Outcome

You can choose between a plain structure and Valkey Search for a question, from its shape, its rate and its freshness, and remove everything the module created.

**Time:** 8 minutes

## Real-life use case

A new feature brings new questions. The team needs a rule of thumb, tried on a few real questions, that takes a minute and not a design meeting.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/19-data-modeling/decide-and-clean-up" title="A decision guide: a question that names a record, a member or a rank uses a key, a set or a sorted set; filters, words and meaning use Search" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/19-data-modeling/decide-and-clean-up">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    q(["A question<br/>rate, shape, freshness"])
    s[("A key, set, zset<br/>fixed and frequent")]
    i[("A Search index<br/>open-ended")]
    ans[["Answer<br/>measure it"]]
    q -->|"names it"| s
    q -->|"combines"| i
    s -->|"microseconds"| ans
    i -->|"milliseconds"| ans
```

</details>

## Do it

The guide, from the six questions:

| The question | Use | Why | Measured here (p50) |
| --- | --- | --- | --- |
| names a record: a movie, a session, a user | hash, by key | the key is the address | key 0.07 ms, Search 0.11 ms |
| is it in? | set, `SISMEMBER` | constant time | set 0.09 ms, Search 0.12 ms |
| both, or either, of a few tags | sets, if fixed; TAG fields, if not | a stored set per combination, or a query | sets 0.14 ms, Search 0.45 ms |
| a live count, a top N | sorted set, `ZINCRBY`, `ZRANGE` | kept up to date as you write | sorted set 0.1 ms, FT.AGGREGATE 600 ms |
| several ranges, a sort | Search, `FT.SEARCH` | no structure for each combination | Search 0.3 ms, sets and a loop 3.0 ms |
| words, prefixes, meaning | Search, text and vector fields | no plain structure does it | Search 0.3 to 1 ms |

Two limits to know before relying on Search for counts: queries without a vector see at most `search.max-nonvector-search-results-fetched` documents (100,000 by default) and say nothing when they stop; and `FT.AGGREGATE` over a large index blocks the server for as long as it runs.

1. Try the guide on five new questions. Which of the two ways answers each, and with what?

2. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/decide-and-clean-up.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/19-data-modeling/decide-and-clean-up.mp4). Recorded with rrweb on the workshop instance.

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
ZCOUNT dm:years 1999 1999
```

![What ZCOUNT does: How many movies came out in 1999? A range count of one year](/static/diagrams/lessons/19-data-modeling/decide-and-clean-up-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 126
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/decide-and-clean-up/01.mp4" aria-label="Valkey Admin sending ZCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/decide-and-clean-up/01.mp4)

</details>

```bash
ZCOUNT dm:ratings 8.5 +inf
```

![What ZCOUNT does: How many are rated 8.5 or more? Another range count](/static/diagrams/lessons/19-data-modeling/decide-and-clean-up-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 26
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/decide-and-clean-up/02.mp4" aria-label="Valkey Admin sending ZCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/decide-and-clean-up/02.mp4)

</details>

```bash
ZREVRANK dm:views 603
```

![What ZREVRANK does: Where does The Matrix rank by watches? Its rank in the sorted set](/static/diagrams/lessons/19-data-modeling/decide-and-clean-up-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 215
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/decide-and-clean-up/03.mp4" aria-label="Valkey Admin sending ZREVRANK and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZREVRANK in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/decide-and-clean-up/03.mp4)

</details>

```bash
SISMEMBER dm:genre:Drama 603
```

![What SISMEMBER does: Is The Matrix a Drama? Membership of a set](/static/diagrams/lessons/19-data-modeling/decide-and-clean-up-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/decide-and-clean-up/04.mp4" aria-label="Valkey Admin sending SISMEMBER and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SISMEMBER in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/decide-and-clean-up/04.mp4)

</details>

```bash
FT.SEARCH idx:dm:movies '@overview:zombie @genres_tags:{Horror}' LIMIT 0 0
```

![What FT.SEARCH does: How many horror movies mention zombies? Words and a tag: Search](/static/diagrams/lessons/19-data-modeling/decide-and-clean-up-commands/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 56
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/decide-and-clean-up/05.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/decide-and-clean-up/05.mp4)

</details>

3. The first four are one command each because their structures exist. The fifth has none: a words question has no plain structure. Now remove what the module created: the two indexes, every `dm:` key, and the fetch limit if you changed it:

<!-- source: workshops/data-modeling/cleanup.py -->

<details class="vk-expand"><summary>Complete file: cleanup.py (shipped, read only)</summary>

```python showLineNumbers
"""Remove everything this module created on the Valkey Bundle, and restore the setting it changed.

  uv run python cleanup.py

  FT.DROPINDEX idx:dm:movies, idx:dm:watch      the two indexes
  UNLINK every dm:* key                         SCAN in batches of 1,000
  search.max-nonvector-search-results-fetched   back to its default, 100000 (lesson 4 raises it)
"""

from __future__ import annotations

import asyncio

from common import MOVIES_INDEX, PREFIX, WATCH_INDEX, connect, console, text

FETCH_LIMIT = "search.max-nonvector-search-results-fetched"
FETCH_DEFAULT = "100000"

async def main() -> None:
    client = await connect("dm-cleanup", timeout_ms=120_000)
    existing = {text(name) for name in await client.custom_command(["FT._LIST"])}
    for index in (MOVIES_INDEX, WATCH_INDEX):
        if index in existing:
            await client.custom_command(["FT.DROPINDEX", index])
            console.print(f"dropped {index}")
    deleted, cursor = 0, "0"
    while True:
        cursor, keys = await client.custom_command(["SCAN", cursor, "MATCH", f"{PREFIX}*", "COUNT", "1000"])
        if keys:
            deleted += await client.unlink(list(keys))
        cursor = text(cursor)
        if cursor == "0":
            break
    console.print(f"deleted {deleted:,} {PREFIX}* keys")
    await client.custom_command(["CONFIG", "SET", FETCH_LIMIT, FETCH_DEFAULT])
    console.print(f"restored {FETCH_LIMIT} {FETCH_DEFAULT}")
    await client.close()

if __name__ == "__main__":
    asyncio.run(main())
```

</details>

4. Run it:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

This is a program; run it in the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
uv run python cleanup.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
dropped idx:dm:movies
dropped idx:dm:watch
deleted 374,033 dm:* keys
restored search.max-nonvector-search-results-fetched 100000
```

</details>

</div>

</div>

5. Open a console on the Workshop connection for the check.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/decide-and-clean-up.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/19-data-modeling/decide-and-clean-up.mp4). Recorded with rrweb on the workshop instance.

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

## Check

No `dm:` key is left:

```bash
SCAN 0 MATCH dm:* COUNT 10000
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) (empty array)
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/decide-and-clean-up/06.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/decide-and-clean-up/06.mp4)

</details>

## Why it works

The guide is a way to ask the right questions first, not a rule: how often, what shape, how fresh, how many combinations. Measure with your data the way this module did: the same question both ways, the answers compared, the time and the memory and the writes added up. A structure you keep is a promise to maintain it; an index is a promise to pay for its memory. Make the promise your questions need.

## Next

You have finished the data modeling module. Pick another module from the workshop home page.
