---
title: 3. Full-text search and BM25
sidebar:
  order: 330
---

## Outcome

You can search the catalog by words and phrases, combine words with AND, OR and NOT, and choose between relevance and popularity order.

**Time:** 7 minutes

## Real-life use case

A search box on a movie site has to answer "time travel" with films people know, not with the shortest overview that repeats the words. Full-text search finds the matches; the sort order decides what the user sees first.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/full-text-and-bm25" title="FT.SEARCH matches words in the title, overview and tagline, and returns the matches sorted by votes or by BM25 score" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/full-text-and-bm25">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["FT.SEARCH idx:movies 'time travel' RETURN 2 title release_year SORTBY vote_count DESC LIMIT 0 5<br/>→ 1,080 matches"]
    s2["FT.SEARCH idx:movies ''time travel'' RETURN 2 title release_year SORTBY vote_count DESC LIMIT 0 5<br/>→ 126 matches"]
    s3["FT.SEARCH idx:movies 'time | travel' LIMIT 0 0<br/>→ 27,344 matches"]
    s4["FT.SEARCH idx:movies 'time travel -comedy' LIMIT 0 0<br/>→ 1,052 matches"]
    s5["FT.SEARCH idx:movies '@title:matrix' RETURN 1 title SORTBY vote_count DESC LIMIT 0 5<br/>→ 43 matches"]
    s6["FT.SEARCH idx:movies matrix WITHSCORES RETURN 1 title LIMIT 0 5<br/>→ 86 matches"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/full-text-and-bm25.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/03-valkey-search/full-text-and-bm25.mp4). Recorded with rrweb on the workshop instance.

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

2. Search for two words. Words separated by spaces must all appear, in any of the TEXT fields. `RETURN` sends back two fields instead of the whole hash with its 4 KB vector, and `SORTBY vote_count DESC` puts well-known films first:

```bash
FT.SEARCH idx:movies "time travel" RETURN 2 title release_year SORTBY vote_count DESC LIMIT 0 5
```

![What FT.SEARCH does: 1,080 movies contain both words; LIMIT 0 5 returns the 5 most-voted](/static/diagrams/lessons/03-valkey-search/full-text-and-bm25/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 1080
 2) "movie:165"
 3) 1) "title"
    2) "Back to the Future Part II"
    3) "release_year"
    4) "1989"
 4) "movie:196"
 5) 1) "title"
    2) "Back to the Future Part III"
    3) "release_year"
    4) "1990"
 6) "movie:59967"
 7) 1) "title"
    2) "Looper"
    3) "release_year"
    4) "2012"
 8) "movie:41154"
 9) 1) "title"
    2) "Men in Black 3"
    3) "release_year"
    4) "2012"
10) "movie:122906"
11) 1) "title"
    2) "About Time"
    3) "release_year"
    4) "2013"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/full-text-and-bm25/01.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/full-text-and-bm25/01.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/full-text-and-bm25&step=1)

</details>

3. Search for the phrase. Inner double quotes ask for the words next to each other, in that order:

```bash
FT.SEARCH idx:movies "\"time travel\"" RETURN 2 title release_year SORTBY vote_count DESC LIMIT 0 5
```

![What FT.SEARCH does: Only 126 movies contain the exact phrase](/static/diagrams/lessons/03-valkey-search/full-text-and-bm25/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 126
 2) "movie:59967"
 3) 1) "title"
    2) "Looper"
    3) "release_year"
    4) "2012"
 4) "movie:206487"
 5) 1) "title"
    2) "Predestination"
    3) "release_year"
    4) "2014"
 6) "movie:84332"
 7) 1) "title"
    2) "Safety Not Guaranteed"
    3) "release_year"
    4) "2012"
 8) "movie:8831"
 9) 1) "title"
    2) "Timecop"
    3) "release_year"
    4) "1994"
10) "movie:22494"
11) 1) "title"
    2) "Frequently Asked Questions About Time Travel"
    3) "release_year"
    4) "2009"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/full-text-and-bm25/02.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/full-text-and-bm25/02.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/full-text-and-bm25&step=2)

</details>

4. Count instead of fetching: `LIMIT 0 0` returns only the number of matches. `|` means OR, and `-` excludes a word:

```bash
FT.SEARCH idx:movies "time | travel" LIMIT 0 0
```

