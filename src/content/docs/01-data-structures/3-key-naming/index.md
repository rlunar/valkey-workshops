---
title: 3. Key naming
sidebar:
  order: 230
---

## Outcome

You can design a key taxonomy, name keys by it so that one application's data groups together, and find or delete any level of it by pattern.

**Time:** 8 minutes

## Real-life use case

Several services often share one Valkey cluster: the catalog, the player and the billing team all write keys. A naming rule such as `app:type:id:field` keeps them apart, lets an on-call engineer find one customer's keys, and lets each team clean up only its own.

### What a taxonomy is

A **taxonomy** is a classification in levels, from the broadest group to the most specific item, where every item sits in exactly one place. A library shelves a book by subject, then sub-subject, then author; biology classifies a lion as animal, mammal, cat, lion. Two things make it a taxonomy rather than a list of labels: the levels always come in the **same order**, and each level uses a **fixed vocabulary** (always `movie`, never `film` or `movies`).

Valkey has no tables, schemas or folders: every key is one string in one flat keyspace. A taxonomy puts the structure back into the names. Each segment of a key is one level, and the separator `:` marks where a level ends:

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming-taxonomy" title="Each key name is a path down one taxonomy, from the application to the attribute; a pattern that stops at a level selects everything below it" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming-taxonomy">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    app[["ds<br/>1 · application"]]
    movie[["movie<br/>2 · entity type"]]
    user[["user<br/>2 · entity type"]]
    m603[["603<br/>3 · id"]]
    m604[["604<br/>3 · id"]]
    u42[["42<br/>3 · id"]]
    t603[["title<br/>4 · attribute"]]
    t604[["title<br/>4 · attribute"]]
    plan[["plan<br/>4 · attribute"]]
    app --> movie
    app --> user
    movie --> m603
    movie --> m604
    user --> u42
    m603 --> t603
    m604 --> t604
    u42 --> plan
