---
title: "2. Lookup by id: a hash"
sidebar:
  order: 2020
---

## Outcome

You can fetch the fields of one record by its key, ask for only the fields a page needs, and say why a Search query is the wrong tool for this question.

**Time:** 8 minutes

## Real-life use case

The movie page needs a title, a year, a rating and the genres of one movie, thousands of times a second. The movie's id is in the URL, so the id is the key.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/19-data-modeling/lookup-by-id" title="HMGET reads four fields of dm:movie:603 by key; FT.SEARCH finds the same movie through a numeric index field" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/19-data-modeling/lookup-by-id">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    page(["Movie page<br/>id 603 in the URL"])
    hash[("dm:movie:603<br/>hash, 8 fields")]
    idx[("idx:dm:movies<br/>@tmdb_id:[603 603]")]
    a[["The Matrix<br/>title, year, rating"]]
    page -->|"HMGET"| hash
    page -->|"FT.SEARCH"| idx
    hash -->|"fields"| a
    idx -->|"fields"| a
```

</details>

## Do it

1. Open a console on the Workshop connection. Read the fields the page shows, by key:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/lookup-by-id.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/19-data-modeling/lookup-by-id.mp4). Recorded with rrweb on the workshop instance.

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
HMGET dm:movie:603 title release_year vote_average genres_tags
```

![What HMGET does: Four fields of one hash, by key](/static/diagrams/lessons/19-data-modeling/lookup-by-id-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "The Matrix"
2) "1999"
3) "8.3"
4) "Action,Science Fiction"
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/lookup-by-id/01.mp4" aria-label="Valkey Admin sending HMGET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HMGET in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/lookup-by-id/01.mp4)

</details>

```bash
HGET dm:movie:603 title
```

![What HGET does: One field](/static/diagrams/lessons/19-data-modeling/lookup-by-id-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"The Matrix"
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/lookup-by-id/02.mp4" aria-label="Valkey Admin sending HGET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HGET in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/lookup-by-id/02.mp4)

</details>

2. Do not read the whole hash for a page: `HGETALL` also returns the 4 KB embedding. The size of a field says why:

```bash
HSTRLEN dm:movie:603 embedding
```

![What HSTRLEN does: 1,024 FLOAT32 numbers, 4,096 bytes](/static/diagrams/lessons/19-data-modeling/lookup-by-id-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4096
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/lookup-by-id/03.mp4" aria-label="Valkey Admin sending HSTRLEN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HSTRLEN in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/lookup-by-id/03.mp4)

</details>

A page that read it would move 4 KB it does not use, on every view. `HMGET` names the fields it needs.

```bash
HEXISTS dm:movie:603 title
```

![What HEXISTS does: A cheap check that the record exists](/static/diagrams/lessons/19-data-modeling/lookup-by-id-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/lookup-by-id/04.mp4" aria-label="Valkey Admin sending HEXISTS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HEXISTS in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/lookup-by-id/04.mp4)

</details>

3. Search can find the same movie, if you also store the id as a numeric field and index it (`tmdb_id` in `idx:dm:movies`):

```bash
FT.SEARCH idx:dm:movies '@tmdb_id:[603 603]' RETURN 1 title
```

![What FT.SEARCH does: A numeric range of one value finds the same movie](/static/diagrams/lessons/19-data-modeling/lookup-by-id-commands/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 1
2) "dm:movie:603"
3) 1) "title"
   2) "The Matrix"
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/lookup-by-id/05.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/lookup-by-id/05.mp4)

</details>

4. Both ask for the same record. Run each 200 times, one after the other, from a program, and compare the answer and the time. The program, for this question:

```python
page = await c.hgetall(f"{MOVIE}{MOVIE_ID}")                       # plain: the key is the id
reply = await c.custom_command(["FT.SEARCH", MOVIES_INDEX, f"@tmdb_id:[{MOVIE_ID} {MOVIE_ID}]", ...])   # Search
```

