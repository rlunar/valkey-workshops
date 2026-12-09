---
title: 4. Initialize the Valkey Cluster
sidebar:
  order: 1640
---

## Outcome

You can join the six pods into a Valkey Cluster of three shards, read its slots and roles, and see keys land on different shards.

**Time:** 9 minutes

## Real-life use case

A Valkey Cluster splits the keyspace into 16,384 hash slots spread over the primaries; each primary has a replica that takes over if it fails. Creating it is one command, run once.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/initialize-the-cluster" title="valkey-cli --cluster create assigns slots 0-5460, 5461-10922 and 10923-16383 to three primaries, each with a replica" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/initialize-the-cluster">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    init(["init-cluster.sh<br/>--cluster create"])
    s1[("Shard 1<br/>slots 0–5460")]
    s2[("Shard 2<br/>slots 5461–10922")]
    s3[("Shard 3<br/>slots 10923–16383")]
    key[["CLUSTER KEYSLOT<br/>CRC16 mod 16384"]]
    init -->|"slots"| s1
    init -->|"slots"| s2
    init -->|"slots"| s3
    key -->|"routes"| s2
```

</details>

## Do it

1. Read the script. It collects the six pod IPs, runs `valkey-cli --cluster create … --cluster-replicas 1` inside `valkey-0`, and waits for `cluster_state:ok`:

<!-- source: workshops/valkey-on-kubernetes/init-cluster.sh -->

<details class="vk-expand"><summary>Complete file: init-cluster.sh (shipped, read only)</summary>

```bash showLineNumbers
#!/usr/bin/env bash
# Join the six StatefulSet pods into one Valkey Cluster: three primaries, one replica each.
# Run once, after `kubectl rollout status statefulset/valkey -n valkey-demo` reports every pod ready.
set -euo pipefail
NAMESPACE=${NAMESPACE:-valkey-demo}

# valkey-cli --cluster create takes IP:port pairs, so collect each pod's IP.
nodes=()
for i in 0 1 2 3 4 5; do
  nodes+=("$(kubectl get pod "valkey-$i" -n "$NAMESPACE" -o jsonpath='{.status.podIP}'):6379")
done
echo "nodes: ${nodes[*]}"

kubectl exec -n "$NAMESPACE" valkey-0 -- valkey-cli --cluster create "${nodes[@]}" --cluster-replicas 1 --cluster-yes

# The nodes agree on the slots within a few seconds of the last MEET.
for _ in $(seq 1 30); do
  if kubectl exec -n "$NAMESPACE" valkey-0 -- valkey-cli CLUSTER INFO | grep -q '^cluster_state:ok'; then
    echo "cluster_state:ok"
    exit 0
  fi
  sleep 1
done
echo "the cluster did not reach cluster_state:ok" >&2
exit 1
```

</details>

2. Run it:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address), a pod's **Terminal** (the `>_` button on `valkey-0`) runs `valkey-cli` too; the script needs kubectl, so use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
./init-cluster.sh
```

<details class="vk-expand"><summary>Expected output</summary>

```text
nodes: 10.244.0.14:6379 10.244.0.11:6379 10.244.0.9:6379 10.244.0.12:6379 10.244.0.16:6379 10.244.0.15:6379
>>> Performing hash slots allocation on 6 node(s)...
Adding replica 10.244.0.16:6379 to 10.244.0.14:6379
Adding replica 10.244.0.15:6379 to 10.244.0.11:6379
Adding replica 10.244.0.12:6379 to 10.244.0.9:6379
[OK] All nodes agree about slots configuration.
[OK] All 16384 slots covered.
cluster_state:ok
```

</details>

Your IP addresses differ, and so does which pod became a primary.

</div>

</div>

3. Read the cluster's state and its shards:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): open **Workloads** → **Pods** → **valkey-0**, choose **Terminal**, and run `valkey-cli CLUSTER INFO`.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl exec -n valkey-demo valkey-0 -- valkey-cli CLUSTER INFO
```

<details class="vk-expand"><summary>Expected output</summary>

```text
cluster_state:ok
cluster_slots_assigned:16384
cluster_slots_ok:16384
cluster_slots_pfail:0
cluster_slots_fail:0
cluster_nodes_pfail:0
cluster_nodes_fail:0
…
```

</details>

```bash
kubectl exec -n valkey-demo valkey-0 -- valkey-cli CLUSTER NODES
```

<details class="vk-expand"><summary>Expected output</summary>

```text
10.244.0.14:6379@16379 myself,master - 0-5460
10.244.0.11:6379@16379 master - 5461-10922
10.244.0.9:6379@16379 master - 10923-16383
10.244.0.12:6379@16379 slave b6f5d7e8f475080a16410a7ade80ce7abce83085
10.244.0.16:6379@16379 slave 118a0ac4cef1f5dafecc0f560c4618d3b1b28b66
10.244.0.15:6379@16379 slave fb95eb62c62177fa20d65aac79f9d49334f432fc
```

</details>

Shown without the node IDs and timestamps. `myself` is the node you asked; replicas show the ID of their primary.

</div>

</div>

4. Write and read keys. `-c` makes valkey-cli follow `MOVED` redirects to the shard that owns the key:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): in the pod terminal, run the same `valkey-cli -c` commands.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl exec -n valkey-demo valkey-0 -- valkey-cli -c SET demo:hello world
```

<details class="vk-expand"><summary>Expected output</summary>

```text
OK
```

</details>

```bash
kubectl exec -n valkey-demo valkey-0 -- valkey-cli CLUSTER KEYSLOT demo:hello
```

<details class="vk-expand"><summary>Expected output</summary>

```text
8456
```

</details>

```bash
kubectl exec -n valkey-demo valkey-0 -- valkey-cli SET demo:other 1
```

<details class="vk-expand"><summary>Expected output</summary>

```text
OK
```

</details>

Without `-c`, valkey-cli shows the redirect instead of following it, unless the key's slot is on `valkey-0`.

```bash
kubectl exec -n valkey-demo valkey-0 -- valkey-cli CLUSTER KEYSLOT {user:42}:cart
```

<details class="vk-expand"><summary>Expected output</summary>

```text
15880
```

</details>

A hash tag: only the part between braces is hashed, so `{user:42}:cart` and `{user:42}:orders` share a slot and can be used together in a transaction or a Lua script.

</div>

</div>

## Check

Every slot is covered, and every node agrees:

```bash
kubectl exec -n valkey-demo valkey-0 -- valkey-cli --cluster check 127.0.0.1:6379
```

<details class="vk-expand"><summary>Expected output</summary>

```text
…
>>> Check for open slots...
>>> Check slots coverage...
[OK] All 16384 slots covered.
```

</details>

## Why it works

A Valkey Cluster has no proxy: each node knows the whole slot map, and a client that sends a key to the wrong node gets `MOVED` with the right one, then caches the map. Three primaries is the minimum that can elect a replica after a failure, because the majority of primaries must agree. The cluster bus on port 16379 carries the gossip and the votes.

## Next

[5. Explore the cluster and replace a pod](../5-explore-and-replace-a-pod/)
