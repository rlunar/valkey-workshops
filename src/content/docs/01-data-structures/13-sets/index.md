---
title: "13. Sets: tags and membership"
sidebar:
  order: 330
---

## Outcome

You can tag movies with sets, answer "in both", "in either" and "not yet watched" with one command each, save the results, and sample members.

**Time:** 9 minutes

## Real-life use case

Catalog filters (sci-fi and action), feature flags (is this user in the beta group?) and recommendation rules (sci-fi this user has not watched) are set operations. Valkey runs them next to the data, so the application gets only the result.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets" title="Two genre sets; SINTER marks the four movies in both" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["SADD ds:genre:scifi 603 604 605 157336 27205<br/>→ (integer) 5"]
    s2["SADD ds:genre:action 603 604 605 155 27205<br/>→ (integer) 5"]
    s3["SADD ds:genre:scifi 603<br/>→ (integer) 0"]
    s4["SISMEMBER ds:genre:scifi 155<br/>→ (integer) 0"]
    s5["SMISMEMBER ds:genre:scifi 603 155 157336<br/>→ 1) (integer) 1"]
    s6["SINTER ds:genre:scifi ds:genre:action<br/>→ 1) '603'"]
    s7["SUNION ds:genre:scifi ds:genre:action<br/>→ 1) '155'"]
    s8["SDIFF ds:genre:scifi ds:genre:action<br/>→ 1) '157336'"]
    s9["SADD ds:user:42:watched 603 604<br/>→ (integer) 2"]
    s10["SDIFF ds:genre:scifi ds:user:42:watched<br/>→ 1) '605'"]
    s11["SMOVE ds:genre:scifi ds:genre:drama 157336<br/>→ (integer) 1"]
    s12["SINTERSTORE ds:genre:scifi-action ds:genre:scifi ds:genre:action<br/>→ (integer) 4"]
    s13["SUNIONSTORE ds:genre:any ds:genre:scifi ds:genre:action ds:genre:drama<br/>→ (integer) 6"]
    s14["SSCAN ds:genre:scifi 0 COUNT 100<br/>→ 1) '0'"]
    s15["SRANDMEMBER ds:genre:any 2<br/>→ 1) '155'"]
    s16["SPOP ds:genre:any<br/>→ '605'"]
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
    s15 --> s16
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/sets.mp4). Recorded with rrweb on the workshop instance.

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

2. Create two genre sets. Adding a member twice has no effect:

```bash
SADD ds:genre:scifi 603 604 605 157336 27205
```

![What SADD does: Five members added](/static/diagrams/lessons/01-data-structures/sets/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 5
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/01.mp4" aria-label="Valkey Admin sending SADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/01.mp4)

[Watch SADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=1)

</details>

```bash
SADD ds:genre:action 603 604 605 155 27205
```

![What SADD does: A second set](/static/diagrams/lessons/01-data-structures/sets/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 5
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/02.mp4" aria-label="Valkey Admin sending SADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/02.mp4)

[Watch SADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=2)

</details>

```bash
SADD ds:genre:scifi 603
```

![What SADD does: 603 is already a member, so nothing is added](/static/diagrams/lessons/01-data-structures/sets/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/03.mp4" aria-label="Valkey Admin sending SADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/03.mp4)

[Watch SADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=3)

</details>

3. Check membership:

```bash
SISMEMBER ds:genre:scifi 155
```

![What SISMEMBER does: 155 is not sci-fi](/static/diagrams/lessons/01-data-structures/sets/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/04.mp4" aria-label="Valkey Admin sending SISMEMBER and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SISMEMBER in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/04.mp4)

[Watch SISMEMBER in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=4)

</details>

```bash
SMISMEMBER ds:genre:scifi 603 155 157336
```

![What SMISMEMBER does: SMISMEMBER checks several members at once](/static/diagrams/lessons/01-data-structures/sets/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 1
2) (integer) 0
3) (integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/05.mp4" aria-label="Valkey Admin sending SMISMEMBER and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SMISMEMBER in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/05.mp4)

[Watch SMISMEMBER in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=5)

</details>

4. Combine the sets:

```bash
SINTER ds:genre:scifi ds:genre:action
```

![What SINTER does: SINTER: in both sets](/static/diagrams/lessons/01-data-structures/sets/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "603"
2) "604"
3) "605"
4) "27205"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/06.mp4" aria-label="Valkey Admin sending SINTER and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SINTER in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/06.mp4)

[Watch SINTER in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=6)

</details>

```bash
SUNION ds:genre:scifi ds:genre:action
```

