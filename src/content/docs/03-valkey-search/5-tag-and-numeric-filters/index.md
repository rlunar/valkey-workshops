---
title: 5. Tag and numeric filters
sidebar:
  order: 350
---

## Outcome

You can filter the catalog by exact values and ranges, combine filters with AND, OR and NOT, and page through the results.

**Time:** 8 minutes

## Real-life use case

The filter panel of a streaming app (genre, language, rating, year) narrows 250,000 movies to a short list. Each filter is a TAG or NUMERIC clause, and the clauses combine in one query.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/tag-and-numeric-filters" title="TAG clauses match exact values and NUMERIC clauses match ranges; clauses separated by spaces must all match" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/tag-and-numeric-filters">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["FT.SEARCH idx:movies '@genres_tags:{Thriller} @original_language:{ko} @vote_count:[1000 +inf]' RETURN 2 title release_year SORTBY vote_count DESC LIMIT 0 5<br/>→ 20 matches"]
    s2["FT.SEARCH idx:movies '@genres_tags:{Science Fiction}' LIMIT 0 0<br/>→ 11,055 matches"]
    s3["FT.SEARCH idx:movies '@genres_tags:{Science\ Fiction}' LIMIT 0 0<br/>→ 11,055 matches"]
    s4["FT.SEARCH idx:movies '@genres_tags:{Animation | Family} @vote_count:[10000 +inf]' RETURN 1 title SORTBY vote_count DESC LIMIT 0 3<br/>→ 63 matches"]
    s5["FT.SEARCH idx:movies '@genres_tags:{Horror} -@genres_tags:{Comedy} @vote_count:[10000 +inf]' RETURN 1 title SORTBY vote_count DESC LIMIT 0 3<br/>→ 15 matches"]
    s6["FT.SEARCH idx:movies '@vote_average:[8 +inf] @vote_count:[10000 +inf]' LIMIT 0 0<br/>→ 83 matches"]
    s7["FT.SEARCH idx:movies '@vote_average:[(8 +inf] @vote_count:[10000 +inf]' LIMIT 0 0<br/>→ 79 matches"]
    s8["FT.SEARCH idx:movies '@genres_tags:{Science Fiction} @release_year:[2010 2019] @vote_count:[5000 +inf]' RETURN 2 title release_year SORTBY vote_count DESC LIMIT 5 5<br/>→ 145 matches"]
    s9["FT.SEARCH idx:movies '@cast_tags:{Keanu Reeves}' RETURN 2 title release_year SORTBY vote_count DESC LIMIT 0 5<br/>→ 123 matches"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
    s6 --> s7
    s7 --> s8
    s8 --> s9
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters.mp4). Recorded with rrweb on the workshop instance.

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

2. Combine a genre, a language and a vote count. Clauses separated by spaces must all match:

```bash
FT.SEARCH idx:movies "@genres_tags:{Thriller} @original_language:{ko} @vote_count:[1000 +inf]" RETURN 2 title release_year SORTBY vote_count DESC LIMIT 0 5
```

![What FT.SEARCH does: Korean thrillers with 1,000 votes or more: 20 matches](/static/diagrams/lessons/03-valkey-search/tag-and-numeric-filters/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 20
 2) "movie:496243"
 3) 1) "title"
    2) "Parasite"
    3) "release_year"
    4) "2019"
 4) "movie:670"
 5) 1) "title"
    2) "Oldboy"
    3) "release_year"
    4) "2003"
 6) "movie:396535"
 7) 1) "title"
    2) "Train to Busan"
    3) "release_year"
    4) "2016"
 8) "movie:11423"
 9) 1) "title"
    2) "Memories of Murder"
    3) "release_year"
    4) "2003"
10) "movie:290098"
11) 1) "title"
    2) "The Handmaiden"
    3) "release_year"
    4) "2016"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/01.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/01.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/tag-and-numeric-filters&step=1)

</details>

3. Use a tag with a space. Inside braces a space is part of the value, and a backslash before it is optional:

```bash
FT.SEARCH idx:movies "@genres_tags:{Science Fiction}" LIMIT 0 0
```

![What FT.SEARCH does: 11,055 movies are tagged Science Fiction](/static/diagrams/lessons/03-valkey-search/tag-and-numeric-filters/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 11055
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/02.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/02.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/tag-and-numeric-filters&step=2)

</details>

```bash
FT.SEARCH idx:movies "@genres_tags:{Science\ Fiction}" LIMIT 0 0
```

![What FT.SEARCH does: Escaping the space gives the same 11,055](/static/diagrams/lessons/03-valkey-search/tag-and-numeric-filters/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 11055
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/03.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/03.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/tag-and-numeric-filters&step=3)

</details>

Escape punctuation in values that come from users: `|`, `{` and `}` have a meaning inside braces. The Python code escapes every character that is not a letter or digit.

4. Match several values with `|`, and exclude a value with `-`:

```bash
FT.SEARCH idx:movies "@genres_tags:{Animation | Family} @vote_count:[10000 +inf]" RETURN 1 title SORTBY vote_count DESC LIMIT 0 3
```

![What FT.SEARCH does: OR inside braces: either genre](/static/diagrams/lessons/03-valkey-search/tag-and-numeric-filters/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 63
2) "movie:150540"
3) 1) "title"
   2) "Inside Out"
4) "movie:14160"
5) 1) "title"
   2) "Up"
