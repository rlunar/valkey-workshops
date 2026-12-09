---
title: 5. RIOT
sidebar:
  order: 1750
---

## Outcome

You can copy keys with RIOT v4.0.4, read its options, and see why its struct mode changes streams.

**Time:** 10 minutes

## Real-life use case

When replication is not possible, or only some keys should move, or they need new names, a tool that scans the source and writes each key to the target does the job. RIOT is one, from the original ElastiCache migration workshop; its defaults need care.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/riot" title="RIOT scans Redis, reads each key with DUMP (or native reads in struct mode) and writes it to Valkey" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/riot">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    redis[("Redis OSS 7.2<br/>SCAN, DUMP")]
    riot["RIOT v4.0.4<br/>reader, writer"]
    valkey[("Valkey<br/>RESTORE")]
    redis -->|"DUMP"| riot
    riot -->|"RESTORE"| valkey
```

</details>

## Do it

<!-- cli-only: the lab's Redis and Valkey servers run on a private Docker network with no published ports, so Valkey Admin cannot reach them; `./lab.sh cli` runs valkey-cli inside that network -->

1. RIOT is a Java tool built on the Lettuce client. The lab passes it an argument file (picocli reads `@/args/riot.args`), so the passwords stay in a `0600` file mounted read-only:

```text
--mode=scan
--compare=QUICK
--progress=LOG
--threads=4
--batch=50
--read-threads=1
redis://migrator:<password>@redis-1:6379
redis://migrator:<password>@valkey-1:6379
```

| Option | Effect |
| --- | --- |
| `--mode=scan \| live \| liveonly` | copy once; copy, then follow keyspace notifications; only follow (lesson 8) |
| `--struct` | write with each type's commands instead of `RESTORE` |
| `--mem-limit=<size>` | skip keys whose `MEMORY USAGE` is above it: default `10MB`, `0` for none (lesson 7) |
| `--compare=QUICK \| FULL \| NONE` | RIOT's own check after the copy |
| `--key-pattern`, `--key-type`, `--key-slots`, `--key-include`, `--key-exclude` | copy only some keys |
| `--key-proc`, `--ttl-proc`, `--[no-]ttls` | rename keys or change TTLs on the way |
| `--source-cluster`, `--target-cluster`; `rediss://` with `--cacert` | Cluster and TLS on either side |

The lab's settings become options: `MODE`, `STRUCT`, `MEM_LIMIT`. RIOT still prints a URI in full, password included, when it cannot parse it, so keep its output out of shared logs. Start from a fresh lab:

```bash
./lab.sh down && ./lab.sh up && ./lab.sh load mixed --keys 20000
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] Removed every lab container, volume and the migration-lab network
[lab] Source ready: Redis OSS 7.2 standalone (TLS=off, ACL=off)
[lab] Target nodes ready: Valkey 9.2 (empty, not yet wired)
loaded 20,001 keys (mixed) in 0.4s
```

</details>

```bash
./lab.sh migrate riot
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] RIOT v4.0.4 replicate --mode=scan struct=off mem-limit=10MB (default)
[lab] RIOT finished in 4s
checked 20,001 keys in 3.9s: source 20,001, target 20,001
types: hash 3,334, list 3,333, set 3,333, stream 3,334, string 3,334, zset 3,333
RESULT: MATCH
```

</details>

2. Now copy with struct mode, which writes each type with its own commands (`HSET`, `RPUSH`, `SADD`, `ZADD`, `XADD`):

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
env STRUCT=on ./lab.sh migrate riot
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] RIOT v4.0.4 replicate --mode=scan struct=on mem-limit=10MB (default)
[lab] RIOT finished in 4s
checked 20,001 keys in 3.9s: source 20,001, target 20,001
types: hash 3,334, list 3,333, set 3,333, stream 3,334, string 3,334, zset 3,333
problems: value 3,329
RESULT: MISMATCH
```

</details>

Every stream kept its entries and IDs, but the fields inside each entry were reordered (`n 0 order 5` became `order 5 n 0`), so code that reads entry fields by position sees different data, and consumer groups were not copied.

3. Compare the stream that has a consumer group. On `redis-1` it has the `billing` group with one pending entry:

```bash
./lab.sh cli redis-1 XINFO GROUPS mixed:stream:with-group
```

<details class="vk-expand"><summary>Expected output</summary>

```text
name
billing
consumers
1
pending
1
last-delivered-id
1796064130052-0
entries-read
1
lag
1
```

</details>

## Check

On `valkey-1` the group is gone; `valkey-cli` prints nothing for the empty list:

```bash
./lab.sh cli valkey-1 XINFO GROUPS mixed:stream:with-group
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

## Why it works

A scanning tool copies what it sees when it reads each key: it is simple and flexible (filters, renames, TTL changes), and it needs no replication rights on the source. Its cost is the per-key work on both servers and everything that is not a key's value: `DUMP`/`RESTORE` carries a stream's consumer groups, native commands do not. Use the default `DUMP`/`RESTORE` mode unless you must transform values. The latest RIOT, `v4.3.0`, logs `Unsupported Redis detected` against Valkey and, in the lab, its live mode exited after 6 seconds without writing; the lab keeps `v4.0.4` (`RIOT_IMAGE=riotx/riot:<tag>` tests another).

## Next

[6. RedisShake](../6-redisshake/)
