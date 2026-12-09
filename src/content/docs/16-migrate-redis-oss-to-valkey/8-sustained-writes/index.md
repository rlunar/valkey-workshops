---
title: 8. Sustained writes
sidebar:
  order: 1780
---

## Outcome

You can run a migration while the source takes 5,000 writes per second, and see which methods keep every write.

**Time:** 10 minutes

## Real-life use case

A live migration happens while the application writes. A method that follows the source through replication sees every write in order; one that follows keyspace notifications can miss some, silently.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/sustained-writes" title="Under 5,000 writes per second, native replication matches every key; RIOT live mode misses keys written during the copy" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/sustained-writes">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    writes(["writes.py<br/>5,000 writes/s"])
    redis[("redis-1<br/>source")]
    native[("Replica<br/>ordered stream")]
    riot["RIOT live<br/>notifications"]
    writes -->|"INCR, SET …"| redis
    redis -->|"PSYNC"| native
    redis -->|"Pub/Sub"| riot
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/sustained-writes-sequence" title="The writes run during the copy; verification waits until they stop and the method has drained" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/sustained-writes-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant writes as writes.py
    participant redis as redis-1
    participant valkey as valkey-1
    participant you as You
    Note left of writes: t = 0
    you->>writes: ./lab.sh live <method> 5000 60
    writes->>redis: INCR, HSET, RPUSH, XADD, SET + PEXPIRE
    Note left of writes: t = 3 s
    redis->>valkey: migrate during the writes
    Note left of writes: t = 60 s
    writes->>writes: stop
    you->>valkey: drain, then verify every key
```

</details>

## Do it

<!-- cli-only: the lab's Redis and Valkey servers run on a private Docker network with no published ports, so Valkey Admin cannot reach them; `./lab.sh cli` runs valkey-cli inside that network -->

1. `./lab.sh live <method> <writes/s> <seconds>` starts a write load against the source (hot counters with `INCR`, growing hashes, a list and a stream, and new strings, a tenth of them with a TTL), migrates during it, and verifies once the load has stopped and the method has drained. Start with native replication:

```bash
./lab.sh down && ./lab.sh up && ./lab.sh load mixed --keys 20000
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] Removed every lab container, volume and the migration-lab network
[lab] Source ready: Redis OSS 7.2 standalone (TLS=off, ACL=off)
[lab] Target nodes ready: Valkey 9.2 (empty, not yet wired)
loaded 20,001 keys (mixed) in 0.3s
```

</details>

```bash
./lab.sh live native 5000 60
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] valkey-1: REPLICAOF redis-1 6379
[lab] Full sync finished in 6s; streaming writes until cutover
[lab] Streaming live writes; waiting for the write load to finish before cutover
sent 306,000 writes in 60.0s (5,100/s)
checked 80,223 keys in 12.7s: source 80,223, target 80,223
types: hash 3,354, list 3,334, set 3,333, stream 3,335, string 63,534, zset 3,333
RESULT: MATCH
[lab] valkey-1 promoted to primary; point clients at valkey-1 (redis-1 stays paused for 30s)
```

</details>

2. Now RIOT's live mode, which copies the keyspace and then follows keyspace notifications (the lab enables `notify-keyspace-events KEA`):

```bash
./lab.sh down && ./lab.sh up && ./lab.sh load mixed --keys 20000
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] Removed every lab container, volume and the migration-lab network
[lab] Source ready: Redis OSS 7.2 standalone (TLS=off, ACL=off)
[lab] Target nodes ready: Valkey 9.2 (empty, not yet wired)
loaded 20,001 keys (mixed) in 0.3s
```

</details>

```bash
env MODE=live ./lab.sh live riot 5000 60
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] RIOT v4.0.4 replicate --mode=live struct=off mem-limit=10MB (default)
[lab] RIOT finished in 89s
checked 80,223 keys in 14.7s: source 80,223, target 75,103
types: hash 3,354, list 3,334, set 3,333, stream 3,335, string 63,534, zset 3,333
problems: missing 5,120
RESULT: MISMATCH
```

</details>

Your count of missing keys differs. They are new strings written with `SET` and given a TTL with `PEXPIRE` right after, a common cache write.

## Check

Run the verifier again: the missing keys stay missing, because nothing records what a subscriber missed:

```bash
./lab.sh verify
```

<details class="vk-expand"><summary>Expected output</summary>

```text
checked 80,223 keys in 13.8s: source 80,223, target 75,103
types: hash 3,354, list 3,334, set 3,333, stream 3,335, string 63,534, zset 3,333
problems: missing 5,120
  missing: live:str:114004 string
…
```

</details>

## Why it works

Keyspace notifications are Pub/Sub messages: the server sends them and forgets them, and drops them for a subscriber that falls behind or reconnects. Measured for 60 seconds on a 32-core host: at 51,000 writes per second, native replication and RedisShake's sync reader matched all 620,223 keys, RedisShake's scan reader with `ksn` and `rewrite` matched at 39,180 writes per second, and RIOT's live mode missed 24,854 keys and wrote 20 wrong values. A 1,000,000-event queue (`EVENT_QUEUE=1000000`) did not help. Use replication, or RedisShake's sync reader, for live cutovers, and verify independently of the tool.

## Next

[9. Choose a method, and clean up](../9-choose-a-method/)
