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

<!-- flix:start -->
**In Valkey Flix.** Genre rows are sets: the catalog's `flix:genre:*` sets, and the lesson's `ds:genre:scifi` row. The movie page shows whether you have watched the title. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-13" title="Valkey Flix after lesson 13: the app reads 5 kinds of data structure from Valkey; this lesson adds ds:genre:scifi to the sets" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-13">Open the animated diagram on its own page</a></figcaption></figure>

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
    viewer -->|"pages"| app
    app -->|"GLIDE"| valkey
    valkey --> strings
    valkey --> hashes
    valkey --> pathhash
    valkey --> lists
    valkey --> sets
```

</details>

<!-- flix:end -->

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

**How the set is stored**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets-sequence" title="A set stays an intset for up to 512 integers, becomes a listpack for a few text members and a hashtable past 128 members, 64 bytes or 512 integers" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant app as Application
    participant valkey as Valkey
    Note over app,valkey: Integers only
    app->>valkey: SADD ds:ids 603 604 605
    valkey-->>app: (integer) 3
    Note over valkey: intset: integers only, up to 512
    app->>valkey: SADD ds:ids (integer 513)
    valkey-->>app: (integer) 1
    Note over valkey: hashtable
    Note over app,valkey: Text members
    app->>valkey: SADD ds:tags noir classic
    valkey-->>app: (integer) 2
    Note over valkey: listpack: up to 128 members of 64 bytes
    app->>valkey: SADD ds:tags (member 129)
    valkey-->>app: (integer) 1
    Note over valkey: hashtable
    app->>valkey: SADD ds:tags2 (65-byte member)
    valkey-->>app: (integer) 1
    Note over valkey: hashtable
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

`SADD` creates the sci-fi set from five movie ids and replies with how many members were new. Every member is an integer, so Valkey stores the set as an `intset`, a sorted array that holds up to 512 members. That is why the replies below list the ids in numeric order, but a set has no promised order.

```bash
SADD ds:genre:scifi 603 604 605 157336 27205
```

![What SADD does: SADD creates the set; every member is an integer, so Valkey stores it as an intset](/static/diagrams/lessons/01-data-structures/sets/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 5
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/01.mp4" aria-label="Valkey Admin sending SADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/01.mp4)

[Watch SADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=1)

</details>

A second genre set that shares four ids with the first. The reply counts the members added, five. A movie can be in many sets and appears once in each.

```bash
SADD ds:genre:action 603 604 605 155 27205
```

![What SADD does: A second set; it shares 603, 604, 605 and 27205 with the first](/static/diagrams/lessons/01-data-structures/sets/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 5
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/02.mp4" aria-label="Valkey Admin sending SADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/02.mp4)

[Watch SADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=2)

</details>

603 is already a member, so nothing is added and the reply is 0. A set holds each member once, which makes `SADD` safe to repeat and suits tags and "already seen" markers.

```bash
SADD ds:genre:scifi 603
```

![What SADD does: 603 is already a member, so SADD adds nothing and replies 0](/static/diagrams/lessons/01-data-structures/sets/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/03.mp4" aria-label="Valkey Admin sending SADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/03.mp4)

[Watch SADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=3)

</details>

3. Check membership:

`SISMEMBER` asks whether one member is in the set. The reply is 1 or 0, never nil, and 155 is an action movie, so it is 0. It is one lookup however large the set is.

```bash
SISMEMBER ds:genre:scifi 155
```

![What SISMEMBER does: SISMEMBER is one lookup and replies 0: 155 is not in the sci-fi set](/static/diagrams/lessons/01-data-structures/sets/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/04.mp4" aria-label="Valkey Admin sending SISMEMBER and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SISMEMBER in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/04.mp4)

[Watch SISMEMBER in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=4)

</details>

`SMISMEMBER` asks about several members in one round trip. It replies with a 1 or 0 for each, in the order asked: 603 yes, 155 no, 157336 yes.

```bash
SMISMEMBER ds:genre:scifi 603 155 157336
```

![What SMISMEMBER does: SMISMEMBER checks three members in one call: yes, no, yes](/static/diagrams/lessons/01-data-structures/sets/step-05.svg)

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

`SINTER` returns the members found in every named set: here the movies that are both sci-fi and action. Valkey computes it on the server and stores nothing. The order of the reply is not guaranteed.

```bash
SINTER ds:genre:scifi ds:genre:action
```

![What SINTER does: SINTER keeps the members found in both sets: four of them](/static/diagrams/lessons/01-data-structures/sets/step-06.svg)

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

`SUNION` returns the members of either set, each once, so the four shared ids appear a single time and the total is six. Nothing is stored.

```bash
SUNION ds:genre:scifi ds:genre:action
```

![What SUNION does: SUNION returns every member of either set once: six in total](/static/diagrams/lessons/01-data-structures/sets/step-07.svg)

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

`SDIFF` returns the members of the first set that are in none of the others, so the order of the arguments matters: swapping them would return 155 instead of 157336.

```bash
SDIFF ds:genre:scifi ds:genre:action
```

![What SDIFF does: SDIFF keeps what is only in the first set: 157336](/static/diagrams/lessons/01-data-structures/sets/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "157336"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/08.mp4" aria-label="Valkey Admin sending SDIFF and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SDIFF in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/08.mp4)

[Watch SDIFF in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=8)

</details>

5. Recommend sci-fi movies that user 42 has not watched yet:

A set per user records the movies already watched. The reply counts the new members, two. Adding the same movie again later changes nothing, so the player can call `SADD` on every play.

```bash
SADD ds:user:42:watched 603 604
```

![What SADD does: The watched set for user 42 holds the two movies already seen](/static/diagrams/lessons/01-data-structures/sets/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 2
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/09.mp4" aria-label="Valkey Admin sending SADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/09.mp4)

[Watch SADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=9)

</details>

The first set is the one you keep and the others are subtracted from it, so this returns the sci-fi movies user 42 has not seen. One command replaces a loop in the application.

```bash
SDIFF ds:genre:scifi ds:user:42:watched
```

![What SDIFF does: SDIFF takes the watched ids out of sci-fi: three movies left to recommend](/static/diagrams/lessons/01-data-structures/sets/step-10.svg)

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

`SMOVE` removes 157336 from sci-fi and adds it to drama, creating drama on the way. No other client can see it in both sets or in neither. The reply is 1 when the member was moved and 0 when it was not in the source set.

```bash
SMOVE ds:genre:scifi ds:genre:drama 157336
```

![What SMOVE does: SMOVE takes 157336 out of sci-fi and puts it in drama as one atomic step](/static/diagrams/lessons/01-data-structures/sets/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/11.mp4" aria-label="Valkey Admin sending SMOVE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SMOVE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/11.mp4)

[Watch SMOVE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=11)

</details>

`SINTERSTORE` computes the intersection and saves it under a new key, replacing any value already there. The reply is the size of the result, 4: sci-fi lost 157336 in the last step, so all four of its members are also action. Storing a result you read often, with a TTL, works as a cache.

```bash
SINTERSTORE ds:genre:scifi-action ds:genre:scifi ds:genre:action
```

![What SINTERSTORE does: SINTERSTORE saves the intersection under a new key instead of returning it](/static/diagrams/lessons/01-data-structures/sets/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 4
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/12.mp4" aria-label="Valkey Admin sending SINTERSTORE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SINTERSTORE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/12.mp4)

[Watch SINTERSTORE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=12)

</details>

`SUNIONSTORE` does the same for a union and accepts any number of source sets. The three genres together cover six movies. The stored set is a copy: changing a source later does not update it.

```bash
SUNIONSTORE ds:genre:any ds:genre:scifi ds:genre:action ds:genre:drama
```

![What SUNIONSTORE does: SUNIONSTORE saves the union of three sets, six members, under one key](/static/diagrams/lessons/01-data-structures/sets/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 6
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/13.mp4" aria-label="Valkey Admin sending SUNIONSTORE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SUNIONSTORE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/13.mp4)

[Watch SUNIONSTORE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=13)

</details>

`SSCAN` walks a set in batches instead of returning it whole, so a huge set does not block the server. The reply is a cursor and a batch of members; cursor `0` means the walk is complete, and a set this small comes back in one call. `COUNT` is a hint, not an exact batch size.

```bash
SSCAN ds:genre:scifi 0 COUNT 100
```

![What SSCAN does: SSCAN returns a cursor and a batch; cursor 0 means the walk is complete](/static/diagrams/lessons/01-data-structures/sets/step-14.svg)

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

`SRANDMEMBER` picks random members and leaves them in the set, which still holds six. A positive count returns distinct members; a negative count may repeat the same member. Your reply will differ from the one shown.

```bash
SRANDMEMBER ds:genre:any 2
```

![What SRANDMEMBER does: SRANDMEMBER 2 returns two random members and leaves the set unchanged](/static/diagrams/lessons/01-data-structures/sets/step-15.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "155"
2) "157336"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/sets/15.mp4" aria-label="Valkey Admin sending SRANDMEMBER and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SRANDMEMBER in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/sets/15.mp4)

[Watch SRANDMEMBER in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/sets&step=15)

</details>

`SPOP` removes a random member and returns it, for example to draw a winner or to hand out work items exactly once. The set shrinks to five members. Your reply will differ from the one shown.

```bash
SPOP ds:genre:any
```

![What SPOP does: SPOP removes one random member and returns it: the set shrinks to five](/static/diagrams/lessons/01-data-structures/sets/step-16.svg)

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
