---
title: 4. Type-ahead and term expansions
sidebar:
  order: 340
---

## Outcome

You can answer a search box keystroke by keystroke with prefix and fuzzy queries, and you know why a short prefix can miss the best match.

**Time:** 6 minutes

## Real-life use case

A search box sends a query after every keystroke. Users expect *Interstellar* after typing *Inter*, and they expect it even when they misspell it.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/type-ahead-and-term-expansions" title="A prefix query expands Inter* to at most 200 indexed words; raising search.max-term-expansions lets it reach interstellar" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/type-ahead-and-term-expansions">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["FT.SEARCH idx:movies '@title:Inter*' RETURN 1 title SORTBY vote_count DESC LIMIT 0 5<br/>→ 215 matches"]
    s2["CONFIG GET search.max-term-expansions<br/>→ 1) 'search.max-term-expansions'"]
    s3["FT.SEARCH idx:movies '@title:Interst*' RETURN 1 title SORTBY vote_count DESC LIMIT 0 5<br/>→ 15 matches"]
    s4["CONFIG SET search.max-term-expansions 2000<br/>→ OK"]
    s5["FT.SEARCH idx:movies '@title:Inter*' RETURN 1 title SORTBY vote_count DESC LIMIT 0 5<br/>→ 367 matches"]
    s6["CONFIG SET search.max-term-expansions 200<br/>→ OK"]
    s7["FT.SEARCH idx:movies '@title:%intersteller%' RETURN 1 title SORTBY vote_count DESC LIMIT 0 3<br/>→ 8 matches"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
    s6 --> s7
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/type-ahead-and-term-expansions.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/03-valkey-search/type-ahead-and-term-expansions.mp4). Recorded with rrweb on the workshop instance.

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

2. Type the first letters of a title. `@title:Inter*` matches any word of the title that starts with `Inter`:

```bash
FT.SEARCH idx:movies "@title:Inter*" RETURN 1 title SORTBY vote_count DESC LIMIT 0 5
```

![What FT.SEARCH does: 215 titles match, but Interstellar is not among them](/static/diagrams/lessons/03-valkey-search/type-ahead-and-term-expansions/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 215
 2) "movie:404368"
 3) 1) "title"
    2) "Ralph Breaks the Internet"
 4) "movie:257211"
 5) 1) "title"
    2) "The Intern"
 6) "movie:479455"
 7) 1) "title"
    2) "Men in Black: International"
 8) "movie:816"
 9) 1) "title"
    2) "Austin Powers: International Man of Mystery"
10) "movie:467244"
11) 1) "title"
    2) "The Zone of Interest"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/type-ahead-and-term-expansions/01.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/type-ahead-and-term-expansions/01.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/type-ahead-and-term-expansions&step=1)

</details>

Where is *Interstellar*, one of the most-voted films? A prefix query first looks up the indexed words that start with the prefix, and uses at most `search.max-term-expansions` of them.

```bash
CONFIG GET search.max-term-expansions
```

![What CONFIG GET does: A prefix expands to at most 200 indexed words](/static/diagrams/lessons/03-valkey-search/type-ahead-and-term-expansions/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "search.max-term-expansions"
2) "200"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/type-ahead-and-term-expansions/02.mp4" aria-label="Valkey Admin sending CONFIG GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/type-ahead-and-term-expansions/02.mp4)

[Watch CONFIG GET in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/type-ahead-and-term-expansions&step=2)

</details>

The titles hold more than 200 different words that start with `inter`, and `interstellar` is not among the 200 used.

3. Type one more letter, and it appears:

```bash
FT.SEARCH idx:movies "@title:Interst*" RETURN 1 title SORTBY vote_count DESC LIMIT 0 5
```

![What FT.SEARCH does: A longer prefix expands to fewer words, so interstellar is included](/static/diagrams/lessons/03-valkey-search/type-ahead-and-term-expansions/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 15
 2) "movie:157336"
 3) 1) "title"
    2) "Interstellar"
 4) "movie:20312"
 5) 1) "title"
    2) "Interstate 60"
 6) "movie:11049"
 7) 1) "title"
    2) "Interstella 5555: The 5tory of the 5ecret 5tar 5ystem"
 8) "movie:301959"
 9) 1) "title"
    2) "Interstellar: Nolan's Odyssey"
