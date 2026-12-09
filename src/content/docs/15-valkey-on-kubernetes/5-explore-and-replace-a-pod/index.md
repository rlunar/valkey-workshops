---
title: 5. Explore the cluster and replace a pod
sidebar:
  order: 1650
---

## Outcome

You can inspect the cluster with kubectl, k9s and Headlamp, and show that a replaced pod keeps its node ID, its role and its data.

**Time:** 8 minutes

## Real-life use case

Kubernetes moves and restarts pods all the time: upgrades, node maintenance, evictions. A Valkey node must come back as itself, not as an empty stranger, or every restart would be a failover and a full resync.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/explore-and-replace-a-pod" title="Deleting valkey-0 makes the StatefulSet recreate it with the same name and volume; it rejoins with a new IP and its old node ID" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/explore-and-replace-a-pod">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    pod[("valkey-0<br/>deleted")]
    sts["StatefulSet<br/>recreates valkey-0"]
    pvc[("data-valkey-0<br/>nodes.conf, AOF")]
    new[("valkey-0, new IP<br/>same node ID")]
    sts -->|"recreates"| new
    pvc -->|"mounted"| new
    pod -->|"deleted"| sts
```

</details>

## Do it

`k9s --namespace valkey-demo` opens a terminal UI over the same API: `:pods`, `:statefulsets`, `:pvc` switch views, `l` shows logs, `s` opens a shell in a pod, `d` describes, `Esc` goes back and `:q` quits. Headlamp shows the same in the browser.

1. List everything in the namespace:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): choose the namespace **valkey-demo** in the filter, then **Workloads**.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl get all -n valkey-demo
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME           READY   STATUS    RESTARTS   AGE
pod/valkey-0   1/1     Running   0          19s
pod/valkey-1   1/1     Running   0          19s
pod/valkey-2   1/1     Running   0          19s
pod/valkey-3   1/1     Running   0          19s
pod/valkey-4   1/1     Running   0          19s
pod/valkey-5   1/1     Running   0          19s

NAME                     TYPE        CLUSTER-IP   EXTERNAL-IP   PORT(S)              AGE
service/valkey-cluster   ClusterIP   None         <none>        6379/TCP,16379/TCP   19s

NAME                      READY   AGE
statefulset.apps/valkey   6/6     19s
```

</details>

</div>

</div>

2. Note `valkey-0`'s node ID and role:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): open **valkey-0**, choose **Terminal**, and run `valkey-cli CLUSTER MYID` and `valkey-cli ROLE`.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl exec -n valkey-demo valkey-0 -- valkey-cli CLUSTER MYID
```

<details class="vk-expand"><summary>Expected output</summary>

```text
118a0ac4cef1f5dafecc0f560c4618d3b1b28b66
```

</details>

```bash
kubectl exec -n valkey-demo valkey-0 -- valkey-cli ROLE
```

<details class="vk-expand"><summary>Expected output</summary>

```text
master
…
```

</details>

```bash
kubectl get pod valkey-0 -n valkey-demo -o jsonpath='{.status.podIP}'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
10.244.0.14
```

</details>

</div>

</div>

3. Delete the pod, and wait for its replacement:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): open **valkey-0** and choose **Delete**; the StatefulSet recreates it.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl delete pod valkey-0 -n valkey-demo
```

<details class="vk-expand"><summary>Expected output</summary>

```text
pod "valkey-0" deleted
```

</details>

```bash
kubectl wait pod/valkey-0 -n valkey-demo --for=condition=Ready --timeout=120s
```

<details class="vk-expand"><summary>Expected output</summary>

```text
pod/valkey-0 condition met
```

</details>

</div>

</div>

4. Compare:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): in the new pod's **Terminal**, run the same commands.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl exec -n valkey-demo valkey-0 -- valkey-cli CLUSTER MYID
```

<details class="vk-expand"><summary>Expected output</summary>

```text
118a0ac4cef1f5dafecc0f560c4618d3b1b28b66
```

</details>

The same node ID: it is in `nodes.conf`, on the pod's volume.

```bash
kubectl get pod valkey-0 -n valkey-demo -o jsonpath='{.status.podIP}'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
10.244.0.17
```

</details>

A new IP address.

```bash
kubectl exec -n valkey-demo valkey-0 -- valkey-cli -c GET demo:hello
```

<details class="vk-expand"><summary>Expected output</summary>

```text
world
```

</details>

</div>

</div>

## Check

The cluster is healthy, with every node at its new address:

```bash
kubectl exec -n valkey-demo valkey-1 -- valkey-cli CLUSTER INFO
```

<details class="vk-expand"><summary>Expected output</summary>

```text
cluster_state:ok
…
```

</details>

## Why it works

The node came back before the cluster declared it failed (5 seconds here), so its replica was never promoted: the restart cost a few seconds of unavailability for one shard instead of a failover and a change of roles. The node ID, the slot ownership and the data came from the volume; the new IP spread through the cluster bus as soon as the node talked to its peers. Lesson 11 shows a real failover, through the operator.

## Next

[6. Install the official Helm chart](../6-install-the-helm-chart/)