![What SUNION does: SUNION: in either set, each member once](/static/diagrams/lessons/01-data-structures/sets/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "155"
2) "603"
3) "604"
4) "605"
5) "27205"
6) "157336"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/07.mp4" aria-label="Valkey Admin sending SUNION and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SUNION in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/07.mp4)

[Watch SUNION in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=7)

</details>

```bash
SDIFF ds:genre:scifi ds:genre:action
```

![What SDIFF does: SDIFF: in the first set but not the second](/static/diagrams/lessons/01-data-structures/sets/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "157336"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/08.mp4" aria-label="Valkey Admin sending SDIFF and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SDIFF in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/08.mp4)

[Watch SDIFF in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=8)

</details>

5. Recommend sci-fi movies that user 42 has not watched yet:

```bash
SADD ds:user:42:watched 603 604
```

![What SADD does: The user's watched set](/static/diagrams/lessons/01-data-structures/sets/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/09.mp4" aria-label="Valkey Admin sending SADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/09.mp4)

[Watch SADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=9)

</details>

```bash
SDIFF ds:genre:scifi ds:user:42:watched
```

![What SDIFF does: Sci-fi minus watched: three left to recommend](/static/diagrams/lessons/01-data-structures/sets/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "605"
2) "27205"
3) "157336"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/10.mp4" aria-label="Valkey Admin sending SDIFF and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SDIFF in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/10.mp4)

[Watch SDIFF in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=10)

</details>

6. Move members, save results, and sample:

```bash
SMOVE ds:genre:scifi ds:genre:drama 157336
```

![What SMOVE does: SMOVE removes the member from one set and adds it to another, atomically](/static/diagrams/lessons/01-data-structures/sets/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/11.mp4" aria-label="Valkey Admin sending SMOVE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SMOVE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/11.mp4)

[Watch SMOVE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=11)

</details>

```bash
SINTERSTORE ds:genre:scifi-action ds:genre:scifi ds:genre:action
```

![What SINTERSTORE does: SINTERSTORE saves the intersection as a new set](/static/diagrams/lessons/01-data-structures/sets/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/12.mp4" aria-label="Valkey Admin sending SINTERSTORE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SINTERSTORE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/12.mp4)

[Watch SINTERSTORE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=12)

</details>

```bash
SUNIONSTORE ds:genre:any ds:genre:scifi ds:genre:action ds:genre:drama
```

![What SUNIONSTORE does: SUNIONSTORE saves the union of three sets](/static/diagrams/lessons/01-data-structures/sets/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 6
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/13.mp4" aria-label="Valkey Admin sending SUNIONSTORE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SUNIONSTORE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/13.mp4)

[Watch SUNIONSTORE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=13)

</details>

```bash
SSCAN ds:genre:scifi 0 COUNT 100
```

![What SSCAN does: SSCAN walks a large set in steps; 157336 moved to drama](/static/diagrams/lessons/01-data-structures/sets/step-14.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "603"
   2) "604"
   3) "605"
   4) "27205"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/14.mp4" aria-label="Valkey Admin sending SSCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SSCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/14.mp4)

[Watch SSCAN in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=14)

</details>

```bash
SRANDMEMBER ds:genre:any 2
```

![What SRANDMEMBER does: SRANDMEMBER returns random members and keeps them; yours can differ](/static/diagrams/lessons/01-data-structures/sets/step-15.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "155"
2) "157336"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/15.mp4" aria-label="Valkey Admin sending SRANDMEMBER and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SRANDMEMBER in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/15.mp4)

[Watch SRANDMEMBER in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=15)

</details>

```bash
SPOP ds:genre:any
```

![What SPOP does: SPOP removes and returns a random member; yours can differ](/static/diagrams/lessons/01-data-structures/sets/step-16.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"605"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/16.mp4" aria-label="Valkey Admin sending SPOP and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SPOP in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/16.mp4)

[Watch SPOP in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=16)

</details>

## Check

`SINTERCARD` counts the intersection without returning it (sets have no order, so your `SINTER`, `SUNION` and `SDIFF` replies can list members in a different order):

```bash
SINTERCARD 2 ds:genre:scifi ds:genre:action
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/17.mp4" aria-label="Valkey Admin sending SINTERCARD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SINTERCARD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/17.mp4)

</details>

## Why it works

`SISMEMBER` is a hash lookup, constant-time for any set size. `SINTER` walks the smallest set and checks each member in the others, so intersecting a 10-member set with a 10-million-member set is fast. A set of small integers is stored as a sorted `intset`, the smallest encoding; adding a text member converts it. `SINTERSTORE`, `SUNIONSTORE` and `SDIFFSTORE` save the result as a new set, for example to cache a recommendation.

## Next

[14. Sorted sets: ranking](../14-sorted-sets/)