```

</details>

### The Valkey Flix taxonomy

| Level | Answers | Vocabulary | Examples |
| --- | --- | --- | --- |
| 1. Application | Whose key is it? | `flix` (the app), `ds` (these lessons) | `flix:`, `ds:` |
| 2. Entity type | What kind of thing? | singular nouns: `movie`, `user`, `genre`, `account`, `events` | `ds:movie:`, `ds:user:` |
| 3. Identifier | Which one? | the source system's id: the TMDB id, the user id | `ds:movie:603:` |
| 4. Attribute or sub-entity | Which part of it? | lowercase nouns: `title`, `plan`, `recent`, `rentals` | `ds:movie:603:title`, `ds:user:42:recent` |
| 5. Time bucket (optional) | Which period? | ISO dates, last | `ds:uniq:movie:603:2026-11-27` |

Rules that keep the taxonomy usable:

- **Broad to specific, always in this order.** A pattern can only stop at a level boundary, so the order decides what you can select: `ds:movie:*` works because the type comes before the id.
- **One word per idea.** Lowercase, singular, no spaces. Two spellings of one type split it into two branches that no single pattern finds.
- **Ids are data, not vocabulary.** Put them in their own level, so `ds:movie:*:title` is still a pattern over every movie.
- **Counters and indexes are types too.** A view counter is `ds:views:movie:603`: the type is `views`, and the rest says what it counts.
- **Write it down.** One table like the one above, in the repository, so every team adds keys to the same tree.

### Dos and don'ts

| Do | Don't | Why |
| --- | --- | --- |
| Start every key with the application: `flix:movie:603` | Write bare names such as `movie:603` or `603` | Without level 1, two services that share a cluster overwrite each other, and no pattern selects one service's keys |
| Use one separator, `:`, everywhere | Mix `.`, `/`, `_` and `-` as separators | Patterns and the Key Browser split on one character; `ds:movie.603` is a different branch from `ds:movie:603` |
| Lowercase, singular type names: `movie`, `user` | `Movie`, `movies` and `film` for the same type | Names are case-sensitive bytes: three spellings are three branches that no single pattern finds |
| Use a stable id from the source system: `ds:movie:603` (the TMDB id) | Put changing values in the name: `ds:movie:the-matrix`, `ds:user:alice@example.com` | A title or an email changes; the key would have to be renamed everywhere, and an email in a name is personal data |
| Encode or reject `:`, `*`, `?`, `[`, spaces and newlines in values that come from users before they become part of a name | Build names from raw user input: `"ds:user:" + username` | A username `bob:smith` adds a level, and `*` also matches `:`, so `ds:user:*:plan` returns it as a user; `*` or `?` in a name breaks `MATCH` patterns unless escaped (`\*`) |
| Keep names readable: `ds:user:42:plan` | Cryptic abbreviations such as `ds:u42p` before you have measured a memory problem | The 8 bytes saved per key matter only at millions of keys; an unreadable name costs every engineer who debugs it |
| Group many small fields of one thing in a hash: `HSET ds:movie:603 title … year …` | One string key per tiny field when you always read them together | Every key has its own overhead: 100 small string keys used 3,200 bytes, the same data as one hash with 100 fields 920 bytes (lesson 7) |
| Put time buckets last, as ISO dates: `ds:uniq:movie:603:2026-11-27` | `27-11-2026` or epoch seconds in the middle of the name | ISO dates sort in time order, and a pattern such as `ds:uniq:movie:603:2026-11-*` selects a month |
| Put a version in the name when the value's format changes: `ds:cache:v2:movie:603` | Change the format of values in place under the same names | Old and new readers can run side by side, and the old version can be deleted by pattern |
| In a cluster, put braces around the level that groups keys: `ds:{user:42}:plan`, `ds:{user:42}:recent` | Braces around the application (`{ds}:user:42:plan`), or no braces for keys a transaction touches together | Valkey hashes only the part inside braces: `{user:42}` keeps one user's keys in one slot (15880) for `MULTI` and scripts; `{ds}` puts every key of the application in one slot and one node |
| Find keys with `SCAN … MATCH`, a page at a time | `KEYS ds:*` on a server that serves traffic | `KEYS` reads the whole keyspace in one command and blocks every other client until it ends |
| Give temporary keys a TTL and a type that says so: `ds:cache:movie:603` | Mix cached copies and source data under the same type | You can tell at a glance which keys are safe to lose, and clean a whole type by pattern |
| Keep personal data and passwords out of names; treat a session id in a name as a credential | `ds:user:alice@example.com`, `ds:login:alice:hunter2` | Key names appear in `SCAN` replies, `MONITOR`, the slow log, Valkey Admin and application logs. Sessions are found by their id (the Sessions module), so limit who may run `SCAN`, `KEYS` and `MONITOR` with ACLs |

Each command in **Do it** adds a leaf to this tree or selects a branch of it.

<!-- flix:start -->
**In Valkey Flix.** Every key the app touches follows one naming scheme: `flix:` for the app's own catalog and activity, `ds:` for the lessons, so each can be found, counted and deleted on its own. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-03" title="Valkey Flix after lesson 3: the app reads 1 kind of data structure from Valkey; this lesson adds ds:movie:603:title to the strings" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-03">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    viewer(["Viewer<br/>browser"])
    app["Valkey Flix<br/>Streamlit app"]
    valkey[("Valkey Bundle<br/>127.0.0.1:16379")]
    strings[["Strings<br/>titles · views · locks"]]
    viewer -->|"pages"| app
    app -->|"GLIDE"| valkey
    valkey --> strings
```

</details>

<!-- flix:end -->

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming" title="Three keys in one flat keyspace; SCAN MATCH ds:movie:* reads the two movie keys" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["SET ds:movie:603:title 'The Matrix'<br/>→ OK"]
    s2["SET ds:movie:604:title 'The Matrix Reloaded'<br/>→ OK"]
    s3["SET ds:user:42:plan premium<br/>→ OK"]
    s4["SCAN 0 MATCH ds:movie:* COUNT 1000<br/>→ 1) '0'"]
    s5["MEMORY USAGE ds:user:42:plan<br/>→ (integer) 40"]
    s6["SET ds:u42p premium<br/>→ OK"]
    s7["MEMORY USAGE ds:u42p<br/>→ (integer) 32"]
    s8["DEL ds:u42p<br/>→ (integer) 1"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
    s6 --> s7
    s7 --> s8
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming.mp4). Recorded with rrweb on the workshop instance.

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

2. Create keys for two entity types:

Adds the first leaf of the taxonomy: level 1 `ds`, level 2 `movie`, level 3 `603`, level 4 `title`, joined by `:`. Valkey does not interpret the colons: to the server this is one 18-byte string, and the levels exist for people, for patterns and for tools such as the Key Browser.

```bash
SET ds:movie:603:title "The Matrix"
```

![What SET does: The name carries the structure: prefix ds, type movie, id 603, field title](/static/diagrams/lessons/01-data-structures/key-naming/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming/01.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming/01.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming&step=1)

</details>

A second leaf on the same branch: only level 3, the id, changes. Both keys now match `ds:movie:*`, the pattern that stops at level 2.

```bash
SET ds:movie:604:title "The Matrix Reloaded"
```

![What SET does: Same pattern, another id: keys of one type share a prefix](/static/diagrams/lessons/01-data-structures/key-naming/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming/02.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming/02.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming&step=2)

</details>

A new branch under the same application: level 2 is `user` instead of `movie`. One pattern can now select movies and another users, and `ds:*` still selects both.

```bash
SET ds:user:42:plan premium
```

![What SET does: Another entity type under the same prefix; only the type segment differs](/static/diagrams/lessons/01-data-structures/key-naming/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming/03.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming/03.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming&step=3)

</details>

3. Find the movie keys by pattern. `SCAN` walks the keyspace a few keys at a time; `KEYS ds:*` would block the server while it reads every key.

Selects the `movie` branch of the taxonomy: `SCAN` walks the keyspace in batches and returns only the names that match `ds:movie:*`, so the user key is left out. `COUNT 1000` is a hint for the work per call, not a limit on results, and the cursor 0 in the reply means the scan is complete.

```bash
SCAN 0 MATCH ds:movie:* COUNT 1000
```

![What SCAN does: SCAN returns a cursor (0: done) and only the names that match the pattern](/static/diagrams/lessons/01-data-structures/key-naming/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "ds:movie:603:title"
   2) "ds:movie:604:title"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming/04.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming/04.mp4)

