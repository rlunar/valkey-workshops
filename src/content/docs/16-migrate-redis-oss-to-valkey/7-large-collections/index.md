---
title: 7. Large collections
sidebar:
  order: 1770
---

## Outcome

You can find what each method does with keys of 1,000,000 elements: which skip them, and how long each blocks the servers.

**Time:** 10 minutes

## Real-life use case

One sorted set of a million members is enough to break a migration plan. A key-by-key tool may skip it without a word, or block the server for half a second while it serializes it, and every other client on that node waits.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/large-collections" title="RIOT skips five 1,000,000-element keys by default; without the limit it copies them, and DUMP and RESTORE block each side" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/large-collections">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    redis[("redis-1<br/>13 – 94 MB per key")]
    riot["RIOT<br/>10 MB limit"]
    slow[["SLOWLOG<br/>> 10 ms"]]
    valkey[("valkey-1<br/>RESTORE")]
    redis -->|"skipped"| riot
    riot -->|"MEM_LIMIT=0"| valkey
    valkey -->|"blocked"| slow
```

</details>

## Do it

<!-- cli-only: the lab's Redis and Valkey servers run on a private Docker network with no published ports, so Valkey Admin cannot reach them; `./lab.sh cli` runs valkey-cli inside that network -->

1. Load five keys of 1,000,000 elements each (a hash, list, set, sorted set and stream; 13 to 94 MB of memory each). Loading takes about 10 seconds:

```bash
./lab.sh down && ./lab.sh up && ./lab.sh load big --elements 1000000
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] Removed every lab container, volume and the migration-lab network
[lab] Source ready: Redis OSS 7.2 standalone (TLS=off, ACL=off)
[lab] Target nodes ready: Valkey 9.2 (empty, not yet wired)
loaded 5 keys (big) in 7.9s
```

</details>

2. Copy them with RIOT's defaults:

```bash
./lab.sh migrate riot
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] RIOT v4.0.4 replicate --mode=scan struct=off mem-limit=10MB (default)
[lab] RIOT finished in 3s
checked 5 keys in 0.0s: source 5, target 0
types: hash 1, list 1, set 1, stream 1, zset 1
problems: missing 5
RESULT: MISMATCH
```

</details>

RIOT exited successfully, and its own comparison did not report the missing keys: `--mem-limit` defaults to 10 MB and skips every key above it.

3. Copy them again without the limit (about 30 seconds):

```bash
./lab.sh down && ./lab.sh up && ./lab.sh load big --elements 1000000
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] Removed every lab container, volume and the migration-lab network
[lab] Source ready: Redis OSS 7.2 standalone (TLS=off, ACL=off)
[lab] Target nodes ready: Valkey 9.2 (empty, not yet wired)
loaded 5 keys (big) in 8.0s
```

</details>

```bash
env MEM_LIMIT=0 ./lab.sh migrate riot
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] RIOT v4.0.4 replicate --mode=scan struct=off mem-limit=0
[lab] RIOT finished in 4s
checked 5 keys in 24.9s: source 5, target 5
types: hash 1, list 1, set 1, stream 1, zset 1
RESULT: MATCH
```

</details>

4. See the price in each server's slowlog (commands over 10 ms):

```bash
./lab.sh slowlog
```

<details class="vk-expand"><summary>Expected output</summary>

```text
== redis-1
      386.0 ms  EVALSHA 3e0559db4bdea429b2ee106826a5a4297f40c89c 1 big:hash DUMP 0 5
      319.4 ms  DUMP big:hash
      204.1 ms  EVALSHA 3e0559db4bdea429b2ee106826a5a4297f40c89c 1 big:set DUMP 0 5
      168.2 ms  DUMP big:set
      106.9 ms  EVALSHA 3e0559db4bdea429b2ee106826a5a4297f40c89c 1 big:zset DUMP 0 5
       50.4 ms  DUMP big:zset
       47.4 ms  EVALSHA 3e0559db4bdea429b2ee106826a5a4297f40c89c 1 big:stream DUMP 0 5
       24.6 ms  EVALSHA 3e0559db4bdea429b2ee106826a5a4297f40c89c 1 big:list DUMP 0 5
== valkey-1
      315.7 ms  RESTORE big:zset 0 … REPLACE
      265.5 ms  RESTORE big:hash 0 … REPLACE
      195.3 ms  RESTORE big:set 0 … REPLACE
       56.0 ms  RESTORE big:stream 0 … REPLACE
       16.4 ms  RESTORE big:list 0 … REPLACE
```

</details>

Your times differ. Each `DUMP` of a large key (inside RIOT's Lua wrapper, then on its own) blocked Redis for hundreds of milliseconds, and each `RESTORE` blocked Valkey as long; every other client of that node waited.

## Check

The five keys match now, every element:

```bash
./lab.sh verify
```

<details class="vk-expand"><summary>Expected output</summary>

```text
checked 5 keys in 24.9s: source 5, target 5
types: hash 1, list 1, set 1, stream 1, zset 1
RESULT: MATCH
```

</details>

## Why it works

Every key-by-key method holds the server's single command thread for the whole `DUMP` or `RESTORE` of a key, so time grows with the largest key, not the average. Measured on a 32-core host: native replication never blocked either side for more than 10 ms; RedisShake's `RESTORE` blocked Valkey up to 390 ms; RIOT's struct mode read the 1,000,000-entry stream in one Lua call that blocked Redis for 3.6 seconds. Before a migration, find large keys with `valkey-cli --bigkeys` and `--memkeys`. A serialized value above the target's `proto-max-bulk-len` (512 MB by default) cannot be sent with `RESTORE` at all: RIOT fails after retrying, and RedisShake splits it into per-element commands only when `target_redis_proto_max_bulk_len` matches the target's limit.

## Next

[8. Sustained writes](../8-sustained-writes/)