<!-- source: workshops/data-modeling/compare.py functions: lookup_plain, lookup_search, main -->

<details class="vk-expand"><summary>compare.py: lookup_plain, lookup_search, main (shipped, read only)</summary>

```python showLineNumbers
async def lookup_plain(c):
    page = await c.hgetall(f"{MOVIE}{MOVIE_ID}")
    return text(page[b"title"])

async def lookup_search(c):
    reply = await c.custom_command(["FT.SEARCH", MOVIES_INDEX, f"@tmdb_id:[{MOVIE_ID} {MOVIE_ID}]", "RETURN", "1", "title"])
    return text(next(iter(reply[1].values()))[b"title"])

async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("question", choices=QUESTIONS)
    parser.add_argument("--repeat", type=int, default=200, help="calls per way")
    args = parser.parse_args()

    title, plain, search = QUESTIONS[args.question]
    client = await connect("dm-compare", timeout_ms=60_000)
    results = {}
    for name, way in (("plain structures", plain), ("Valkey Search", search)):
        answer, p50, p99 = await measure(lambda way=way: way(client), args.repeat)
        results[name] = (answer, p50, p99)
    await client.close()

    table = Table(title=title)
    for column in ("way", "answer", "p50 ms", "p99 ms"):
        table.add_column(column, justify="left" if column in ("way", "answer") else "right")
    for name, (answer, p50, p99) in results.items():
        table.add_row(name, short(answer), f"{p50:.3f}", f"{p99:.3f}")
    console.print(table)
    same = results["plain structures"][0] == results["Valkey Search"][0]
    console.print("same answer: " + ("yes" if same else f"NO\n  plain  {results['plain structures'][0]}\n  search {results['Valkey Search'][0]}"))
    plain_p50, search_p50 = results["plain structures"][1], results["Valkey Search"][1]
    console.print(f"Search p50 is {search_p50 / plain_p50:,.1f} times the plain p50")

if __name__ == "__main__":
    asyncio.run(main())
```

</details>

5. Run it:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

This is a program; run it in the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
uv run python compare.py lookup
```

![What the program returns: Same movie, two ways: the key is faster](/static/diagrams/lessons/19-data-modeling/lookup-by-id-commands/step-06.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
The page of movie 603               
┏━━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━┳━━━━━━━━┳━━━━━━━━┓
┃ way              ┃ answer     ┃ p50 ms ┃ p99 ms ┃
┡━━━━━━━━━━━━━━━━━━╇━━━━━━━━━━━━╇━━━━━━━━╇━━━━━━━━┩
│ plain structures │ The Matrix │  0.087 │  0.197 │
│ Valkey Search    │ The Matrix │  0.121 │  0.178 │
└──────────────────┴────────────┴────────┴────────┘
same answer: yes
Search p50 is 1.4 times the plain p50
```

</details>

Your numbers differ. Both answer in a fraction of a millisecond; the key avoids the query parser and the index. The index also holds `tmdb_id` for every movie, memory a key does not need (lesson 6).

</div>

</div>

## Check

The key answers without a query:

```bash
HGET dm:movie:603 release_year
```

<details class="vk-expand"><summary>Expected response</summary>

```text
"1999"
```

<video class="vk-video" src="/static/recordings/lessons/19-data-modeling/lookup-by-id/06.mp4" aria-label="Valkey Admin sending HGET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch HGET in Valkey Admin as a video (MP4)](/static/recordings/lessons/19-data-modeling/lookup-by-id/06.mp4)

</details>

## Why it works

A hash is a record addressed by its key. When the question names the record (an id in a URL, a session id, a user id) there is nothing to search: the key is the answer, and `HMGET` reads only the fields the page shows. A Search index answers by looking values up in its own structures, which is worth the cost only when the question does not name the record. Putting the id in an indexed field to find it by id is the habit to avoid.

## Next

[3. Membership and tags: sets or TAG fields](../3-membership-and-tags/)
