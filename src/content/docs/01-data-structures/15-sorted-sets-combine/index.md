---
title: "15. Sorted sets: combine, pop and autocomplete"
sidebar:
  order: 350
---

## Outcome

You can combine weekly charts with weights, save a slice of a chart, pop the best or worst entries, and use a sorted set for prefix autocomplete.

**Time:** 9 minutes

## Real-life use case

A "trending" chart weighs this week's plays more than last week's; a "top 3" banner is a saved slice; a work queue by priority pops the highest score; and a search box autocompletes titles as you type. All of them are sorted-set commands that run next to the data.

<!-- flix:start -->
**In Valkey Flix.** Weekly charts combine into a fortnight chart, and the search box finds titles by prefix with the same `ZRANGE … BYLEX` this lesson uses. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-15" title="Valkey Flix after lesson 15: the app reads 6 kinds of data structure from Valkey; this lesson adds ds:titles to the sorted sets" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-15">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    viewer(["Viewer<br/>browser"])
    app["Valkey Flix<br/>Streamlit app"]
    valkey[("Valkey Bundle<br/>127.0.0.1:16379")]
    strings[["Strings<br/>titles · views · locks"]]
    hashes[["Hashes<br/>movies · rentals"]]
    pathhash[["Path Hash<br/>playback settings"]]
    lists[["Lists<br/>recent · jobs"]]
    sets[["Sets<br/>genres · watched"]]
    zsets[["Sorted sets<br/>top 10 · titles"]]
    viewer -->|"pages"| app
    app -->|"GLIDE"| valkey
    valkey --> strings
    valkey --> hashes
    valkey --> pathhash
    valkey --> lists
    valkey --> sets
    valkey --> zsets