[Watch SCAN in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming&step=4)

</details>

In Valkey Admin, choose **Key Browser** (the key icon) and expand **ds**. The browser splits names on `:` into folders.

<img src="/static/img/en/01-data-structures/admin/key-browser-tree.png" alt="Valkey Admin Key Browser with the ds folder expanded into movie, user, views and other folders" width="800" loading="lazy" decoding="async" />

4. Compare the memory of a long and a short name:

Reports the bytes used by the key: its name, its value and the bookkeeping for the key itself. The name counts, because Valkey stores the full key string for every key.

```bash
MEMORY USAGE ds:user:42:plan
```

![What MEMORY does: MEMORY USAGE counts the key name, the value and the key's overhead: 40 bytes](/static/diagrams/lessons/01-data-structures/key-naming/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 40
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming/05.mp4" aria-label="Valkey Admin sending MEMORY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch MEMORY in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming/05.mp4)

[Watch MEMORY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming&step=5)

</details>

Stores the same value under a 7-byte name instead of the 15-byte one. The value is identical, so any difference in size comes from the name.

```bash
SET ds:u42p premium
```

![What SET does: The same value under a 7-byte name instead of 15 bytes](/static/diagrams/lessons/01-data-structures/key-naming/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming/06.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming/06.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming&step=6)

</details>

The reply is 8 bytes smaller than before, the same as the 8 bytes dropped from the name. At a few keys this is nothing; at millions it adds up, which is why readable beats clever until scale demands otherwise.

```bash
MEMORY USAGE ds:u42p
```

![What MEMORY does: The shorter name saves exactly the 8 bytes it dropped](/static/diagrams/lessons/01-data-structures/key-naming/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 32
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming/07.mp4" aria-label="Valkey Admin sending MEMORY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch MEMORY in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming/07.mp4)

[Watch MEMORY in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming&step=7)

</details>

Removes the experiment key so that only the readable names remain. The reply 1 is the number of keys deleted.

```bash
DEL ds:u42p
```

![What DEL does: DEL removes the experiment; the readable names stay](/static/diagrams/lessons/01-data-structures/key-naming/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming/08.mp4" aria-label="Valkey Admin sending DEL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch DEL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming/08.mp4)

[Watch DEL in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/key-naming&step=8)

</details>

## Check

Only the user key matches the user pattern (your list can include keys from other lessons):

```bash
SCAN 0 MATCH ds:user:* COUNT 1000
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "ds:user:42:plan"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/key-naming/09.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/key-naming/09.mp4)

</details>

## Why it works

Valkey has no tables or folders: a key is a byte string, and the structure lives only in the name. A taxonomy gives every key one place in a tree: application, entity type, id, attribute, separated by `:` and always in that order. Because `MATCH` patterns and the Key Browser both work on name prefixes, each level of the tree is something you can list, count or delete on its own (`ds:*`, `ds:movie:*`, `ds:movie:603:*`). Keep the names readable; 8 bytes saved per key is 8 MB per million keys, which matters only at large scale. In a cluster, braces such as `ds:{user:42}:plan` put related keys in the same hash slot: put the braces around the level that groups them (here the user), which the Valkey topologies module covers.

## Next

[4. Strings: caching values](../4-strings-caching/)
