---
title: 11. Failover and scaling through the operator
sidebar:
  order: 1710
---

## Outcome

You can delete a primary and watch its replica take over, add a fourth shard by changing one number, and remove the lab.

**Time:** 10 minutes

## Real-life use case

Operations wants two things from a cluster platform: survive the loss of a node without anyone waking up, and grow when traffic grows. With the operator, the first is automatic and the second is an edit to the resource.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/failover-and-scaling" title="Deleting the primary of shard 0 promotes its replica; changing shards to 4 adds a shard and moves slots to it" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/failover-and-scaling">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    p[("shop-0-0<br/>primary, deleted")]
    r[("shop-0-1<br/>replica → primary")]
    spec[["shards: 4<br/>kubectl patch"]]
    s4[("Shard 4<br/>slots moved in")]
    p -->|"hands over"| r
    spec -->|"grows"| s4
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/failover-and-scaling-sequence" title="The primary hands over as it stops; the operator replaces the pod" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/failover-and-scaling-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant you as You
    participant p as shop-0-0
    participant r as shop-0-1
    participant op as Operator
    Note left of you: t = 0
    you->>p: kubectl delete pod (SIGTERM)
    Note left of you: ≈ 3 s
    p->>r: shutdown-on-sigterm failover
    Note left of you: ≈ 15 s
    op->>p: recreate the pod
    op->>op: status Ready, ClusterHealthy
```

</details>

## Do it

1. Note the roles, then delete the primary of shard 0:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): **Custom Resources** → **valkey.io** → **ValkeyNode** shows each node's role; delete **valkey-shop-0-0-0** in **Workloads** → **Pods**.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl get valkeynodes -n valkey-operator-demo
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME       READY   ROLE      POD                 AGE
shop-0-0   true    primary   valkey-shop-0-0-0   30s
shop-0-1   true    replica   valkey-shop-0-1-0   30s
shop-1-0   true    primary   valkey-shop-1-0-0   30s
shop-1-1   true    replica   valkey-shop-1-1-0   30s
shop-2-0   true    primary   valkey-shop-2-0-0   30s
shop-2-1   true    replica   valkey-shop-2-1-0   30s
```

</details>

```bash
kubectl delete pod valkey-shop-0-0-0 -n valkey-operator-demo --wait=false
```

<details class="vk-expand"><summary>Expected output</summary>

```text
pod "valkey-shop-0-0-0" deleted
```

</details>

</div>

</div>

2. Wait for its replica to become the primary:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

Use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl wait valkeynode/shop-0-1 -n valkey-operator-demo --for=jsonpath='{.status.role}'=primary --timeout=120s
```

<details class="vk-expand"><summary>Expected output</summary>

```text
valkeynode.valkey.io/shop-0-1 condition met
```

</details>

```bash
kubectl wait valkeycluster/shop -n valkey-operator-demo --for=jsonpath='{.status.reason}'=ClusterHealthy --timeout=180s
```

<details class="vk-expand"><summary>Expected output</summary>

```text
valkeycluster.valkey.io/shop condition met
```

</details>

```bash
kubectl get valkeynodes -n valkey-operator-demo
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME       READY   ROLE      POD                 AGE
shop-0-0   true    replica   valkey-shop-0-0-0   39s
shop-0-1   true    primary   valkey-shop-0-1-0   39s
shop-1-0   true    primary   valkey-shop-1-0-0   39s
shop-1-1   true    replica   valkey-shop-1-1-0   39s
shop-2-0   true    primary   valkey-shop-2-0-0   39s
shop-2-1   true    replica   valkey-shop-2-1-0   39s
```

</details>

The roles of shard 0 swapped: the old primary came back as a replica.

</div>

</div>

```bash
operator/vk.sh GET shop:cart:42
```

<details class="vk-expand"><summary>Expected output</summary>

```text
3
```

</details>

The key survived: it had been replicated before the primary went away.

3. Add a fourth shard: change one field of the resource (about a minute):

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): open **ValkeyCluster** → **shop**, choose the edit (pencil) icon, and set `shards: 4`.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl patch valkeycluster shop -n valkey-operator-demo --type=merge -p '{"spec":{"shards":4}}'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
valkeycluster.valkey.io/shop patched
```

</details>

```bash
kubectl wait valkeycluster/shop -n valkey-operator-demo --for=jsonpath='{.status.state}'=Ready --timeout=600s
```

<details class="vk-expand"><summary>Expected output</summary>

```text
valkeycluster.valkey.io/shop condition met
```

</details>

```bash
kubectl get valkeynodes -n valkey-operator-demo
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME       READY   ROLE      POD                 AGE
shop-0-0   true    replica   valkey-shop-0-0-0   81s
shop-0-1   true    primary   valkey-shop-0-1-0   81s
shop-1-0   true    primary   valkey-shop-1-0-0   81s
shop-1-1   true    replica   valkey-shop-1-1-0   81s
shop-2-0   true    primary   valkey-shop-2-0-0   81s
shop-2-1   true    replica   valkey-shop-2-1-0   81s
shop-3-0   true    primary   valkey-shop-3-0-0   42s
shop-3-1   true    replica   valkey-shop-3-1-0   42s
```

</details>

</div>

</div>

```bash
operator/vk.sh CLUSTER INFO
```

<details class="vk-expand"><summary>Expected output</summary>

```text
cluster_state:ok
cluster_known_nodes:8
cluster_size:4
```

</details>

4. Clean up: stop Headlamp and delete the kind cluster, with everything in it:

```bash
./headlamp.sh stop
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Headlamp stopped
```

</details>

```bash
kind delete cluster --name valkey-demo
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Deleting cluster "valkey-demo" ...
Deleted nodes: ["valkey-demo-control-plane"]
```

</details>

## Check

No kind cluster is left:

```bash
kind get clusters
```

<details class="vk-expand"><summary>Expected output</summary>

```text
No kind clusters found.
```

</details>

## Why it works

The handover is Valkey's: the operator sets `shutdown-on-sigterm failover` (Valkey 9.0 and later), so a primary that Kubernetes stops, for a delete, a drain or an eviction, makes its replica the primary before it exits, without losing acknowledged writes. A crash gives no SIGTERM: then the replica waits `cluster-node-timeout` (5 s here) and the other primaries vote. The operator's part is everything around it: it recreated the pod, let it rejoin as a replica, and reported the cluster healthy again. Scaling out is where it saves the most work: it created two nodes, joined them, and moved a quarter of the slots with atomic slot migration (Valkey 9.0 and later), while clients kept following `MOVED` redirects. Deleting the kind cluster removes the volumes too; `.runtime/` keeps the generated passwords and certificates until you delete it.

## Next

You have finished the Kubernetes module. Pick another module from the workshop home page.
