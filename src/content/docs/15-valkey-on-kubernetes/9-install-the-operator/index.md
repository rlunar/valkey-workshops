---
title: 9. Install the Valkey operator
sidebar:
  order: 1690
---

## Outcome

You can install the Valkey operator, find the resource types it adds, and say why it is not production-ready yet.

**Time:** 7 minutes

## Real-life use case

A chart installs objects once; an operator keeps watching. It turns a short declaration, "three shards with a replica each", into pods, slots and failovers, and repairs the cluster when it drifts.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/install-the-operator" title="Helm installs the operator in valkey-operator-system; it adds the ValkeyCluster and ValkeyNode resource types" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/install-the-operator">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    helm["Operator chart<br/>valkey-operator 0.10.1"]
    op["Operator pod<br/>v0.10.0"]
    crd[["ValkeyCluster<br/>your declaration"]]
    nodes[("ValkeyNodes<br/>one per pod")]
    helm -->|"installs"| op
    crd -->|"watched"| op
    op -->|"reconciles"| nodes
```

</details>

## Do it

:::caution[Early development]
The [Valkey operator](https://github.com/valkey-io/valkey-operator) (Apache-2.0) is in early development: its README says it is not ready for production, and its `v1alpha1` API may change. This module pins operator v0.10.0 (chart 0.10.1). Its limits today: Valkey 9.0 or later for scaling, cluster mode only, no backup or restore, and no external access.
:::

1. Download the chart and install the operator:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): after this step, choose the namespace **valkey-operator-system**, then **Workloads** → **Deployments**.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
./fetch-chart.sh valkey-operator
```

<details class="vk-expand"><summary>Expected output</summary>

```text
helm pull valkey/valkey-operator --version 0.10.1
valkey-operator-0.10.1.tgz: SHA-256 OK
```

</details>

```bash
helm install valkey-operator ./valkey-operator-0.10.1.tgz -n valkey-operator-system --create-namespace --wait --timeout 5m
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME: valkey-operator
STATUS: deployed
REVISION: 1
```

</details>

</div>

</div>

2. Check it runs:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): choose the namespace **valkey-operator-system**, then **Workloads** → **Pods**.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl get pods -n valkey-operator-system
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME                               READY   STATUS    RESTARTS   AGE
valkey-operator-54764bc4fc-gp45v   1/1     Running   0          14s
```

</details>

</div>

</div>

3. List the resource types it added:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): choose **Custom Resources**: **ValkeyCluster** and **ValkeyNode** appear under **valkey.io**.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl get crd | grep valkey.io
```

<details class="vk-expand"><summary>Expected output</summary>

```text
valkeyclusters.valkey.io
valkeynodes.valkey.io
```

</details>

</div>

</div>

## Check

kubectl can explain the new type's fields, like any built-in one:

```bash
kubectl explain valkeycluster.spec.shards
```

<details class="vk-expand"><summary>Expected output</summary>

```text
GROUP:      valkey.io
KIND:       ValkeyCluster
VERSION:    v1alpha1

FIELD: shards <integer>

…
```

</details>

## Why it works

An operator is a controller that runs in the cluster: it watches resources of its own types and makes the real state match them, again and again. Compared with the StatefulSet of lessons 3 to 5, nobody runs `--cluster create`, chooses replicas or rebalances slots: the operator does, and reports what it is doing in the resource's status. `ValkeyNode` is internal, one per pod; you only write `ValkeyCluster`.

## Next

[10. Declare a Valkey Cluster](../10-declare-a-cluster/)
