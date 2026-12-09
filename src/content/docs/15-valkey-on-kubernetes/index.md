---
title: "Valkey on Kubernetes: manifests, Helm and the operator"
sidebar:
  order: 1600
---

![Module 15: Valkey on Kubernetes. Service, Helm chart and operator](/static/img/heroes/15-valkey-on-kubernetes.svg)

You run Valkey on a local Kubernetes cluster three ways and compare what each one does for you. First you write the objects yourself: a ConfigMap, a headless Service, a StatefulSet of six pods with one volume each, and the command that joins them into a Valkey Cluster. Then the official Helm chart builds a primary with replicas, persistence, ACL users and TLS from a values file, and rolls it forward and back. Last, the Valkey operator runs a cluster you declare in one resource, fails over a deleted primary, and adds a shard when you change one number. 11 lessons, about 1.5 hours. Every step has a terminal tab and a Headlamp tab, the Kubernetes web UI.

**Level:** 300 · **Before you start:** [Getting started](../00-getting-started/); you know what a Valkey Cluster shard, slot and replica are · **Tools:** kind, kubectl, Helm 3, Headlamp v0.46.0 (`/absproxy/8087/`) · **Files:** `~/workshop/workshops/valkey-on-kubernetes`

## Architecture

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/architecture" title="kubectl, helm and Headlamp talk to one kind cluster, which runs Valkey from a StatefulSet, from Helm releases and from the operator" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/architecture">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    you(["kubectl, helm<br/>terminal"])
    hl(["Headlamp<br/>/absproxy/8087/"])
    api["kind: valkey-demo<br/>Kubernetes API"]
    sts[("StatefulSet<br/>valkey-demo, 6 pods")]
    helm[("Helm releases<br/>valkey-helm")]
    op[("ValkeyCluster shop<br/>operator, 3 shards")]
    you -->|"apply"| api
    hl -->|"read, watch"| api
    api -->|"manifests"| sts
    api -->|"chart"| helm
    api -->|"declaration"| op
```

</details>

## Lessons

| Lesson | You can | Time |
| --- | --- | --- |
| [1. Create the Kubernetes cluster](1-create-the-cluster/) | Create a local Kubernetes cluster with kind, open it in Headlamp, and create the namespace for the Valkey lessons | 7 min |
| [2. Configuration and a headless Service](2-configmap-and-service/) | Put Valkey's configuration in a ConfigMap and give each Valkey pod a stable DNS name with a headless Service | 7 min |
| [3. Six Valkey pods in a StatefulSet](3-statefulset/) | Run six Valkey pods with stable names and one persistent volume each, and limit voluntary disruptions with a PodDisruptionBudget | 8 min |
| [4. Initialize the Valkey Cluster](4-initialize-the-cluster/) | Join the six pods into a Valkey Cluster of three shards, read its slots and roles, and see keys land on different shards | 9 min |
| [5. Explore the cluster and replace a pod](5-explore-and-replace-a-pod/) | Inspect the cluster with kubectl, k9s and Headlamp, and show that a replaced pod keeps its node ID, its role and its data | 8 min |
| [6. Install the official Helm chart](6-install-the-helm-chart/) | Add the Valkey Helm repository, read the chart's values, and install a standalone Valkey release in one command | 8 min |
| [7. Persistence, authentication and TLS](7-persistence-auth-and-tls/) | Install a primary with two replicas, each with its own volume, protected by ACL users and TLS, from Secrets that never show a password | 10 min |
| [8. Upgrade and roll back a release](8-upgrade-and-roll-back/) | Change a release with helm upgrade, read its history, and return to an earlier revision with helm rollback | 8 min |
| [9. Install the Valkey operator](9-install-the-operator/) | Install the Valkey operator, find the resource types it adds, and say why it is not production-ready yet | 7 min |
| [10. Declare a Valkey Cluster](10-declare-a-cluster/) | Declare a three-shard Valkey Cluster with an application user, wait for it to be ready, and use it within the user's permissions | 9 min |
| [11. Failover and scaling through the operator](11-failover-and-scaling/) | Delete a primary and watch its replica take over, add a fourth shard by changing one number, and remove the lab | 10 min |

Monitoring Valkey with Prometheus and Grafana moves to the Monitoring module, and benchmarking to [Performance testing](../18-performance-testing/). Lesson 11 deletes the kind cluster and everything in it.
