---
title: 2. Configuration and a headless Service
sidebar:
  order: 1620
---

## Outcome

You can put Valkey's configuration in a ConfigMap and give each Valkey pod a stable DNS name with a headless Service.

**Time:** 7 minutes

## Real-life use case

A Valkey Cluster node needs the same configuration on every pod, and its peers and clients need to find it by name even after Kubernetes replaces it. A ConfigMap carries the file; a headless Service gives each pod a DNS record of its own.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/configmap-and-service" title="The ConfigMap valkey-config holds valkey.conf; the headless Service valkey-cluster has no virtual IP and names each pod" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/configmap-and-service">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    conf[["valkey.conf<br/>cluster mode, AOF"]]
    cm["ConfigMap<br/>valkey-config"]
    svc["Headless Service<br/>clusterIP: None"]
    pods[("Pods (lesson 3)<br/>valkey-0 … valkey-5")]
    conf -->|"--from-file"| cm
    cm -->|"mounted"| pods
    svc -->|"DNS"| pods
```

</details>

## Do it

1. Read the configuration. Every node runs in cluster mode with an append-only file:

| Setting | Value | Why |
| --- | --- | --- |
| `cluster-enabled` | `yes` | cluster mode |
| `cluster-config-file` | `nodes.conf` | each node's view of the cluster, on its volume |
| `cluster-node-timeout` | `5000` | 5 s without an answer before a node is suspected |
| `appendonly`, `appendfsync` | `yes`, `everysec` | at most a second of writes lost on a crash |
| `maxmemory`, `maxmemory-policy` | `128mb`, `allkeys-lru` | stay inside the pod's 256 MiB limit |
| `protected-mode` | `no` | no password in this lab; lesson 7 adds ACLs and TLS |

<!-- source: workshops/valkey-on-kubernetes/manifests/valkey.conf -->

<details class="vk-expand"><summary>Complete file: manifests/valkey.conf (shipped, read only)</summary>

```text showLineNumbers
# Valkey Cluster node configuration, mounted from the ConfigMap valkey-config at /etc/valkey/valkey.conf.
cluster-enabled yes
cluster-config-file nodes.conf
cluster-node-timeout 5000
dir /data
appendonly yes
appendfsync everysec
save ""
maxmemory 128mb
maxmemory-policy allkeys-lru
io-threads 2
dual-channel-replication-enabled yes
# Lab only: no password, reachable only inside the kind cluster. Lesson 7 (Helm) adds ACLs and TLS.
protected-mode no
```

</details>

2. Create the ConfigMap from the file:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): choose **Configuration** → **Config Maps** to see it after this step.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl create configmap valkey-config -n valkey-demo --from-file=manifests/valkey.conf
```

<details class="vk-expand"><summary>Expected output</summary>

```text
configmap/valkey-config created
```

</details>

</div>

</div>

3. Read the Service. `clusterIP: None` makes it headless: DNS returns the pods themselves, and each pod of the StatefulSet gets the name `<pod>.valkey-cluster.valkey-demo.svc.cluster.local`. Port 16379 is the cluster bus, where the nodes gossip and agree on failovers.

<!-- source: workshops/valkey-on-kubernetes/manifests/service.yaml -->

<details class="vk-expand"><summary>Complete file: manifests/service.yaml (shipped, read only)</summary>

```yaml showLineNumbers
# A headless Service: no virtual IP; DNS returns each pod, and each pod gets a stable name
# valkey-<n>.valkey-cluster.valkey-demo.svc.cluster.local.
apiVersion: v1
kind: Service
metadata:
  name: valkey-cluster
  namespace: valkey-demo
  labels:
    app: valkey
spec:
  clusterIP: None
  ports:
    - port: 6379
      targetPort: 6379
      name: client
    - port: 16379
      targetPort: 16379
      name: cluster-bus
  selector:
    app: valkey
```

</details>

4. Create it:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): choose **Network** → **Services**.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl apply -f manifests/service.yaml
```

<details class="vk-expand"><summary>Expected output</summary>

```text
service/valkey-cluster created
```

</details>

</div>

</div>

## Check

Both exist; the Service has no cluster IP:

```bash
kubectl get configmap,service -n valkey-demo
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME                         DATA   AGE
configmap/kube-root-ca.crt   1      0s
configmap/valkey-config      1      0s

NAME                     TYPE        CLUSTER-IP   EXTERNAL-IP   PORT(S)              AGE
service/valkey-cluster   ClusterIP   None         <none>        6379/TCP,16379/TCP   0s
```

</details>

## Why it works

Kubernetes keeps configuration out of the image: changing a ConfigMap and restarting the pods changes Valkey's configuration without building anything. A normal Service would load-balance clients over all nodes, which is wrong for a Valkey Cluster: a key lives on one shard, and cluster clients connect to the node that owns it. A headless Service only publishes names; the cluster protocol does the routing.

## Next

[3. Six Valkey pods in a StatefulSet](../3-statefulset/)
