---
title: 10. Aggregations and the result cap
sidebar:
  order: 400
---

## Outcome

You can group and count documents with FT.AGGREGATE, recognize when the 100,000-document cap cut the answer, and choose a counter instead.

**Time:** 9 minutes

## Real-life use case

Product teams ask catalog-wide questions: which genres get the best ratings, what is trending this month. `FT.AGGREGATE` answers them from the documents, but a question over millions of documents is a batch job, not a page view.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/aggregations-and-the-result-cap" title="FT.AGGREGATE groups the matching watch documents and reduces each group; queries without vectors fetch at most 100,000 documents" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/aggregations-and-the-result-cap">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["FT.AGGREGATE idx:watch '@rating:[5 5]' GROUPBY 1 @primary_genre REDUCE COUNT 0 AS watches SORTBY 2 @watches DESC LIMIT 0 3<br/>→ 3 rows"]
    s2["FT.SEARCH idx:watch '@rating:[5 5]' LIMIT 0 0<br/>→ 100,000 matches"]
    s3["CONFIG GET search.max-nonvector-search-results-fetched<br/>→ 1) 'search.max-nonvector-search-results…"]
    s4["CONFIG SET search.max-nonvector-search-results-fetched 10000000<br/>→ OK"]
    s5["FT.SEARCH idx:watch '@rating:[5 5]' LIMIT 0 0<br/>→ 328,042 matches"]
    s6["FT.AGGREGATE idx:watch '@rating:[5 5]' GROUPBY 1 @primary_genre REDUCE COUNT 0 AS watches SORTBY 2 @watches DESC LIMIT 0 3<br/>→ 3 rows"]
    s7["FT.AGGREGATE idx:watch '@rating:[5 5]' GROUPBY 1 @genres_tags REDUCE COUNT 0 AS watches SORTBY 2 @watches DESC LIMIT 0 4<br/>→ 4 rows"]
    s8["ZRANGE movies:watch_count 0 4 REV WITHSCORES<br/>→ 5 items"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
    s6 --> s7
    s7 --> s8
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/aggregations-and-the-result-cap-sequence" title="While one FT.AGGREGATE reads millions of documents, a PING from another client waits" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/aggregations-and-the-result-cap-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant report as Report
    participant valkey as Valkey
    participant page as Home page
    Note left of report: t = 0 s
    report->>valkey: FT.AGGREGATE idx:watch * GROUPBY …
    Note over valkey: reading every document
    Note left of report: t = 1 s
    page->>valkey: PING
    Note left of report: t = 11 s
    valkey->>report: groups
    Note left of report: t = 11 s
    valkey->>page: PONG
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap.mp4). Recorded with rrweb on the workshop instance.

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

Paste one command at a time at the prompt. Keep this terminal open and run `uv` commands in a second one (**Terminal** → **New Terminal** in code-server).

</div>

</div>

2. Group the 5-star watches by genre. `FT.AGGREGATE` reads the matching documents and runs a pipeline over them, like `SELECT … GROUP BY` in SQL:

```text
FT.AGGREGATE idx:watch "@rating:[5 5]"   # the 5-star watches
  GROUPBY 1 @primary_genre               # one row per genre
  REDUCE COUNT 0 AS watches              # rows in each group
  SORTBY 2 @watches DESC LIMIT 0 3       # the three largest groups
```

Other reducers are `SUM`, `AVG`, `MIN`, `MAX`, `COUNT_DISTINCT` and `TOLIST`; `APPLY` and `FILTER` compute and drop fields.

```bash
FT.AGGREGATE idx:watch "@rating:[5 5]" GROUPBY 1 @primary_genre REDUCE COUNT 0 AS watches SORTBY 2 @watches DESC LIMIT 0 3
```

![What FT.AGGREGATE does: Drama leads, but these counts come from only part of the 5-star watches](/static/diagrams/lessons/03-valkey-search/aggregations-and-the-result-cap/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 3
2) 1) primary_genre
   2) "Drama"
   3) watches
   4) "22135"
3) 1) primary_genre
   2) "Animation"
   3) watches
   4) "13683"
4) 1) primary_genre
   2) "Comedy"
   3) watches
   4) "12496"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap/01.mp4" aria-label="Valkey Admin sending FT.AGGREGATE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.AGGREGATE in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap/01.mp4)

[Watch FT.AGGREGATE in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/aggregations-and-the-result-cap&step=1)

</details>

3. Count the 5-star watches:

```bash
FT.SEARCH idx:watch "@rating:[5 5]" LIMIT 0 0
```

![What FT.SEARCH does: Exactly 100,000: a round number is a cap, not a count](/static/diagrams/lessons/03-valkey-search/aggregations-and-the-result-cap/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 100000
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap/02.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap/02.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/aggregations-and-the-result-cap&step=2)

</details>

```bash
CONFIG GET search.max-nonvector-search-results-fetched
```

![What CONFIG GET does: Queries without a vector clause fetch at most 100,000 documents](/static/diagrams/lessons/03-valkey-search/aggregations-and-the-result-cap/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "search.max-nonvector-search-results-fetched"
2) "100000"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap/03.mp4" aria-label="Valkey Admin sending CONFIG GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap/03.mp4)

[Watch CONFIG GET in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/aggregations-and-the-result-cap&step=3)

