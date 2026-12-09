---
title: "3. Native replication: Sentinel and Cluster"
sidebar:
  order: 1730
---

## Outcome

You can migrate a Sentinel deployment and a TLS, ACL-protected Cluster to Valkey by replication and failover, without moving a slot.

**Time:** 10 minutes

## Real-life use case

High-availability deployments cannot stop for a copy. With Sentinel, the Valkey nodes join as replicas and Sentinel fails over to one of them; with Cluster, Valkey replicas join every shard and take it over. Clients that follow Sentinel or cluster redirects move on their own.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/native-replication-sentinel-and-cluster" title="Sentinel fails over to a Valkey replica and the Sentinels are replaced; in a cluster, Valkey replicas take over each shard" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/native-replication-sentinel-and-cluster">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    sent["Sentinels<br/>then valkey-sentinel"]
    rs[("Redis primary<br/>Sentinel source")]
    vs[("Valkey replicas<br/>one is promoted")]
    rc[("Redis shards<br/>3 primaries")]
    vc[("Valkey replicas<br/>CLUSTER FAILOVER")]
    rs -->|"REPLICAOF"| vs
    sent -->|"FAILOVER"| vs
    rc -->|"REPLICATE"| vc
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/native-replication-sentinel-and-cluster-sequence" title="Redis replicas stay out of the election; the Sentinels are replaced afterwards" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/native-replication-sentinel-and-cluster-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant sent as Sentinels
    participant redis as redis-1
    participant valkey as valkey-1, valkey-2
    valkey->>redis: REPLICAOF <the IP Sentinel monitors>
    sent->>valkey: discover replicas through INFO
    sent->>redis: redis-2: replica-priority 0
    sent->>valkey: SENTINEL FAILOVER mymaster
    valkey-->>sent: valkey-1 primary
    sent->>sent: swap each to valkey-sentinel, SENTINEL RESET
```

</details>

## Do it

<!-- cli-only: the lab's Redis and Valkey servers run on a private Docker network with no published ports, so Valkey Admin cannot reach them; `./lab.sh cli` runs valkey-cli inside that network -->

1. Stop the standalone lab and choose Sentinel:

```bash
./lab.sh down
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] Removed every lab container, volume and the migration-lab network
```

</details>

```bash
export TOPOLOGY=sentinel
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

2. Start it, load the data and migrate. `migrate native` adds `valkey-1` and `valkey-2` as replicas, verifies, runs `SENTINEL FAILOVER`, and replaces each Sentinel with `valkey-sentinel` at the same address (about a minute):

```bash
./lab.sh up && ./lab.sh load mixed --keys 20000 && ./lab.sh migrate native
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] Source ready: Redis OSS 7.2 sentinel (TLS=off, ACL=off)
[lab] Target nodes ready: Valkey 9.2 (empty, not yet wired)
[lab] valkey-1: REPLICAOF 172.18.0.2 6379 (redis-1, as Sentinel sees it)
[lab] valkey-2: REPLICAOF 172.18.0.2 6379 (redis-1, as Sentinel sees it)
[lab] Valkey replicas synced in 8s
RESULT: MATCH
[lab] SENTINEL FAILOVER mymaster
[lab] Failover done in 18s total; valkey-1 is the primary
[lab] Sentinels now run Valkey 9.2; Redis nodes stopped (docker start migration-lab-redis-1 migration-lab-redis-2 to inspect)
```

</details>

Your IP addresses differ.

```bash
./lab.sh status
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NODE                 ENGINE     ROLE     DETAIL
redis-1              -          stopped  -
redis-2              -          stopped  -
valkey-1             valkey     master   keys=20001 (9.2.1)
valkey-2             valkey     slave    keys=20001 (9.2.1)
redis-sentinel-1     valkey     sentinel primary=172.18.0.7
redis-sentinel-2     valkey     sentinel primary=172.18.0.7
redis-sentinel-3     valkey     sentinel primary=172.18.0.7
```

