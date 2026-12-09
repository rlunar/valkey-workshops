---
title: "4. Ranking and counters: sorted sets or FT.AGGREGATE"
sidebar:
  order: 2040
---

## Outcome

You can keep a live ranking in a sorted set, build the same ranking with FT.AGGREGATE, and see why the second is slower, and wrong until you raise a limit.

**Time:** 10 minutes

## Real-life use case

The home page shows the 10 most watched movies, and every watch must count at once. A ranking is the question where Search and plain structures differ most.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/19-data-modeling/ranking-and-counters" title="ZINCRBY counts a watch in dm:views and ZRANGE reads the top 10 in microseconds; FT.AGGREGATE groups every watch hash on each call" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/19-data-modeling/ranking-and-counters">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    w(["A new watch<br/>movie 603"])
    z[("dm:views<br/>ZINCRBY, ZRANGE")]
    h[("idx:dm:watch<br/>344,162 hashes")]
    top[["Top 10<br/>movie ids and counts"]]
    w -->|"ZINCRBY"| z
    w -->|"HSET"| h
    z -->|"ZRANGE"| top
    h -->|"GROUPBY"| top
```

</details>

## Do it

1. Open a console on the Workshop connection. The top 10 is the first 10 members of the sorted set, highest first:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/ranking-and-counters.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/19-data-modeling/ranking-and-counters.mp4). Recorded with rrweb on the workshop instance.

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
ZRANGE dm:views 0 9 REV WITHSCORES
```

![What ZRANGE does: The 10 most watched movies, with their counts](/static/diagrams/lessons/19-data-modeling/ranking-and-counters-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "1726"
 2) "801"
 3) "1368337"
 4) "381"
 5) "969681"
 6) "344"
 7) "70160"
 8) "275"
 9) "1423191"
10) "249"
11) "129"
12) "226"
13) "1263337"
14) "218"
15) "1058424"
16) "218"
17) "101299"
18) "218"
19) "14836"
20) "202"
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/ranking-and-counters/01.mp4" aria-label="Valkey Admin sending ZRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/ranking-and-counters/01.mp4)

</details>

2. A watch arrives: add one to its movie. `ZINCRBY` returns the new score, and the ranking is already updated:

```bash
ZINCRBY dm:views 1 603
```

![What ZINCRBY does: Movie 603 has one more watch](/static/diagrams/lessons/19-data-modeling/ranking-and-counters-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"101"
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/ranking-and-counters/02.mp4" aria-label="Valkey Admin sending ZINCRBY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZINCRBY in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/ranking-and-counters/02.mp4)

</details>

```bash
ZINCRBY dm:views -1 603
```

![What ZINCRBY does: Put it back](/static/diagrams/lessons/19-data-modeling/ranking-and-counters-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"100"
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/ranking-and-counters/03.mp4" aria-label="Valkey Admin sending ZINCRBY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZINCRBY in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/ranking-and-counters/03.mp4)

</details>

3. With Search, the same ranking is a query that groups every watch hash by movie, counts them, and sorts. First, how many watches does the index see? `LIMIT 0 0` asks for the total only:

```bash
FT.SEARCH idx:dm:watch '*' LIMIT 0 0
```

![What FT.SEARCH does: 100,000: the index holds 344,162 watches](/static/diagrams/lessons/19-data-modeling/ranking-and-counters-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 100000
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/ranking-and-counters/04.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/ranking-and-counters/04.mp4)

</details>

Lesson 1's load wrote 344,162 watches. Valkey Search fetches at most `search.max-nonvector-search-results-fetched` documents (100,000 by default) for a query without a vector, and does not say so.

```bash
FT.AGGREGATE idx:dm:watch '*' GROUPBY 1 @tmdb_id REDUCE COUNT 0 AS views SORTBY 4 @views DESC @tmdb_id DESC MAX 3
```

![What FT.AGGREGATE does: The top 3 by grouping, with the default limit](/static/diagrams/lessons/19-data-modeling/ranking-and-counters-commands/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 3
2) 1) tmdb_id
   2) "1726"
   3) views
   4) "208"
3) 1) tmdb_id
   2) "1368337"
   3) views
   4) "104"
4) 1) tmdb_id
   2) "969681"
   3) views
   4) "84"
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/ranking-and-counters/05.mp4" aria-label="Valkey Admin sending FT.AGGREGATE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.AGGREGATE in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/ranking-and-counters/05.mp4)

</details>

Compare with `ZRANGE dm:views 0 2 REV WITHSCORES`: the counts are a quarter to a third of the true ones, because the grouping saw only the first 100,000 watches. The order can differ too, and the counts differ from run to run.

4. Ask both ways at once, from a program. At the default limit the two answers differ:

<!-- source: workshops/data-modeling/compare.py functions: top_plain, top_search -->

<details class="vk-expand"><summary>compare.py: top_plain, top_search (shipped, read only)</summary>

```python showLineNumbers
async def top_plain(c):
    rows = await c.zrange_withscores(VIEWS, RangeByIndex(0, 9), reverse=True)
    return [(int(text(k)), int(v)) for k, v in rows.items()]

async def top_search(c):
    reply = await c.custom_command(["FT.AGGREGATE", WATCH_INDEX, "*", "GROUPBY", "1", "@tmdb_id", "REDUCE", "COUNT", "0", "AS", "views",
                                    "SORTBY", "4", "@views", "DESC", "@tmdb_id", "DESC", "MAX", "10"])
    return [(int(text(row[b"tmdb_id"])), int(text(row[b"views"]))) for row in reply]
```