</details>

Past the cap, `FT.SEARCH` reports 100,000 as the total and `FT.AGGREGATE` groups only the first 100,000 matches, with no error and no warning. Which 100,000 depends on internal order, so your counts can differ from the ones shown.

4. Raise the cap and ask again:

```bash
CONFIG SET search.max-nonvector-search-results-fetched 10000000
```

![What CONFIG SET does: Allow up to 10 million documents per query](/static/diagrams/lessons/03-valkey-search/aggregations-and-the-result-cap/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap/04.mp4" aria-label="Valkey Admin sending CONFIG SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap/04.mp4)

[Watch CONFIG SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/aggregations-and-the-result-cap&step=4)

</details>

```bash
FT.SEARCH idx:watch "@rating:[5 5]" LIMIT 0 0
```

![What FT.SEARCH does: The real number of 5-star watches: 328,042](/static/diagrams/lessons/03-valkey-search/aggregations-and-the-result-cap/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 328042
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap/05.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap/05.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/aggregations-and-the-result-cap&step=5)

</details>

```bash
FT.AGGREGATE idx:watch "@rating:[5 5]" GROUPBY 1 @primary_genre REDUCE COUNT 0 AS watches SORTBY 2 @watches DESC LIMIT 0 3
```

![What FT.AGGREGATE does: Now every 5-star watch is counted, and the order changes](/static/diagrams/lessons/03-valkey-search/aggregations-and-the-result-cap/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 3
2) 1) primary_genre
   2) "Drama"
   3) watches
   4) "71675"
3) 1) primary_genre
   2) "Animation"
   3) watches
   4) "44933"
4) 1) primary_genre
   2) "Comedy"
   3) watches
   4) "41382"
(0.85s)
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap/06.mp4" aria-label="Valkey Admin sending FT.AGGREGATE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.AGGREGATE in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap/06.mp4)

[Watch FT.AGGREGATE in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/aggregations-and-the-result-cap&step=6)

</details>

The complete answer takes several times longer. Over all 4.48 million watches the same aggregation took 11 to 16 seconds in testing, and Valkey answered no other client meanwhile: a `PING` sent one second after it started returned after 10,149 ms, as the sequence diagram above shows.

5. Group by a multi-value tag. `genres_tags` holds every genre of the movie, and `GROUPBY` groups by the whole stored string:

```bash
FT.AGGREGATE idx:watch "@rating:[5 5]" GROUPBY 1 @genres_tags REDUCE COUNT 0 AS watches SORTBY 2 @watches DESC LIMIT 0 4
```

![What FT.AGGREGATE does: Drama,Romance and Comedy,Drama are separate groups from Drama](/static/diagrams/lessons/03-valkey-search/aggregations-and-the-result-cap/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 4
2) 1) genres_tags
   2) "Drama"
   3) watches
   4) "14344"
3) 1) genres_tags
   2) "Drama,Romance"
   3) watches
   4) "9086"
4) 1) genres_tags
   2) "Comedy,Drama"
   3) watches
   4) "6685"
5) 1) genres_tags
   2) "Comedy"
   3) watches
   4) "5968"
(0.86s)
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap/07.mp4" aria-label="Valkey Admin sending FT.AGGREGATE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.AGGREGATE in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap/07.mp4)

[Watch FT.AGGREGATE in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/aggregations-and-the-result-cap&step=7)

</details>

A romantic drama is never counted under `Drama`. To count by each genre, store one value per document, as `primary_genre` does.

6. Compare with a counter. The application increments `movies:watch_count` on every watch (lesson 9), so "most watched" is already computed:

```bash
ZRANGE movies:watch_count 0 4 REV WITHSCORES
```

![What ZRANGE does: The top 5 of all time, read from the sorted set in under a millisecond](/static/diagrams/lessons/03-valkey-search/aggregations-and-the-result-cap/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "1726"
 2) "4140"
 3) "801688"
 4) "1994"
 5) "1368337"
 6) "1841"
 7) "969681"
 8) "1752"
 9) "1300968"
10) "1328"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap/08.mp4" aria-label="Valkey Admin sending ZRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap/08.mp4)

[Watch ZRANGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/aggregations-and-the-result-cap&step=8)

</details>

| Approach | Read cost | Write cost | Flexible? |
| --- | --- | --- | --- |
| `FT.AGGREGATE` over documents | grows with the matching documents; can block the server | none beyond the index | any filter, group and reducer, at query time |
| Sorted-set counter | `O(log N + 5)` | one `ZINCRBY` per event | only the question it was built for |

## Check

Put the cap back, so later queries cannot block the server by accident:

```bash
CONFIG SET search.max-nonvector-search-results-fetched 100000
```

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap/09.mp4" aria-label="Valkey Admin sending CONFIG SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/aggregations-and-the-result-cap/09.mp4)

</details>

## Why it works

The cap protects the server: every fetched document costs memory and time, and an aggregation runs to the end before Valkey serves the next command. Use counters for the questions asked on every page view, and run aggregations over millions of documents as reports, on a replica. A rolling "last 7 days" counter is one sorted set per day, combined with `ZUNIONSTORE` and expired with a TTL.

## Next

[11. Because you watched](../11-because-you-watched/)
