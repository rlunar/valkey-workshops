---
title: 6. RedisShake
sidebar:
  order: 1760
---

## Outcome

You can copy a live Redis into Valkey with RedisShake 4.9.0's sync reader, run its scan reader with keyspace notifications, and know its two traps.

**Time:** 10 minutes

## Real-life use case

Between two separate deployments (another account, another network, a managed service) Valkey may not be able to replicate directly. RedisShake sits in the middle: it acts as a replica of Redis and replays the stream into Valkey, so it keeps up with live writes.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/redisshake" title="RedisShake's sync reader replicates from Redis with PSYNC and replays the snapshot and the command stream into Valkey" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/redisshake">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    redis[("Redis OSS 7.2<br/>PSYNC")]
    shake["RedisShake 4.9.0<br/>status port 8765"]
    valkey[("Valkey<br/>RESTORE, commands")]
    redis -->|"RDB + AOF"| shake
    shake -->|"replay"| valkey
```

</details>

## Do it

<!-- cli-only: the lab's Redis and Valkey servers run on a private Docker network with no published ports, so Valkey Admin cannot reach them; `./lab.sh cli` runs valkey-cli inside that network -->

1. RedisShake has three readers and one writer:

| Reader | How it reads Redis | Keeps up with live writes |
| --- | --- | --- |
| `sync` | as a replica (`PSYNC`): the RDB snapshot, then the command stream | yes |
| `scan` | `SCAN` and `DUMP` per key; with `ksn = true` also keyspace notifications | only with `ksn` |
| `rdb` | an RDB file | no |

The lab writes its configuration to a `0600` file, mounted read-only:

```toml
[sync_reader]
cluster = false
address = "redis-1:6379"
username = "migrator"
password = "<password>"
tls = false
sync_rdb = true
sync_aof = true

[redis_writer]
cluster = false
address = "valkey-1:6379"
username = "migrator"
password = "<password>"
tls = false

[advanced]
status_port = 8765
rdb_restore_command_behavior = "panic"
pipeline_count_limit = 1024
target_redis_max_qps = 300000
target_redis_proto_max_bulk_len = 512_000_000
```

Start from a fresh lab and run the sync reader:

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
./lab.sh migrate redisshake
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] RedisShake 4.9.0 sync reader (PSYNC from every source primary)
[lab] RedisShake consistent after 8s: {"consistent": true, "total_entries_count": {"read_count": 20001, "read_ops": 0, "write_count": 20001, "write_ops": 0}}
checked 20,001 keys in 4.5s: source 20,001, target 20,001
types: hash 3,334, list 3,333, set 3,333, stream 3,334, string 3,334, zset 3,333
RESULT: MATCH
[lab] Stopping RedisShake (in production: pause writes, wait for consistent, then stop)
[lab] RedisShake sync finished in 15s
```

</details>

The sync reader keeps running after it caught up. To cut over, pause writes on Redis, wait for `"consistent": true` on the status port, stop RedisShake and move the clients.

2. Now the scan reader with keyspace notifications. Events arrive for keys it has already restored, and `RESTORE` on an existing key returns `BUSYKEY`; the default `rdb_restore_command_behavior = "panic"` would stop RedisShake, so the lab sets `"rewrite"` whenever `KSN=on`:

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
env READER=scan KSN=on ./lab.sh migrate redisshake
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] RedisShake scan reader (SCAN + DUMP/RESTORE, ksn=on)
checked 20,001 keys in 4.5s: source 20,001, target 20,001
types: hash 3,334, list 3,333, set 3,333, stream 3,334, string 3,334, zset 3,333
RESULT: MATCH
[lab] RedisShake scan finished in 7s
```

</details>

## Check

The copy still matches after RedisShake stopped:

```bash
./lab.sh verify
```

<details class="vk-expand"><summary>Expected output</summary>

```text
checked 20,001 keys in 4.7s: source 20,001, target 20,001
types: hash 3,334, list 3,333, set 3,333, stream 3,334, string 3,334, zset 3,333
RESULT: MATCH
```

</details>

## Why it works

The sync reader reads the same ordered stream a Redis replica would and resumes from an offset after a short disconnection, so it keeps up with any write rate the lab produced (lesson 8). Two traps: **TLS does not verify the server.** RedisShake `4.9.0` sets `InsecureSkipVerify: true` in `getTlsConfig` (`internal/client/redis.go`) whatever you configure, so run it only on a network path you control; RIOT and the lab's tools verify certificates. **`target_redis_proto_max_bulk_len` must not exceed the target's `proto-max-bulk-len`.** RedisShake uses it to decide whether a `RESTORE` fits; set too high, Valkey drops the connection on a large key and RedisShake exits (lesson 7 explains the limit).

## Next

[7. Large collections](../7-large-collections/)