</details>

5. Run it (three calls each):

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

This is a program; run it in the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
uv run python compare.py top --repeat 3
```

![What the program returns: With the default limit the ranking is wrong](/static/diagrams/lessons/19-data-modeling/ranking-and-counters-commands/step-06.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
The 10 most watched movies                      
┏━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━┳━━━━━━━━━┓
┃ way              ┃ answer                      ┃  p50 ms ┃  p99 ms ┃
┡━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━╇━━━━━━━━━┩
│ plain structures │ 10 items, first (1726, 801) │   0.154 │   4.101 │
│ Valkey Search    │ 10 items, first (1726, 208) │ 184.047 │ 184.559 │
└──────────────────┴─────────────────────────────┴─────────┴─────────┘
same answer: NO
  plain  [(1726, 801), (1368337, 381), (969681, 344), (70160, 275), (1423191, 249), (129, 226), (1263337, 
218), (1058424, 218), (101299, 218), (14836, 202)]
  search [(1726, 208), (1368337, 104), (969681, 84), (70160, 80), (1423191, 74), (1263337, 69), (1058424, 68),
(129, 68), (101299, 65), (131631, 60)]
Search p50 is 1,196.0 times the plain p50
```

</details>

`same answer: NO`: the sorted set holds the truth, and the grouping counted only the first 100,000 watches. Nothing in the reply says so.

</div>

</div>

6. Raise the limit so that the grouping sees every watch:

```bash
CONFIG GET search.max-nonvector-search-results-fetched
```

![What CONFIG GET does: The default](/static/diagrams/lessons/19-data-modeling/ranking-and-counters-commands/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "search.max-nonvector-search-results-fetched"
2) "100000"
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/ranking-and-counters/06.mp4" aria-label="Valkey Admin sending CONFIG GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/ranking-and-counters/06.mp4)

</details>

```bash
CONFIG SET search.max-nonvector-search-results-fetched 1000000
```

![What CONFIG SET does: A limit above the number of watches](/static/diagrams/lessons/19-data-modeling/ranking-and-counters-commands/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/ranking-and-counters/07.mp4" aria-label="Valkey Admin sending CONFIG SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/ranking-and-counters/07.mp4)

</details>

Valkey Admin asks you to confirm `CONFIG SET`: type the command to run it. This setting is global to the server; lesson 7's clean-up restores it.

```bash
FT.AGGREGATE idx:dm:watch '*' GROUPBY 1 @tmdb_id REDUCE COUNT 0 AS views SORTBY 4 @views DESC @tmdb_id DESC MAX 3
```

![What FT.AGGREGATE does: The same grouping, now over every watch](/static/diagrams/lessons/19-data-modeling/ranking-and-counters-commands/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 3
2) 1) tmdb_id
   2) "1726"
   3) views
   4) "801"
3) 1) tmdb_id
   2) "1368337"
   3) views
   4) "381"
4) 1) tmdb_id
   2) "969681"
   3) views
   4) "344"
(0.63s)
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/ranking-and-counters/08.mp4" aria-label="Valkey Admin sending FT.AGGREGATE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.AGGREGATE in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/ranking-and-counters/08.mp4)

</details>

Now the counts equal `ZRANGE dm:views 0 2 REV WITHSCORES`. It also took about 0.6 seconds, and Valkey ran nothing else for that time.

7. Compare both ways with the limit raised:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

This is a program; run it in the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
uv run python compare.py top --repeat 20
```

![What the program returns: The ranking: the sorted set is thousands of times faster](/static/diagrams/lessons/19-data-modeling/ranking-and-counters-commands/step-10.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
The 10 most watched movies                      
┏━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━━┳━━━━━━━━━┓
┃ way              ┃ answer                      ┃  p50 ms ┃  p99 ms ┃
┡━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━╇━━━━━━━━━┩
│ plain structures │ 10 items, first (1726, 801) │   0.109 │   4.194 │
│ Valkey Search    │ 10 items, first (1726, 801) │ 610.156 │ 613.151 │
└──────────────────┴─────────────────────────────┴─────────┴─────────┘
same answer: yes
Search p50 is 5,576.4 times the plain p50
```

</details>

Now the same answer from both: about 0.1 ms for the sorted set, and about 600 ms for the grouping, thousands of times as long.

</div>

</div>

```bash
CONFIG SET search.max-nonvector-search-results-fetched 100000
```

![What CONFIG SET does: Back to the default](/static/diagrams/lessons/19-data-modeling/ranking-and-counters-commands/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/ranking-and-counters/09.mp4" aria-label="Valkey Admin sending CONFIG SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/ranking-and-counters/09.mp4)

</details>

## Check

The limit is back to 100,000:

```bash
CONFIG GET search.max-nonvector-search-results-fetched
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "search.max-nonvector-search-results-fetched"
2) "100000"
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/ranking-and-counters/10.mp4" aria-label="Valkey Admin sending CONFIG GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/ranking-and-counters/10.mp4)

</details>

## Why it works

A sorted set is a ranking that is always up to date: `ZINCRBY` is O(log N) and a range of the top is O(log N + 10). `FT.AGGREGATE` computes the ranking again from the watches on every call, so its cost grows with the number of watches (about 600 ms for 344,162), and while it runs the server's single thread does nothing else. It is also limited: counts over more documents than the fetch limit are silently wrong. Use a sorted set for counters and rankings you ask often; use `FT.AGGREGATE` for the report nobody asks twice, with the limit raised on purpose.

## Next

[5. When you need Search: filters, text and vectors](../5-filters-text-and-vectors/)
