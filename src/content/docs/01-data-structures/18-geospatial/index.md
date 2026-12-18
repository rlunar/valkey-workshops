---
title: "18. Geospatial: nearby airports"
sidebar:
  order: 380
---

## Outcome

You can store places by longitude and latitude, measure distances, find and save the places within a radius, and read their geohashes.

**Time:** 9 minutes

## Real-life use case

Store locators, ride hailing and "flights from airports near you" all start with "what is close to this point?". Valkey answers it from memory in microseconds; the airline in the caching modules uses the same airports.

<!-- flix:start -->
**In Valkey Flix.** A streaming service picks the nearest content cache or shows nearby events. The lesson stores airports as those places; Valkey Flix does not use this structure. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-18" title="Valkey Flix after lesson 18: the app reads 7 kinds of data structure from Valkey; this lesson adds ds:airports to the bitmaps · hll · geo" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-18">Open the animated diagram on its own page</a></figcaption></figure>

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
    counting[["Bitmaps · HLL · Geo<br/>active · unique"]]
    viewer -->|"pages"| app
    app -->|"GLIDE"| valkey
    valkey --> strings
    valkey --> hashes
    valkey --> pathhash
    valkey --> lists
    valkey --> sets
    valkey --> zsets
    valkey --> counting
```

</details>

<!-- flix:end -->

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/geospatial" title="Seven airports in a geo key; GEOSEARCH returns the three within 300 km of Seattle, nearest first" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/geospatial">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["GEOADD ds:airports -122.3088 47.4502 SEA -122.3790 37.6213 SFO -118.4085 33.9416 LAX -122.5975 45.5887 PDX -123.1840 49.1939 YVR -73.7781 40.6413 JFK 8.5622 50.0379 FRA<br/>→ (integer) 7"]
    s2["GEODIST ds:airports SEA PDX km<br/>→ '208.2229'"]
    s3["GEOSEARCH ds:airports FROMLONLAT -122.3321 47.6062 BYRADIUS 300 km ASC WITHDIST<br/>→ 1) 1) 'SEA'"]
    s4["GEOSEARCH ds:airports FROMMEMBER SFO BYRADIUS 1000 km ASC COUNT 2 WITHDIST<br/>→ 1) 1) 'SFO'"]
    s5["GEOSEARCHSTORE ds:airports:near-sea ds:airports FROMMEMBER SEA BYRADIUS 300 km ASC STOREDIST<br/>→ (integer) 3"]
    s6["GEOSEARCH ds:airports FROMMEMBER SEA BYRADIUS 300 km ASC COUNT 1 ANY<br/>→ 1) 'PDX'"]
    s7["GEOHASH ds:airports SEA PDX<br/>→ 1) 'c23jby13qq0'"]
    s8["TYPE ds:airports<br/>→ zset"]
    s9["ZSCORE ds:airports SEA<br/>→ '1558494491917086'"]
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

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/geospatial.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/geospatial.mp4). Recorded with rrweb on the workshop instance.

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

2. Add seven airports. The order is longitude, then latitude:

Each airport is longitude, latitude, then name. Valkey turns the pair into a 52-bit geohash and stores the airport as a sorted-set member with that number as its score. The reply counts only new members: adding an existing name again moves it and returns 0. An invalid coordinate pair is an error.

```bash
GEOADD ds:airports -122.3088 47.4502 SEA -122.3790 37.6213 SFO -118.4085 33.9416 LAX -122.5975 45.5887 PDX -123.1840 49.1939 YVR -73.7781 40.6413 JFK 8.5622 50.0379 FRA
```

![What GEOADD does: GEOADD stores each airport as a sorted-set member scored by its 52-bit geohash](/static/diagrams/lessons/01-data-structures/geospatial/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 7
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/geospatial/01.mp4" aria-label="Valkey Admin sending GEOADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GEOADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/geospatial/01.mp4)

[Watch GEOADD in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/geospatial&step=1)

</details>

`GEODIST` computes the distance between two members from their stored positions, in the unit you name (metres if you leave it out). The reply is quoted text. A member that does not exist gives nil, not an error.

```bash
GEODIST ds:airports SEA PDX km
```

![What GEODIST does: GEODIST computes the distance from the two stored positions, in km](/static/diagrams/lessons/01-data-structures/geospatial/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"208.2229"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/geospatial/02.mp4" aria-label="Valkey Admin sending GEODIST and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GEODIST in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/geospatial/02.mp4)

[Watch GEODIST in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/geospatial&step=2)

</details>

3. Find airports within 300 km of downtown Seattle, nearest first:

This searches a 300 km circle around downtown Seattle, a point that is not a member. Valkey reads the few score ranges that cover the circle, then filters by exact distance. `ASC` returns the nearest first and `WITHDIST` adds each distance, so every result is a member and its distance in km.

```bash
GEOSEARCH ds:airports FROMLONLAT -122.3321 47.6062 BYRADIUS 300 km ASC WITHDIST
```

![What GEOSEARCH does: GEOSEARCH reads the score ranges around the point, filters by distance, nearest first](/static/diagrams/lessons/01-data-structures/geospatial/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "SEA"
   2) "17.4394"
2) 1) "YVR"
   2) "187.4613"
3) 1) "PDX"
   2) "225.3135"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/geospatial/03.mp4" aria-label="Valkey Admin sending GEOSEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GEOSEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/geospatial/03.mp4)

[Watch GEOSEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/geospatial&step=3)

</details>

4. Search around a member instead of a point:

`FROMMEMBER` uses the stored position of an existing member as the centre, so you pass no coordinates. The centre is inside its own circle, at distance 0. `COUNT 2` keeps the two nearest, so PDX, about 886 km away and inside the radius, is cut from the reply.

```bash
GEOSEARCH ds:airports FROMMEMBER SFO BYRADIUS 1000 km ASC COUNT 2 WITHDIST
```

![What GEOSEARCH does: FROMMEMBER centres on SFO's stored position; COUNT 2 keeps the two nearest](/static/diagrams/lessons/01-data-structures/geospatial/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "SFO"
   2) "0.0000"
2) 1) "LAX"
   2) "543.8160"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/geospatial/04.mp4" aria-label="Valkey Admin sending GEOSEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GEOSEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/geospatial/04.mp4)

[Watch GEOSEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/geospatial&step=4)

</details>

5. Save a search result, and stop at the first match when any nearby airport will do:

The same kind of search, but the matches are written to a new key and the reply is how many were stored, SEA itself included. With `STOREDIST` the score is the distance in km, so the new sorted set is ordered by distance. Without it the new key keeps the geohash scores and stays a geo key.

```bash
GEOSEARCHSTORE ds:airports:near-sea ds:airports FROMMEMBER SEA BYRADIUS 300 km ASC STOREDIST
```

![What GEOSEARCHSTORE does: GEOSEARCHSTORE saves the matches as a new sorted set; STOREDIST scores them by km](/static/diagrams/lessons/01-data-structures/geospatial/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/geospatial/05.mp4" aria-label="Valkey Admin sending GEOSEARCHSTORE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GEOSEARCHSTORE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/geospatial/05.mp4)

[Watch GEOSEARCHSTORE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/geospatial&step=5)

</details>

With `COUNT 1 ANY`, Valkey stops at the first match it finds while scanning, and `ASC` sorts only what it found. The reply is PDX, 208 km away, even though SEA itself is at distance 0. Use `ANY` when any nearby place will do, and leave it out when you need the nearest.

```bash
GEOSEARCH ds:airports FROMMEMBER SEA BYRADIUS 300 km ASC COUNT 1 ANY
```

![What GEOSEARCH does: ANY stops at the first match found, not the nearest: PDX, though SEA is at 0 km](/static/diagrams/lessons/01-data-structures/geospatial/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "PDX"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/geospatial/06.mp4" aria-label="Valkey Admin sending GEOSEARCH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GEOSEARCH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/geospatial/06.mp4)

[Watch GEOSEARCH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/geospatial&step=6)

</details>

`GEOHASH` returns each member's position as the standard 11-character geohash string, which other tools understand. Places that share a prefix are close: SEA and PDX both start with `c2`. A shared prefix is a hint, not a distance; two close places can still differ early.

```bash
GEOHASH ds:airports SEA PDX
```

![What GEOHASH does: GEOHASH returns the standard 11-character string; SEA and PDX share the prefix c2](/static/diagrams/lessons/01-data-structures/geospatial/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "c23jby13qq0"
2) "c20g65pjrj0"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/geospatial/07.mp4" aria-label="Valkey Admin sending GEOHASH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GEOHASH in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/geospatial/07.mp4)

[Watch GEOHASH in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/geospatial&step=7)

</details>

6. Look under the hood:

There is no geo type. `TYPE` answers `zset`, because `GEOADD` wrote a sorted set. With seven short members, `OBJECT ENCODING` says `listpack`; it switches to a skiplist past 128 members or 64-byte names.

```bash
TYPE ds:airports
```

![What TYPE does: TYPE says zset: a geo key is an ordinary sorted set](/static/diagrams/lessons/01-data-structures/geospatial/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
zset
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/geospatial/08.mp4" aria-label="Valkey Admin sending TYPE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TYPE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/geospatial/08.mp4)

[Watch TYPE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/geospatial&step=8)

</details>

Every sorted-set command works on the key, so `ZSCORE` reads SEA's score: its 52-bit geohash as a whole number. Longitude and latitude bits are interleaved in it, which is why nearby places have nearby scores and `GEOSEARCH` can read ranges of scores.

```bash
ZSCORE ds:airports SEA
```

![What ZSCORE does: ZSCORE returns SEA's 52-bit geohash, the number GEOSEARCH reads ranges of](/static/diagrams/lessons/01-data-structures/geospatial/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"1558494491917086"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/geospatial/09.mp4" aria-label="Valkey Admin sending ZSCORE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZSCORE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/geospatial/09.mp4)

[Watch ZSCORE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/geospatial&step=9)

</details>

## Check

The stored position differs from the input in the fifth decimal place (under a metre):

```bash
GEOPOS ds:airports SEA
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "-122.30879813432693481"
   2) "47.45019935620544516"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/geospatial/10.mp4" aria-label="Valkey Admin sending GEOPOS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GEOPOS in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/geospatial/10.mp4)

</details>

## Why it works

`GEOADD` turns longitude and latitude into a 52-bit geohash and stores it as the member's score, so nearby places have nearby scores. `GEOSEARCH` reads the few score ranges that cover the search area and filters them by exact distance. Every sorted-set command works on a geo key, for example `ZREM` to remove an airport. Distances assume a spherical Earth, which is accurate to about 0.5%.

## Next

[19. Pub/Sub: broadcast events](../19-pubsub/)
