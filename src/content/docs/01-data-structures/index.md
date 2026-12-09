---
title: Core data structures
sidebar:
  order: 200
---

![Module 01: Core data structures. From strings to streams on a streaming service's data](/static/img/heroes/01-data-structures.svg)

A streaming service needs more than a key-value lookup: cached pages, view counters, movie records, rentals that expire, inherited playback settings, "continue watching" rows, genres, top-10 charts, active users, unique viewers, nearby airports, live notifications, playback events, and updates that must happen together. In 29 short lessons (about 4 hours) you build each one with the Valkey data structure that fits it, in Valkey Admin or `valkey-cli`.

**Level:** 100-200 · **Before you start:** [Getting started](../00-getting-started/), lesson 4 (the **Workshop** connection) · **Server:** Valkey 9.2 (Valkey Bundle, `127.0.0.1:16379`)

## Architecture

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/architecture" title="The home page, the player and the workers of a streaming service all use one Valkey server, each with the data structure that fits" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/architecture">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    web(["Home page<br/>rows · charts"])
    player(["Player<br/>plays · rentals"])
    workers["Workers<br/>encoding · billing"]
    valkey[("Valkey Bundle<br/>ds:* keys")]
    s1[["strings · hashes<br/>cache · movies"]]
    s2[["lists · sets · zsets<br/>rows · genres · top 10"]]
    s3[["streams · pub/sub<br/>events"]]
    web --> valkey
    player --> valkey
    workers --> valkey
    valkey --> s1
    valkey --> s2
    valkey --> s3
```

</details>

## Lessons

| Lesson | You can | Time |
| --- | --- | --- |
| [1. Keys, TTL and lifecycle](1-keys-and-ttl/) | Store a value under a key, give it a lifetime, keep or clear that lifetime, and delete it | 7 min |
| [2. Copy, rename and find keys](2-key-operations/) | Copy and rename keys safely, set an expiry at a point in time, see when a key was last used, and find keys by type | 7 min |
| [3. Key naming](3-key-naming/) | Name keys so that one application's data groups together, can be found by pattern, and can be deleted safely | 6 min |
| [4. Strings: caching values](4-strings-caching/) | Cache a JSON document with a TTL, extend or remove the TTL as you read, write several keys at once only if none exists, and swap a value while reading the old one | 8 min |
| [5. Strings: counters and locks](5-strings-counters/) | Count with `INCR`, `INCRBY`, `DECR` and `INCRBYFLOAT` without read-modify-write races, and take a lock that only one worker gets and that expires on its own | 7 min |
| [6. Strings: SET, APPEND and byte ranges](6-string-encodings/) | Tell `SET` and `APPEND` apart, edit part of a string in place, see how Valkey stores it, and store binary bytes | 7 min |
| [7. Hashes: objects](7-hashes/) | Store a movie as a hash, read only the fields you need, update or add one field without rewriting the others, and scan a large hash | 9 min |
| [8. Hash field expiration](8-hash-field-expiration/) | Give each field of a hash its own TTL, read a field's remaining time, and remove or keep a field's expiry | 7 min |
| [9. Path Hash: paths with fields](9-path-hash-paths/) | Store fields at many paths inside one Path Hash key, list and count a subtree, and delete a whole branch with one command | 8 min |
| [10. Path Hash: longest-prefix lookups](10-path-hash-prefixes/) | Resolve a setting from the most specific path that defines it, with one `PHPREFIXES` call | 7 min |
| [11. Lists: recently watched](11-lists/) | Keep a fixed-length, newest-first list per user, insert at either end or in the middle, and move items between lists | 9 min |
| [12. Lists: blocking pops and moves](12-lists-blocking/) | Wait for an item with a timeout instead of polling, move an item to an in-progress list in one step, and pop from whichever of several lists has items | 7 min |
| [13. Sets: tags and membership](13-sets/) | Tag movies with sets, answer "in both", "in either" and "not yet watched" with one command each, save the results, and sample members | 9 min |
| [14. Sorted sets: ranking](14-sorted-sets/) | Rank movies by plays, read the top N, find one movie's rank, and read a score range | 8 min |
| [15. Sorted sets: combine, pop and autocomplete](15-sorted-sets-combine/) | Combine weekly charts with weights, save a slice of a chart, pop the best or worst entries, and use a sorted set for prefix autocomplete | 9 min |
| [16. Bitmaps: daily active users](16-bitmaps/) | Record daily active users with one bit each, count and search bit ranges, and combine days with `BITOP` | 9 min |
| [17. HyperLogLog: count unique viewers](17-hyperloglog/) | Count distinct viewers in about 12 KB per counter, merge counters, and compare the error and the memory with a set | 7 min |
| [18. Geospatial: nearby airports](18-geospatial/) | Store places by longitude and latitude, measure distances, find and save the places within a radius, and read their geohashes | 9 min |
| [19. Pub/Sub: broadcast events](19-pubsub/) | Broadcast a message to every connected subscriber, subscribe by pattern, see that a message with no subscriber is lost, and use sharded channels | 8 min |
| [20. Streams: append, read and trim](20-streams-append/) | Append events to a stream with automatic or explicit IDs, read ranges by ID or time, delete single entries, and cap the stream by length or by age | 9 min |
| [21. Streams: follow new entries](21-streams-read/) | Read entries after an ID you saw, read several streams in one call, and wait on the server for the next entry instead of polling | 7 min |
| [22. Streams: consumer groups](22-streams-groups/) | Create a consumer group, let two workers share a stream's entries, acknowledge processed entries, see what is pending and how far behind a group is, and give a second service its own group | 9 min |
| [23. Streams: recover stuck entries](23-streams-recovery/) | Find entries a crashed worker never acknowledged, claim them for a healthy worker, move a poison message to a dead-letter stream, and replay a group from the beginning | 9 min |
| [24. Streams and Kafka](24-streams-and-kafka/) | Map Kafka's topics, partitions, offsets, consumer groups and retention onto Valkey streams, partition a stream with hash tags, and decide which of the two fits a workload | 10 min |
| [25. Transactions: MULTI and EXEC](25-transactions/) | Queue several commands and run them as one unit with `MULTI` / `EXEC`, cancel a queue with `DISCARD`, and tell a command error from a queuing error | 8 min |
| [26. Optimistic locking with WATCH](26-optimistic-locking/) | Read a value, decide, and write only if nobody changed the value in between, with `WATCH`, `MULTI` and `EXEC` | 8 min |
| [27. Lua scripts](27-lua-scripts/) | Run a check-and-write as one Lua script on the server with `EVAL`, pass it keys and arguments, and call it by its SHA1 digest with `EVALSHA` | 8 min |
| [28. Functions](28-functions/) | Store a library of named Lua functions in Valkey, call them with `FCALL`, run read-only ones with `FCALL_RO`, and delete the library | 8 min |
| [29. Batch commands and clean up](29-batch-commands/) | Measure how much batching saves on the same workload, and delete every key this module created | 8 min |

Every key starts with `ds:`, and the last lesson deletes them all. The lessons build on each other only where they say so (lesson 10 uses lesson 9's key), so you can pick any subset. Each lesson's diagram shows what every command does to the data: open it and step through, or follow the **Watch … in the diagram** link under each command's response.

## Choose a structure

| You need to | Use |
| --- | --- |
| Read or replace a whole value, count | String |
| Read or update fields of one object | Hash |
| Inherit settings down a path, longest-prefix match | Path Hash |
| Keep items in insertion order, push and pop at the ends | List |
| Test membership, intersect or subtract groups | Set |
| Order by a score, read ranks and ranges | Sorted set |
| One yes/no flag per numeric id | Bitmap |
| Count distinct items approximately, in fixed memory | HyperLogLog |
| Find places near a point | Geospatial |
| Notify whoever is connected now | Pub/Sub |
| Keep an event log that workers read and confirm | Stream |
| Run several commands with nothing in between | Transaction, Lua script or function |

Later modules apply these structures: [Valkey Search](../03-valkey-search/) indexes hashes and JSON, Caching uses strings, Sessions uses hashes with field expiration, Leaderboards uses sorted sets, and Queues and Streams build on lists and streams.
