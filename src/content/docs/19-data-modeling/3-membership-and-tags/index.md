---
title: "3. Membership and tags: sets or TAG fields"
sidebar:
  order: 2030
---

## Outcome

You can answer "is it in" and "how many are in both" with sets, answer them with TAG and NUMERIC fields, and say what each costs.

**Time:** 10 minutes

## Real-life use case

Every movie page asks whether this user has watched the movie, and every browse page counts the movies in two genres at once. Both are membership questions, asked all the time.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/19-data-modeling/membership-and-tags" title="SISMEMBER asks one set; FT.SEARCH asks the watch index for a user and a movie; SINTERCARD and a TAG query both count two genres" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/19-data-modeling/membership-and-tags">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    seen[("dm:seen:42<br/>set of movie ids")]
    genre[("dm:genre:Action<br/>set of movie ids")]
    idx[("idx:dm:watch<br/>user_id, tmdb_id")]
    a[["Answer<br/>true, or 602"]]
    seen -->|"SISMEMBER"| a
    genre -->|"SINTERCARD"| a
    idx -->|"FT.SEARCH"| a
```

</details>

## Do it

1. Open a console on the Workshop connection. Has user 42 watched movie 9598?

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/membership-and-tags.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/19-data-modeling/membership-and-tags.mp4). Recorded with rrweb on the workshop instance.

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
SISMEMBER dm:seen:42 9598
```

![What SISMEMBER does: 1: the movie is in the user's set](/static/diagrams/lessons/19-data-modeling/membership-and-tags-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/membership-and-tags/01.mp4" aria-label="Valkey Admin sending SISMEMBER and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SISMEMBER in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/membership-and-tags/01.mp4)

</details>

```bash
SMISMEMBER dm:seen:42 9598 603 129
```

![What SMISMEMBER does: Three ids in one call](/static/diagrams/lessons/19-data-modeling/membership-and-tags-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 1
2) (integer) 0
3) (integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/membership-and-tags/02.mp4" aria-label="Valkey Admin sending SMISMEMBER and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SMISMEMBER in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/membership-and-tags/02.mp4)

</details>

```bash
SCARD dm:seen:42
```

![What SCARD does: User 42 has watched 13 movies](/static/diagrams/lessons/19-data-modeling/membership-and-tags-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 13
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/membership-and-tags/03.mp4" aria-label="Valkey Admin sending SCARD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCARD in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/membership-and-tags/03.mp4)

</details>

2. The same question to the index of the watches: a numeric range of one value for each field. `LIMIT 0 0` asks for the count only:

```bash
FT.SEARCH idx:dm:watch '@user_id:[42 42] @tmdb_id:[9598 9598]' LIMIT 0 0
```

![What FT.SEARCH does: One matching watch: the answer is yes](/static/diagrams/lessons/19-data-modeling/membership-and-tags-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/membership-and-tags/04.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/membership-and-tags/04.mp4)

</details>

<!-- source: workshops/data-modeling/compare.py functions: member_plain, member_search, intersection_plain, intersection_search -->

<details class="vk-expand"><summary>compare.py: member_plain, member_search, intersection_plain, intersection_search (shipped, read only)</summary>

```python showLineNumbers
async def member_plain(c):
    return bool(await c.sismember(f"{SEEN}{USER}", str(WATCHED_ID)))

async def member_search(c):
    reply = await c.custom_command(["FT.SEARCH", WATCH_INDEX, f"@user_id:[{USER} {USER}] @tmdb_id:[{WATCHED_ID} {WATCHED_ID}]", "LIMIT", "0", "0"])
    return search_total(reply) > 0

async def intersection_plain(c):
    return await c.custom_command(["SINTERCARD", "2", f"{GENRE}Action", f"{GENRE}Crime"])

async def intersection_search(c):
    reply = await c.custom_command(["FT.SEARCH", MOVIES_INDEX, "@genres_tags:{Action} @genres_tags:{Crime}", "LIMIT", "0", "0"])
    return search_total(reply)
```

</details>

3. Run both 200 times and compare:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