6) "movie:354912"
7) 1) "title"
   2) "Coco"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/04.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/04.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/tag-and-numeric-filters&step=4)

</details>

```bash
FT.SEARCH idx:movies "@genres_tags:{Horror} -@genres_tags:{Comedy} @vote_count:[10000 +inf]" RETURN 1 title SORTBY vote_count DESC LIMIT 0 3
```

![What FT.SEARCH does: NOT: horror films that are not also comedies](/static/diagrams/lessons/03-valkey-search/tag-and-numeric-filters/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 15
2) "movie:346364"
3) 1) "title"
   2) "It"
4) "movie:694"
5) 1) "title"
   2) "The Shining"
6) "movie:419430"
7) 1) "title"
   2) "Get Out"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/05.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/05.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/tag-and-numeric-filters&step=5)

</details>

5. Ranges include their ends; `(` excludes one:

```bash
FT.SEARCH idx:movies "@vote_average:[8 +inf] @vote_count:[10000 +inf]" LIMIT 0 0
```

![What FT.SEARCH does: A rating of 8 or more: 83](/static/diagrams/lessons/03-valkey-search/tag-and-numeric-filters/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 83
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/06.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/06.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/tag-and-numeric-filters&step=6)

</details>

```bash
FT.SEARCH idx:movies "@vote_average:[(8 +inf] @vote_count:[10000 +inf]" LIMIT 0 0
```

![What FT.SEARCH does: Above 8 only: 79; the difference are films rated exactly 8](/static/diagrams/lessons/03-valkey-search/tag-and-numeric-filters/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 79
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/07.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/07.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/tag-and-numeric-filters&step=7)

</details>

6. Page through results. `LIMIT 5 5` skips 5 and returns the next 5; the total stays the same:

```bash
FT.SEARCH idx:movies "@genres_tags:{Science Fiction} @release_year:[2010 2019] @vote_count:[5000 +inf]" RETURN 2 title release_year SORTBY vote_count DESC LIMIT 5 5
```

![What FT.SEARCH does: Page 2 of the 2010s science fiction hits](/static/diagrams/lessons/03-valkey-search/tag-and-numeric-filters/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 145
 2) "movie:299534"
 3) 1) "title"
    2) "Avengers: Endgame"
    3) "release_year"
    4) "2019"
 4) "movie:99861"
 5) 1) "title"
    2) "Avengers: Age of Ultron"
    3) "release_year"
    4) "2015"
 6) "movie:76341"
 7) 1) "title"
    2) "Mad Max: Fury Road"
    3) "release_year"
    4) "2015"
 8) "movie:271110"
 9) 1) "title"
    2) "Captain America: Civil War"
    3) "release_year"
    4) "2016"
10) "movie:315635"
11) 1) "title"
    2) "Spider-Man: Homecoming"
    3) "release_year"
    4) "2017"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/08.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/08.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/tag-and-numeric-filters&step=8)

</details>

7. Filter by a person. Cast and directors are TAG fields too:

```bash
FT.SEARCH idx:movies "@cast_tags:{Keanu Reeves}" RETURN 2 title release_year SORTBY vote_count DESC LIMIT 0 5
```

![What FT.SEARCH does: 123 movies list Keanu Reeves in the cast](/static/diagrams/lessons/03-valkey-search/tag-and-numeric-filters/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 123
 2) "movie:603"
 3) 1) "title"
    2) "The Matrix"
    3) "release_year"
    4) "1999"
 4) "movie:245891"
 5) 1) "title"
    2) "John Wick"
    3) "release_year"
    4) "2014"
 6) "movie:324552"
 7) 1) "title"
    2) "John Wick: Chapter 2"
    3) "release_year"
    4) "2017"
 8) "movie:604"
 9) 1) "title"
    2) "The Matrix Reloaded"
    3) "release_year"
    4) "2003"
10) "movie:458156"
11) 1) "title"
    2) "John Wick: Chapter 3 - Parabellum"
    3) "release_year"
    4) "2019"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/09.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/09.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/tag-and-numeric-filters&step=9)

</details>

## Check

Christopher Nolan's five highest-rated feature films:

```bash
FT.SEARCH idx:movies "@director_tags:{Christopher Nolan} @runtime:[60 +inf]" RETURN 2 title vote_average SORTBY vote_average DESC LIMIT 0 5
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 14
 2) "movie:155"
 3) 1) "title"
    2) "The Dark Knight"
    3) "vote_average"
    4) "8.5"
 4) "movie:157336"
 5) 1) "title"
    2) "Interstellar"
    3) "vote_average"
    4) "8.494"
 6) "movie:27205"
 7) 1) "title"
    2) "Inception"
    3) "vote_average"
    4) "8.372"
 8) "movie:1124"
 9) 1) "title"
    2) "The Prestige"
    3) "vote_average"
    4) "8.213"
10) "movie:77"
11) 1) "title"
    2) "Memento"
    3) "vote_average"
    4) "8.175"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/10.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/tag-and-numeric-filters/10.mp4)

</details>

## Why it works

A TAG field keeps each value whole in a hash table, so `{Thriller}` is one lookup; a NUMERIC field keeps the values sorted, so a range is a walk from its start to its end. A query intersects the documents each clause matches, then sorts the result with `SORTBY` and cuts it with `LIMIT`. Ask for 1,000 votes or more next to a rating: thousands of movies have a perfect 10 from two voters.

## Next

[6. Vectors and KNN](../6-vectors-and-knn/)
