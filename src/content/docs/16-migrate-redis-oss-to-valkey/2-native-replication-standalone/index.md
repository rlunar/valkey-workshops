---
title: "2. Native replication: standalone"
sidebar:
  order: 1720
---

## Outcome

You can make Valkey a replica of Redis OSS 7.2, verify the copy while Redis still serves traffic, and cut over by pausing writes and promoting Valkey.

**Time:** 10 minutes

## Real-life use case

Most production migrations use the protocol both servers already speak: Valkey replicates from Redis, the team checks the copy while Redis keeps serving, and the cutover is a few seconds of paused writes. Until the promotion, rolling back means doing nothing.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/native-replication-standalone" title="valkey-1 replicates from redis-1; after verification, writes pause on Redis, the last writes drain, and Valkey is promoted" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/native-replication-standalone">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    redis[("redis-1<br/>primary, Redis 7.2")]
    valkey[("valkey-1<br/>replica, then primary")]
    verify["verify.py<br/>while Redis serves"]
    apps(["Clients<br/>move at cutover"])
    redis -->|"PSYNC"| valkey
    valkey -->|"compare"| verify
    valkey -->|"cutover"| apps
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/native-replication-standalone-sequence" title="Writes wait a few seconds; nothing fails and nothing is lost" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/native-replication-standalone-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant app as Clients
    participant redis as redis-1
    participant valkey as valkey-1
    participant you as You
    Note over app,you: Replicate
    you->>valkey: REPLICAOF redis-1 6379
    valkey-->>you: OK
    redis->>valkey: RDB snapshot, then the command stream
    app->>redis: reads and writes
    Note over app,you: Cut over
    you->>redis: CLIENT PAUSE 30000 WRITE
    redis-->>you: OK
    you->>valkey: compare replication offsets
    valkey-->>you: equal
    you->>valkey: REPLICAOF NO ONE
    valkey-->>you: OK
    app->>valkey: reads and writes
```

</details>

## Do it

<!-- cli-only: the lab's Redis and Valkey servers run on a private Docker network with no published ports, so Valkey Admin cannot reach them; `./lab.sh cli` runs valkey-cli inside that network -->

1. Continue from lesson 1 (standalone, 20,001 keys on `redis-1`, `valkey-1` empty). `./lab.sh cli <node> <command>` runs `valkey-cli` against a lab node as `admin`, with TLS when it is on. Make `valkey-1` a replica of `redis-1`:

```bash
./lab.sh cli valkey-1 REPLICAOF redis-1 6379
```

![What the program returns: valkey-1 starts replicating from redis-1](/static/diagrams/lessons/16-migrate-redis-oss-to-valkey/native-replication-standalone-commands/step-01.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
OK
```

</details>

2. Wait about 10 seconds, then check the link. Most of that wait is Redis's `repl-diskless-sync-delay` (5 seconds), which waits for more replicas before it streams the snapshot:

```bash
./lab.sh cli valkey-1 INFO replication | grep -E 'role|master_link_status|master_sync_in_progress'
```

![What the program returns: The full sync is done; Valkey now applies every write](/static/diagrams/lessons/16-migrate-redis-oss-to-valkey/native-replication-standalone-commands/step-02.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
role:slave
master_link_status:up
master_sync_in_progress:0
```

</details>

`master_link_status:up` with `master_sync_in_progress:0` means the snapshot is loaded and the live stream runs. If you still see `master_sync_in_progress:1`, wait a few seconds and run it again.

3. Valkey's log shows it loading a snapshot produced by Redis:

```bash
docker logs migration-lab-valkey-1 2>&1 | grep -E 'Loading RDB produced by|keys loaded'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
… * Loading RDB produced by Redis version 7.2.17
… * Done loading RDB, keys loaded: 20001, keys expired: 0, all fields expired hashes: 0.
```

</details>

4. Verify the copy while Redis still serves traffic:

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

5. Cut over. Pause writes on Redis for up to 30 seconds; clients wait instead of failing, and reads continue:

```bash
./lab.sh cli redis-1 CLIENT PAUSE 30000 WRITE
```

![What the program returns: Writes on redis-1 wait; reads continue](/static/diagrams/lessons/16-migrate-redis-oss-to-valkey/native-replication-standalone-commands/step-03.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
OK
```

</details>

6. Check that the replica applied every write: the two offsets must be equal.

```bash
./lab.sh cli redis-1 INFO replication | grep master_repl_offset
```

![What the program returns: The primary's replication offset](/static/diagrams/lessons/16-migrate-redis-oss-to-valkey/native-replication-standalone-commands/step-04.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
master_repl_offset:28
```

</details>

```bash
./lab.sh cli valkey-1 INFO replication | grep slave_repl_offset
```

![What the program returns: The replica has applied up to the same offset](/static/diagrams/lessons/16-migrate-redis-oss-to-valkey/native-replication-standalone-commands/step-05.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
slave_repl_offset:28
```

</details>

Your offsets differ, but the two are equal.

7. Promote Valkey. In production you then move the clients to it:

```bash
./lab.sh cli valkey-1 REPLICAOF NO ONE
```

![What the program returns: valkey-1 is a primary now](/static/diagrams/lessons/16-migrate-redis-oss-to-valkey/native-replication-standalone-commands/step-06.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
OK
```

</details>

## Check

Both nodes are primaries with the same keys; `redis-1` stays paused for the rest of the 30 seconds:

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

A replica loads the primary's snapshot before it serves anyone, and then applies the same ordered command stream a Redis replica would, so nothing is scanned key by key and neither side blocks. In the lab no command took longer than 10 ms, even with keys of 1,000,000 elements. `CLIENT PAUSE … WRITE` makes the cutover safe: no write reaches Redis after the offsets are compared, and clients see a short wait instead of errors. `./lab.sh migrate native` runs this whole sequence, with a full verification before the cutover; lesson 3 uses it.

## Next

[3. Native replication: Sentinel and Cluster](../3-native-replication-sentinel-and-cluster/)
