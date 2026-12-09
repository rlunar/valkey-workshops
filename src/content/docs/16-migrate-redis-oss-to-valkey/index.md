---
title: Migrate from Redis OSS 7.2 to Valkey
sidebar:
  order: 1700
---

![Module 16: Migrate from Redis OSS. Move Redis OSS 7.2 workloads to Valkey](/static/img/heroes/16-migrate-redis-oss-to-valkey.svg)

Redis OSS 7.2 is the last Redis release under the BSD license. Valkey continues that code line, and every Valkey release from 7.2 to 9.2 reads Redis 7.2 data. The hard part of a migration is not the data format: it is moving a running deployment without losing writes, without blocking clients, and without breaking TLS, ACLs, Sentinel or Cluster. In 9 short lessons (about 1.5 hours) you migrate with five methods in a lab and verify every key after each run.

| Method | How it moves data | Downtime | Best for |
| --- | --- | --- | --- |
| Native replication | Valkey replicates from Redis (`REPLICAOF`, `CLUSTER REPLICATE`), then takes over | seconds | most production migrations |
| RDB snapshot | `BGSAVE` on Redis; Valkey starts from the file | until the copy loads | small datasets, maintenance windows |
| RIOT `v4.0.4` | scans keys and copies them with `DUMP`/`RESTORE` or native commands | none during the copy | one-off copies with filters or renames |
| RedisShake `4.9.0` sync | acts as a replica (`PSYNC`) and replays the stream into Valkey | none during the copy | live copies between separate deployments |
| RedisShake scan or rdb | `SCAN` + `DUMP`/`RESTORE`, or reads an RDB file | none, or until loaded | sources that refuse `PSYNC`, offline files |

**Level:** 300 · **Before you start:** [Getting started](../00-getting-started/), lessons 1 to 3 (the terminal) · **Tools:** bash, Docker, `valkey-cli`, RIOT, RedisShake, all as Alpine containers · **Lab:** `~/workshop/workshops/redis-to-valkey-migration`

## Architecture

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/architecture" title="Redis OSS 7.2 is copied to Valkey by replication or key by key, and a verifier compares every key" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/architecture">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
@@MERMAID:architecture@@
```

</details>

## Lessons

| Lesson | You can | Time |
| --- | --- | --- |
| [1. Prepare the lab](1-prepare-the-lab/) | Start a Redis OSS 7.2 source with 20,000 test keys and an empty Valkey target, and run the verifier that every later lesson trusts | 9 min |
| [2. Native replication: standalone](2-native-replication-standalone/) | Make Valkey a replica of Redis OSS 7.2, verify the copy while Redis still serves traffic, and cut over by pausing writes and promoting Valkey | 10 min |
| [3. Native replication: Sentinel and Cluster](3-native-replication-sentinel-and-cluster/) | Migrate a Sentinel deployment and a TLS, ACL-protected Cluster to Valkey by replication and failover, without moving a slot | 10 min |
| [4. RDB snapshot](4-rdb-snapshot/) | Copy a Redis snapshot file into Valkey, and say which writes and layouts a snapshot does not carry | 8 min |
| [5. RIOT](5-riot/) | Copy keys with RIOT v4.0.4, read its options, and see why its struct mode changes streams | 10 min |
| [6. RedisShake](6-redisshake/) | Copy a live Redis into Valkey with RedisShake 4.9.0's sync reader, run its scan reader with keyspace notifications, and know its two traps | 10 min |
| [7. Large collections](7-large-collections/) | Find what each method does with keys of 1,000,000 elements: which skip them, and how long each blocks the servers | 10 min |
| [8. Sustained writes](8-sustained-writes/) | Run a migration while the source takes 5,000 writes per second, and see which methods keep every write | 10 min |
| [9. Choose a method, and clean up](9-choose-a-method/) | Choose a migration method from measured results across every topology, TLS, ACL and Valkey version, and remove the lab | 8 min |

The lab runs on a private Docker network, so the lessons use the terminal: `./lab.sh cli` reaches its servers, Valkey Admin cannot. Lesson 9 removes the lab.
