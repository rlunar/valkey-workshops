---
title: 4. RDB snapshot
sidebar:
  order: 1740
---

## Outcome

You can copy a Redis snapshot file into Valkey, and say which writes and layouts a snapshot does not carry.

**Time:** 8 minutes

## Real-life use case

A small cache with a maintenance window, or two servers with no network path between them: stop the writes, take a snapshot, start Valkey from the file. It is the simplest method, and the only one that needs nothing but a file copy.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/rdb-snapshot" title="BGSAVE writes dump.rdb on Redis; the file is copied into valkey-1's data directory, and Valkey loads it at start" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/rdb-snapshot">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    redis[("redis-1<br/>BGSAVE")]
    file[["dump.rdb<br/>2.2 MB"]]
    valkey[("valkey-1<br/>loads at start")]
    redis -->|"BGSAVE"| file
    file -->|"copy, start"| valkey
```

</details>

## Do it

<!-- cli-only: the lab's Redis and Valkey servers run on a private Docker network with no published ports, so Valkey Admin cannot reach them; `./lab.sh cli` runs valkey-cli inside that network -->

1. Back to a standalone lab without TLS or ACLs:

```bash
./lab.sh down
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] Removed every lab container, volume and the migration-lab network
```

</details>

```bash
export TOPOLOGY=standalone TLS=off ACL=off
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

```bash
./lab.sh up && ./lab.sh load mixed --keys 20000
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] Source ready: Redis OSS 7.2 standalone (TLS=off, ACL=off)
[lab] Target nodes ready: Valkey 9.2 (empty, not yet wired)
loaded 20,001 keys (mixed) in 0.3s
```

</details>

2. Migrate. `migrate rdb` runs `BGSAVE` on `redis-1`, waits for `LASTSAVE` to change, copies `/data/dump.rdb` out of the Redis container, stops `valkey-1`, places the file in its data directory, starts it, and verifies:

```bash
./lab.sh migrate rdb
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] BGSAVE on redis-1: 2160015 bytes
[lab] BGSAVE, copy and valkey-1 restart with the Redis RDB took 2s
checked 20,001 keys in 4.2s: source 20,001, target 20,001
types: hash 3,334, list 3,333, set 3,333, stream 3,334, string 3,334, zset 3,333
RESULT: MATCH
```

</details>

## Check

Valkey started with Redis's keys:

```bash
./lab.sh status
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NODE                 ENGINE     ROLE     DETAIL
redis-1              redis      master   keys=20001 (7.2.17)
valkey-1             valkey     master   keys=20001 (9.2.1)
```

</details>

## Why it works

Valkey 7.2 to 9.2 all load Redis 7.2 RDB files, and TTLs survive because the file stores each key's absolute expiry time. What a snapshot misses: **writes after `BGSAVE`** (stop them first, which makes this the downtime option); **the cluster layout** (each shard's file holds only its keys, so with `TOPOLOGY=cluster` the lab loads the three files into a new Valkey cluster with RedisShake's rdb reader, lesson 6); and **time**: downtime grows with the dataset, through the save, the copy and the load. Keys that expire while the file is in transit are dropped when Valkey loads it.

## Next

[5. RIOT](../5-riot/)