```

</details>

<!-- flix:end -->

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-combine" title="Two weekly charts and their weighted union, ordered by combined score" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-combine">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["DEL ds:top:week<br/>→ (integer) 1"]
    s2["ZADD ds:top:week 120 603 95 604 130 605 310 27205 260 157336 150 155<br/>→ (integer) 6"]
    s3["ZADD ds:top:lastweek 200 603 300 604 50 605 90 27205<br/>→ (integer) 4"]
    s4["ZMSCORE ds:top:week 603 999<br/>→ 1) '120'"]
    s5["ZRANGESTORE ds:top:3 ds:top:week 0 2 REV<br/>→ (integer) 3"]
    s6["ZUNIONSTORE ds:top:fortnight 2 ds:top:week ds:top:lastweek WEIGHTS 1 0.5<br/>→ (integer) 6"]
    s7["ZRANGE ds:top:fortnight 0 2 REV WITHSCORES<br/>→ 1) '27205'"]
    s8["ZINTER 2 ds:top:week ds:top:lastweek AGGREGATE MAX WITHSCORES<br/>→ 1) '605'"]
    s9["ZDIFF 2 ds:top:week ds:top:lastweek<br/>→ 1) '155'"]
    s10["ZREMRANGEBYSCORE ds:top:fortnight -inf 160<br/>→ (integer) 2"]
    s11["ZPOPMAX ds:top:week<br/>→ 1) '27205'"]
    s12["ZPOPMIN ds:top:week 2<br/>→ 1) '604'"]
    s13["ZADD ds:titles 0 'inception' 0 'interstellar' 0 'the dark knight' 0 'the matrix' 0 'the matrix reloaded' 0 'the matrix revolutions'<br/>→ (integer) 6"]
    s14["ZRANGE ds:titles '[the m' '(the n' BYLEX<br/>→ 1) 'the matrix'"]
    s15["ZLEXCOUNT ds:titles '[i' '(j'<br/>→ (integer) 2"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
    s6 --> s7
    s7 --> s8
    s8 --> s9
    s9 --> s10
    s10 --> s11
    s11 --> s12
    s12 --> s13
    s13 --> s14
    s14 --> s15
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets-combine.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets-combine.mp4). Recorded with rrweb on the workshop instance.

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

Paste one command at a time at the prompt.

</div>

</div>

2. Start from a fresh chart (the last lesson changed it), load this week's and last week's charts, and read two scores at once:

The previous lesson changed `ds:top:week`, so this lesson starts from a clean key. `DEL` replies with the number of keys it removed; 0 means you skipped lesson 14, which does no harm.

```bash
DEL ds:top:week
```

![What DEL does: DEL removes the previous lesson's chart; the reply is 0 if the key was not there](/static/diagrams/lessons/01-data-structures/sorted-sets-combine/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets-combine/01.mp4" aria-label="Valkey Admin sending DEL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch DEL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets-combine/01.mp4)

[Watch DEL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-combine&step=1)

</details>

This week's chart is loaded again so the numbers below match: 605 already has its extra 50 plays. The reply counts the new members, six.

```bash
ZADD ds:top:week 120 603 95 604 130 605 310 27205 260 157336 150 155
```

![What ZADD does: ZADD loads this week's play counts: six movies](/static/diagrams/lessons/01-data-structures/sorted-sets-combine/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 6
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets-combine/02.mp4" aria-label="Valkey Admin sending ZADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets-combine/02.mp4)

[Watch ZADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-combine&step=2)

</details>

Last week's chart has four movies with different scores, and 604 was the leader. 157336 and 155 were not in it, which matters for the union and the difference below.

```bash
ZADD ds:top:lastweek 200 603 300 604 50 605 90 27205
```

![What ZADD does: ZADD loads last week's chart: four movies with different scores](/static/diagrams/lessons/01-data-structures/sorted-sets-combine/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets-combine/03.mp4" aria-label="Valkey Admin sending ZADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets-combine/03.mp4)

[Watch ZADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-combine&step=3)

</details>

`ZMSCORE` reads the scores of several members in one call. The reply has one entry per member, in the order asked, and nil for a member that is not in the set: 603 has 120 plays and 999 is not in the chart.

```bash
ZMSCORE ds:top:week 603 999
```

![What ZMSCORE does: ZMSCORE reads two scores in one call; 999 is not a member, so it gives nil](/static/diagrams/lessons/01-data-structures/sorted-sets-combine/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "120"
2) (nil)
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets-combine/04.mp4" aria-label="Valkey Admin sending ZMSCORE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZMSCORE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets-combine/04.mp4)

[Watch ZMSCORE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-combine&step=4)

</details>

3. Save the top three as their own key:

`ZRANGESTORE` runs a `ZRANGE` and saves the result as a new sorted set instead of returning it. The reply is the number of members stored, 3, and each score is copied with its member. Use it to freeze a top-N for a page that is read many times.

```bash
ZRANGESTORE ds:top:3 ds:top:week 0 2 REV
```

![What ZRANGESTORE does: ZRANGESTORE copies the top three by rank into ds:top:3 and returns only a count](/static/diagrams/lessons/01-data-structures/sorted-sets-combine/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets-combine/05.mp4" aria-label="Valkey Admin sending ZRANGESTORE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZRANGESTORE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets-combine/05.mp4)

[Watch ZRANGESTORE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-combine&step=5)

</details>

4. Combine the two weeks. Last week counts half:

`ZUNIONSTORE` merges the charts into `ds:top:fortnight`. The `2` is the number of input keys, and `WEIGHTS 1 0.5` multiplies this week's scores by 1 and last week's by 0.5 before the scores of a member found in both are added (the default `SUM`). Movie 604 gets 95 + 300 × 0.5 = 245. The reply is the size of the result, six.

```bash
ZUNIONSTORE ds:top:fortnight 2 ds:top:week ds:top:lastweek WEIGHTS 1 0.5
```

![What ZUNIONSTORE does: ZUNIONSTORE: score = this week × 1 + last week × 0.5; 604 goes from 95 to 245](/static/diagrams/lessons/01-data-structures/sorted-sets-combine/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 6
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets-combine/06.mp4" aria-label="Valkey Admin sending ZUNIONSTORE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZUNIONSTORE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets-combine/06.mp4)

[Watch ZUNIONSTORE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-combine&step=6)

</details>

The merged chart is an ordinary sorted set, so the usual range commands work on it. 27205 leads with 310 + 90 × 0.5 = 355, and 604 climbs into the top three on last week's strength.

```bash
ZRANGE ds:top:fortnight 0 2 REV WITHSCORES
```

![What ZRANGE does: The fortnight chart's top three: 27205, 157336 and 604](/static/diagrams/lessons/01-data-structures/sorted-sets-combine/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "27205"
2) "355"
3) "157336"
4) "260"
5) "604"
6) "245"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets-combine/07.mp4" aria-label="Valkey Admin sending ZRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets-combine/07.mp4)

[Watch ZRANGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-combine&step=7)

</details>

`ZINTER` returns only the members present in both charts and stores nothing. `AGGREGATE MAX` keeps the higher of the two scores instead of adding them. The reply runs from the lowest score to the highest.

```bash
ZINTER 2 ds:top:week ds:top:lastweek AGGREGATE MAX WITHSCORES
```

![What ZINTER does: ZINTER keeps members found in both charts; AGGREGATE MAX takes the higher score](/static/diagrams/lessons/01-data-structures/sorted-sets-combine/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "605"
2) "130"
3) "603"
4) "200"
5) "604"
6) "300"
7) "27205"
8) "310"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets-combine/08.mp4" aria-label="Valkey Admin sending ZINTER and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZINTER in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets-combine/08.mp4)

[Watch ZINTER in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-combine&step=8)

</details>

`ZDIFF` returns the members of the first chart that are missing from the others: the two movies that are new this week. Scores are not compared, and the reply holds members only unless you add `WITHSCORES`.

```bash
ZDIFF 2 ds:top:week ds:top:lastweek
```

![What ZDIFF does: ZDIFF returns the members only in this week's chart: 155 and 157336](/static/diagrams/lessons/01-data-structures/sorted-sets-combine/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "155"
2) "157336"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets-combine/09.mp4" aria-label="Valkey Admin sending ZDIFF and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZDIFF in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets-combine/09.mp4)

[Watch ZDIFF in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-combine&step=9)

</details>

`ZREMRANGEBYSCORE` deletes every member whose score is in a range, here from `-inf` up to 160 inclusive, and replies with how many it removed. That cuts the tail of the fortnight chart, 605 at 155 and 155 at 150, and leaves four movies.

```bash
ZREMRANGEBYSCORE ds:top:fortnight -inf 160
```

![What ZREMRANGEBYSCORE does: ZREMRANGEBYSCORE deletes scores up to 160: 605 and 155 leave the fortnight chart](/static/diagrams/lessons/01-data-structures/sorted-sets-combine/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets-combine/10.mp4" aria-label="Valkey Admin sending ZREMRANGEBYSCORE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZREMRANGEBYSCORE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets-combine/10.mp4)

[Watch ZREMRANGEBYSCORE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-combine&step=10)

</details>

5. Pop the highest and the two lowest entries, like a priority queue:

`ZPOPMAX` removes the member with the highest score and returns it with its score: the most played movie of the week, 27205. Because it is one command, two workers never receive the same member. The blocking forms are `BZPOPMAX` and `BZPOPMIN`.

```bash
ZPOPMAX ds:top:week
```

![What ZPOPMAX does: ZPOPMAX removes and returns the member with the highest score](/static/diagrams/lessons/01-data-structures/sorted-sets-combine/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "27205"
2) "310"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets-combine/11.mp4" aria-label="Valkey Admin sending ZPOPMAX and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZPOPMAX in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets-combine/11.mp4)

[Watch ZPOPMAX in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-combine&step=11)

</details>

`ZPOPMIN` with a count removes that many members from the low end and returns them lowest first, with their scores: 604 (95), then 603 (120). On a missing or empty key the reply is empty.

```bash
ZPOPMIN ds:top:week 2
```

![What ZPOPMIN does: ZPOPMIN 2 removes and returns the two lowest, lowest first](/static/diagrams/lessons/01-data-structures/sorted-sets-combine/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "604"
2) "95"
3) "603"
4) "120"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets-combine/12.mp4" aria-label="Valkey Admin sending ZPOPMIN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZPOPMIN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets-combine/12.mp4)

[Watch ZPOPMIN in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-combine&step=12)

</details>

6. Autocomplete titles. With every score 0, members sort by name, so a prefix is a range:

Every title has score 0, so the score gives no order and Valkey sorts the titles by name, byte by byte. The titles are stored in lower case because an upper-case letter sorts before every lower-case one, so "The Matrix" would not sit next to "the matrix". The reply counts the new members, six.

```bash
ZADD ds:titles 0 "inception" 0 "interstellar" 0 "the dark knight" 0 "the matrix" 0 "the matrix reloaded" 0 "the matrix revolutions"
```

![What ZADD does: With score 0 everywhere, order depends only on the member names](/static/diagrams/lessons/01-data-structures/sorted-sets-combine/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 6
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets-combine/13.mp4" aria-label="Valkey Admin sending ZADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets-combine/13.mp4)

[Watch ZADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-combine&step=13)

</details>

`BYLEX` takes name bounds instead of ranks or scores. `[the m` includes names from that point and `(the n` stops before the next prefix, so every title starting with `the m` comes back. It costs O(log N) plus the matches, and it only works because all scores are equal.

```bash
ZRANGE ds:titles "[the m" "(the n" BYLEX
```

![What ZRANGE does: BYLEX with [ and ( bounds returns names from "the m" up to, not including, "the n"](/static/diagrams/lessons/01-data-structures/sorted-sets-combine/step-14.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "the matrix"
2) "the matrix reloaded"
3) "the matrix revolutions"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets-combine/14.mp4" aria-label="Valkey Admin sending ZRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets-combine/14.mp4)

[Watch ZRANGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-combine&step=14)

</details>

`ZLEXCOUNT` counts the names in the same kind of range without returning them, so a search box can show how many suggestions exist. `[i` up to, not including, `(j` covers every name that starts with `i`: inception and interstellar.

```bash
ZLEXCOUNT ds:titles "[i" "(j"
```

![What ZLEXCOUNT does: ZLEXCOUNT counts names from "i" up to, not including, "j": inception and interstellar](/static/diagrams/lessons/01-data-structures/sorted-sets-combine/step-15.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets-combine/15.mp4" aria-label="Valkey Admin sending ZLEXCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZLEXCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets-combine/15.mp4)

[Watch ZLEXCOUNT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sorted-sets-combine&step=15)

</details>

## Check

Four movies are left in the fortnight chart:

```bash
ZCARD ds:top:fortnight
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sorted-sets-combine/16.mp4" aria-label="Valkey Admin sending ZCARD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZCARD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sorted-sets-combine/16.mp4)

</details>

## Why it works

`ZUNIONSTORE`, `ZINTERSTORE` and their read-only forms work like set operations, then combine scores: `SUM` (the default), `MIN` or `MAX`, after multiplying each input by its `WEIGHTS`. A time-decayed chart is a weighted union of a few daily or weekly sets. `ZPOPMAX` / `ZPOPMIN` (and the blocking `BZPOPMAX` / `BZPOPMIN`) turn a sorted set into a priority queue. With equal scores, members sort byte by byte, so `BYLEX` ranges with `[` (included) and `(` (excluded) bounds find every member with a prefix in `O(log N)`; store lower-case names to make the search case-insensitive.

## Next

[16. Bitmaps: daily active users](../16-bitmaps/)