10) "movie:336592"
11) 1) "title"
    2) "The Science of Interstellar"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/type-ahead-and-term-expansions/03.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/type-ahead-and-term-expansions/03.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/type-ahead-and-term-expansions&step=3)

</details>

4. Raise the cap and try the short prefix again:

```bash
CONFIG SET search.max-term-expansions 2000
```

![What CONFIG SET does: Allow up to 2,000 words per prefix](/static/diagrams/lessons/03-valkey-search/type-ahead-and-term-expansions/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/type-ahead-and-term-expansions/04.mp4" aria-label="Valkey Admin sending CONFIG SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/type-ahead-and-term-expansions/04.mp4)

[Watch CONFIG SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/type-ahead-and-term-expansions&step=4)

</details>

```bash
FT.SEARCH idx:movies "@title:Inter*" RETURN 1 title SORTBY vote_count DESC LIMIT 0 5
```

![What FT.SEARCH does: With 2,000 expansions the short prefix reaches interstellar](/static/diagrams/lessons/03-valkey-search/type-ahead-and-term-expansions/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 367
 2) "movie:157336"
 3) 1) "title"
    2) "Interstellar"
 4) "movie:404368"
 5) 1) "title"
    2) "Ralph Breaks the Internet"
 6) "movie:257211"
 7) 1) "title"
    2) "The Intern"
 8) "movie:628"
 9) 1) "title"
    2) "Interview with the Vampire"
10) "movie:228967"
11) 1) "title"
    2) "The Interview"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/type-ahead-and-term-expansions/05.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/type-ahead-and-term-expansions/05.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/type-ahead-and-term-expansions&step=5)

</details>

More expansions cost a slower query for every short prefix. A production search box usually waits for three or four characters, or answers the first keystrokes from a small sorted set of popular titles.

```bash
CONFIG SET search.max-term-expansions 200
```

![What CONFIG SET does: Back to the default](/static/diagrams/lessons/03-valkey-search/type-ahead-and-term-expansions/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/type-ahead-and-term-expansions/06.mp4" aria-label="Valkey Admin sending CONFIG SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/type-ahead-and-term-expansions/06.mp4)

[Watch CONFIG SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/type-ahead-and-term-expansions&step=6)

</details>

5. Tolerate a typo. `%word%` matches words within one edit (an inserted, deleted or changed letter) of the word:

```bash
FT.SEARCH idx:movies "@title:%intersteller%" RETURN 1 title SORTBY vote_count DESC LIMIT 0 3
```

![What FT.SEARCH does: A fuzzy match finds interstellar despite the typo](/static/diagrams/lessons/03-valkey-search/type-ahead-and-term-expansions/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 8
2) "movie:157336"
3) 1) "title"
   2) "Interstellar"
4) "movie:301959"
5) 1) "title"
   2) "Interstellar: Nolan's Odyssey"
6) "movie:336592"
7) 1) "title"
   2) "The Science of Interstellar"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/type-ahead-and-term-expansions/07.mp4" aria-label="Valkey Admin sending FT.SEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch FT.SEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/type-ahead-and-term-expansions/07.mp4)

[Watch FT.SEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/03-valkey-search/type-ahead-and-term-expansions&step=7)

</details>

`%%word%%` allows two edits and `%%%word%%%` three (`search.fuzzy-max-distance`). Each extra edit matches many more words.

## Check

The setting is back to its default:

```bash
CONFIG GET search.max-term-expansions
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "search.max-term-expansions"
2) "200"
```

<video class="vk-video" src="/static/recordings/lessons/03-valkey-search/type-ahead-and-term-expansions/08.mp4" aria-label="Valkey Admin sending CONFIG GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/03-valkey-search/type-ahead-and-term-expansions/08.mp4)

</details>

## Why it works

Prefix and fuzzy queries are two-step: first find the indexed words that match the pattern, then search for those words. The first step can return thousands of words for a short prefix, so Valkey Search caps it; the cap bounds the work of one query, at the cost of missing words past it. `CONFIG SET` changes the running server only.

## Next

[5. Tag and numeric filters](../5-tag-and-numeric-filters/)