This is a program; run it in the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
uv run python compare.py member
```

![What the program returns: Is it in? A set is faster, and both are exact](/static/diagrams/lessons/19-data-modeling/membership-and-tags-commands/step-05.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
Has user 42 watched movie 9598?        
┏━━━━━━━━━━━━━━━━━━┳━━━━━━━━┳━━━━━━━━┳━━━━━━━━┓
┃ way              ┃ answer ┃ p50 ms ┃ p99 ms ┃
┡━━━━━━━━━━━━━━━━━━╇━━━━━━━━╇━━━━━━━━╇━━━━━━━━┩
│ plain structures │ True   │  0.094 │  0.180 │
│ Valkey Search    │ True   │  0.136 │  0.164 │
└──────────────────┴────────┴────────┴────────┘
same answer: yes
Search p50 is 1.4 times the plain p50
```

</details>

</div>

</div>

4. Now a question about two tags: how many movies are both Action and Crime? A set per genre, and the intersection of two:

```bash
SINTERCARD 2 dm:genre:Action dm:genre:Crime
```

![What SINTERCARD does: 602 movies are in both sets](/static/diagrams/lessons/19-data-modeling/membership-and-tags-commands/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 602
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/membership-and-tags/05.mp4" aria-label="Valkey Admin sending SINTERCARD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SINTERCARD in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/membership-and-tags/05.mp4)

</details>

```bash
FT.SEARCH idx:dm:movies '@genres_tags:{Action} @genres_tags:{Crime}' LIMIT 0 0
```

![What FT.SEARCH does: The TAG fields give the same 602](/static/diagrams/lessons/19-data-modeling/membership-and-tags-commands/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 602
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/membership-and-tags/06.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/membership-and-tags/06.mp4)

</details>

```bash
FT.SEARCH idx:dm:movies '@genres_tags:{Action|Crime} -@genres_tags:{Drama}' LIMIT 0 0
```

![What FT.SEARCH does: Action or Crime, but not Drama: one query](/static/diagrams/lessons/19-data-modeling/membership-and-tags-commands/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 2200
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/membership-and-tags/07.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/membership-and-tags/07.mp4)

</details>

Sets need one command for each operation (`SINTERCARD`, `SUNION`, `SDIFF`) and a stored set for each result you keep. A query combines fields freely, without keeping anything.

5. Compare the two ways:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

This is a program; run it in the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
uv run python compare.py intersection
```

![What the program returns: Two genres: the sets answer faster](/static/diagrams/lessons/19-data-modeling/membership-and-tags-commands/step-09.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
How many movies are Action and Crime?     
┏━━━━━━━━━━━━━━━━━━┳━━━━━━━━┳━━━━━━━━┳━━━━━━━━┓
┃ way              ┃ answer ┃ p50 ms ┃ p99 ms ┃
┡━━━━━━━━━━━━━━━━━━╇━━━━━━━━╇━━━━━━━━╇━━━━━━━━┩
│ plain structures │ 602    │  0.140 │  0.184 │
│ Valkey Search    │ 602    │  0.454 │  0.538 │
└──────────────────┴────────┴────────┴────────┘
same answer: yes
Search p50 is 3.2 times the plain p50
```

</details>

</div>

</div>

## Check

Another pair of genres, answered by the sets:

```bash
SINTERCARD 2 dm:genre:Drama dm:genre:Romance
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1000
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/membership-and-tags/08.mp4" aria-label="Valkey Admin sending SINTERCARD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SINTERCARD in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/membership-and-tags/08.mp4)

</details>

## Why it works

A set answers membership in constant time and intersections in time proportional to the smaller set, and each set exists because someone writes to it: the loader keeps `dm:seen` and `dm:genre` up to date, and so must the application. An index over the hashes needs no extra writes and answers combinations nobody planned (`Action|Crime` without `Drama`), at a few times the latency and a lot more memory (lesson 6). Choose the set when the question is fixed and frequent, the index when the combinations are not.

## Next

[4. Ranking and counters: sorted sets or FT.AGGREGATE](../4-ranking-and-counters/)