</details>

Four details decide whether this works, and the lab handles each:

- **Use the exact address Sentinel monitors.** Sentinel here monitors the primary by IP. A replica configured with the host name `redis-1` looks misconfigured to Sentinel, which logs `+fix-slave-config`, re-issues `REPLICAOF <ip>`, rewrites the replica's configuration and kills its client connections.
- **Keep Redis replicas out of the election.** `CONFIG SET replica-priority 0` on `redis-2`; a lower `replica-priority` on `valkey-1` (10) than on `valkey-2` (100) picks the winner.
- **Replace Sentinels in place.** `valkey-sentinel` reads the file Redis Sentinel wrote, so the lab swaps the image under each `redis-sentinel-N` container, keeps its address, and runs `SENTINEL RESET mymaster` on each, one at a time.
- **Wait for the failover to finish before removing Redis.** Sentinel moves the other replicas one at a time (`parallel-syncs 1`); stopping Redis too early can leave a Valkey replica following a stopped primary.

3. Now a cluster, with TLS and ACLs on. Stop the Sentinel lab and change the scenario:

```bash
./lab.sh down
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] Removed every lab container, volume and the migration-lab network
```

</details>

```bash
export TOPOLOGY=cluster TLS=on ACL=on
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

4. For each shard, `migrate native` runs `CLUSTER MEET <Redis IP> 6379` from each Valkey node (it takes an IP, not a host name), `CLUSTER REPLICATE <Redis primary ID>`, waits for `master_link_status:up`, verifies each Redis primary against its Valkey replica (`verify.py --pairs`, reading the replica with `READONLY`), runs `CLUSTER FAILOVER`, and removes the Redis nodes with `--cluster del-node` (about 2 minutes):

```bash
./lab.sh up && ./lab.sh load mixed --keys 20000 && ./lab.sh migrate native
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] Source ready: Redis OSS 7.2 cluster (TLS=on, ACL=on)
[lab] Target nodes ready: Valkey 9.2 (empty, not yet wired)
[lab] Valkey nodes joined the Redis cluster in 9s
[lab] Valkey replicas synced in 23s
RESULT: MATCH
[lab] Valkey owns every slot after 32s
[OK] All 16384 slots covered.
[lab] Redis nodes removed; the cluster is 3 Valkey primaries with one Valkey replica each
```

</details>

## Check

Three Valkey primaries with one Valkey replica each; the Redis nodes are empty and outside the cluster:

```bash
./lab.sh status
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NODE                 ENGINE     ROLE     DETAIL
redis-1              redis      master   keys=0 (7.2.17)
redis-2              redis      master   keys=0 (7.2.17)
redis-3              redis      master   keys=0 (7.2.17)
redis-4              redis      master   keys=0 (7.2.17)
redis-5              redis      master   keys=0 (7.2.17)
redis-6              redis      master   keys=0 (7.2.17)
valkey-1             valkey     master   keys=6665 (9.2.1)
valkey-2             valkey     master   keys=6642 (9.2.1)
valkey-3             valkey     master   keys=6694 (9.2.1)
valkey-4             valkey     slave    keys=6665 (9.2.1)
valkey-5             valkey     slave    keys=6642 (9.2.1)
valkey-6             valkey     slave    keys=6694 (9.2.1)
```

</details>

## Why it works

Both topologies reuse what they already do on a failure: Sentinel promotes a replica, and a cluster shard fails over to its replica with `CLUSTER FAILOVER`, which coordinates with the old primary so no acknowledged write is lost. Slots never move, so no key is resharded. With TLS, the replicas need `tls-replication yes` and the cluster bus `tls-cluster yes` on both sides; with ACLs, replicas authenticate with `masteruser replicator`, a user with `+psync +replconf +ping`. Valkey 8.0 and later log `(Non critical) Primary does not understand REPLCONF VERSION` when they sync from Redis 7.2; replication continues normally.

## Next

[4. RDB snapshot](../4-rdb-snapshot/)