![What FT.SEARCH does: OR: 27,344 movies contain either word](/static/diagrams/lessons/03-valkey-search/full-text-and-bm25/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 27344
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/full-text-and-bm25/03.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/full-text-and-bm25/03.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/full-text-and-bm25&step=3)

</details>

```bash
FT.SEARCH idx:movies "time travel -comedy" LIMIT 0 0
```

![What FT.SEARCH does: NOT: 1,052 of the time travel movies do not mention comedy](/static/diagrams/lessons/03-valkey-search/full-text-and-bm25/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 1052
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/full-text-and-bm25/04.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/full-text-and-bm25/04.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/full-text-and-bm25&step=4)

</details>

5. Search one field only with `@field:`:

```bash
FT.SEARCH idx:movies "@title:matrix" RETURN 1 title SORTBY vote_count DESC LIMIT 0 5
```

![What FT.SEARCH does: @title: matches the title only: 43 titles contain matrix](/static/diagrams/lessons/03-valkey-search/full-text-and-bm25/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 43
 2) "movie:603"
 3) 1) "title"
    2) "The Matrix"
 4) "movie:604"
 5) 1) "title"
    2) "The Matrix Reloaded"
 6) "movie:605"
 7) 1) "title"
    2) "The Matrix Revolutions"
 8) "movie:624860"
 9) 1) "title"
    2) "The Matrix Resurrections"
10) "movie:14543"
11) 1) "title"
    2) "The Matrix Revisited"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/full-text-and-bm25/05.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/full-text-and-bm25/05.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/full-text-and-bm25&step=5)

</details>

6. Leave out `SORTBY` and add `WITHSCORES` to see how Valkey Search ranks by relevance:

```bash
FT.SEARCH idx:movies matrix WITHSCORES RETURN 1 title LIMIT 0 5
```

![What FT.SEARCH does: Without SORTBY, BM25 ranks short documents that repeat the word first](/static/diagrams/lessons/03-valkey-search/full-text-and-bm25/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 86
 2) "movie:919064"
 3) "14.0638418198"
 4) 1) "title"
    2) "Me and The Matrix"
 5) "movie:1217455"
 6) "13.9763898849"
 7) 1) "title"
    2) "The Matrix: Generation"
 8) "movie:684735"
 9) "13.9720830917"
10) 1) "title"
    2) "Making 'Enter the Matrix'"
11) "movie:684709"
12) "13.8556957245"
13) 1) "title"
    2) "Mind Over Matter: The Physicality of the Matrix Future"
14) "movie:14543"
15) "13.7287483215"
16) 1) "title"
    2) "The Matrix Revisited"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/full-text-and-bm25/06.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/full-text-and-bm25/06.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/full-text-and-bm25&step=6)

</details>

*The Matrix* itself is not in the top 5. BM25 (`search.default-scorer bm25std`) scores a match higher when the word is frequent in the document and the document is short, so documentaries *about* The Matrix win. Relevance answers "which text is most about this word"; a catalog usually wants popularity, as in step 2. Valkey Admin 1.3 cannot display a `WITHSCORES` reply and shows *Response couldn't be converted to map*; run this command in valkey-cli to see the scores.

## Check

A phrase on one field. Without `SORTBY`, BM25 puts the short making-of titles first again:

```bash
FT.SEARCH idx:movies "@title:\"matrix revolutions\"" RETURN 1 title LIMIT 0 3
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 5
2) "movie:684744"
3) 1) "title"
   2) "The Matrix Revolutions: Double Agent Smith"
4) "movie:503880"
5) 1) "title"
   2) "The Matrix Revolutions Revisited"
6) "movie:684740"
7) 1) "title"
   2) "The Matrix Revolutions: Neo Realism - Evolution of Bullet Time"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/full-text-and-bm25/07.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/full-text-and-bm25/07.mp4)

</details>

## Why it works

A TEXT field is stored as an inverted index: for each word, the documents that contain it and where. An AND query intersects those lists, OR unites them, and a phrase also checks the positions. Stop words such as *the* and *to* are not indexed, which is why a phrase made mostly of stop words can match nothing. Matching ignores case. `SORTBY` on a NUMERIC field replaces relevance order with a business order such as votes or release year.

## Next

[4. Type-ahead and term expansions](../4-type-ahead-and-term-expansions/)
