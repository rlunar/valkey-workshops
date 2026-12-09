---
title: 10. Declare a Valkey Cluster
sidebar:
  order: 1700
---

## Outcome

You can declare a three-shard Valkey Cluster with an application user, wait for it to be ready, and use it within the user's permissions.

**Time:** 9 minutes

## Real-life use case

A platform team gives each application a ValkeyCluster resource in its namespace: the shards, the replicas, the configuration and the users, reviewed like any other manifest.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/declare-a-cluster" title="The ValkeyCluster shop declares 3 shards with a replica each and a user app; the operator creates six ValkeyNodes" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/declare-a-cluster">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    yaml[["ValkeyCluster shop<br/>3 shards × 2"]]
    op["Operator<br/>reconciles"]
    pods[("6 pods<br/>slots, replicas")]
    app(["User app<br/>~shop:* only"])
    yaml -->|"apply"| op
    op -->|"creates"| pods
    app -->|"AUTH"| pods
```

</details>

## Do it

1. Read the declaration:

| Field | Effect |
| --- | --- |
| `shards: 3`, `replicasPerShard: 1` | three primaries with a replica each |
| `persistence.size: 1Gi` | one volume per node |
| `config` | `cluster-node-timeout 5000`, AOF, `maxmemory`; the operator applies some live, others with a rolling restart |
| `acl.users` | the user `app`, password from the Secret `valkey-cluster-users`, read and write on `shop:*` |

The `default` user is not declared, so the operator disables it: a client must log in.

<!-- source: workshops/valkey-on-kubernetes/operator/valkeycluster.yaml -->

<details class="vk-expand"><summary>Complete file: operator/valkeycluster.yaml (shipped, read only)</summary>

```yaml showLineNumbers
# A Valkey Cluster declared to the Valkey operator (valkey.io/v1alpha1, an early API that may change):
# 3 shards with one replica each, persistent volumes, and an application user with a password
# from the Secret valkey-cluster-users (create-users-secret.sh). The default user stays disabled.
apiVersion: valkey.io/v1alpha1
kind: ValkeyCluster
metadata:
  name: shop
  namespace: valkey-operator-demo
spec:
  image: valkey/valkey:9.2-alpine
  shards: 3
  replicasPerShard: 1
  persistence:
    size: 1Gi
  config:
    cluster-node-timeout: "5000"   # detect a failed primary in 5 s instead of 15
    appendonly: "yes"
    maxmemory: "128mb"
    maxmemory-policy: allkeys-lru
  acl:
    users:
      - name: app
        password:
          secret:
            name: valkey-cluster-users
            keys: [app]
        commands:
          allow: ["@read", "@write", "@connection", "cluster|info", "cluster|shards", "cluster|keyslot"]
          deny: ["@dangerous"]
        keys:
          readWrite: ["shop:*"]
```

</details>

<!-- source: workshops/valkey-on-kubernetes/operator/create-users-secret.sh -->

<details class="vk-expand"><summary>Complete file: operator/create-users-secret.sh (shipped, read only)</summary>

```bash showLineNumbers
#!/usr/bin/env bash
# Create the namespace and the Secret with the app user's password for the ValkeyCluster "shop",
# without printing the password. The password stays in ../.runtime/app-cluster.password (mode 0600).
set -euo pipefail
cd "$(dirname "$0")/.."
NAMESPACE=${NAMESPACE:-valkey-operator-demo}
mkdir -p .runtime && chmod 700 .runtime
umask 077
[ -s .runtime/app-cluster.password ] || openssl rand -base64 24 | tr -d '\n' > .runtime/app-cluster.password
kubectl get namespace "$NAMESPACE" > /dev/null 2>&1 || kubectl create namespace "$NAMESPACE"
kubectl create secret generic valkey-cluster-users -n "$NAMESPACE" \
  --from-file=app=.runtime/app-cluster.password --dry-run=client -o yaml | kubectl apply -f -
```

</details>

2. Create the namespace and the user's Secret, then the cluster:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): **Custom Resources** → **valkey.io** → **ValkeyCluster** shows `shop` after this step.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
operator/create-users-secret.sh
```

<details class="vk-expand"><summary>Expected output</summary>

```text
namespace/valkey-operator-demo created
secret/valkey-cluster-users created
```

</details>

```bash
kubectl apply -f operator/valkeycluster.yaml
```

<details class="vk-expand"><summary>Expected output</summary>

```text
valkeycluster.valkey.io/shop created
```

</details>

```bash
kubectl wait valkeycluster/shop -n valkey-operator-demo --for=jsonpath='{.status.state}'=Ready --timeout=300s
```

<details class="vk-expand"><summary>Expected output</summary>

```text
valkeycluster.valkey.io/shop condition met
```

</details>

About 30 seconds.

</div>

</div>

3. See what the operator built:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): open **ValkeyCluster** → **shop** for its conditions, and **ValkeyNode** for each node.

<img src="/static/img/en/15-valkey-on-kubernetes/headlamp-valkeycluster.png" alt="Headlamp showing the ValkeyCluster shop: state Ready, reason ClusterHealthy, and its conditions" width="800" loading="lazy" decoding="async" />

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl get valkeycluster,valkeynodes -n valkey-operator-demo
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME                           STATE   REASON           PAUSED   AGE
valkeycluster.valkey.io/shop   Ready   ClusterHealthy            29s

NAME                            READY   ROLE      POD                 AGE
valkeynode.valkey.io/shop-0-0   true    primary   valkey-shop-0-0-0   29s
valkeynode.valkey.io/shop-0-1   true    replica   valkey-shop-0-1-0   29s
valkeynode.valkey.io/shop-1-0   true    primary   valkey-shop-1-0-0   29s
valkeynode.valkey.io/shop-1-1   true    replica   valkey-shop-1-1-0   29s
valkeynode.valkey.io/shop-2-0   true    primary   valkey-shop-2-0-0   29s
valkeynode.valkey.io/shop-2-1   true    replica   valkey-shop-2-1-0   29s
```

</details>

```bash
kubectl get pods -n valkey-operator-demo
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME                READY   STATUS    RESTARTS   AGE
valkey-shop-0-0-0   2/2     Running   0          28s
valkey-shop-0-1-0   2/2     Running   0          29s
valkey-shop-1-0-0   2/2     Running   0          28s
valkey-shop-1-1-0   2/2     Running   0          28s
valkey-shop-2-0-0   2/2     Running   0          28s
valkey-shop-2-1-0   2/2     Running   0          28s
```

</details>

Two containers per pod: the server and a metrics exporter, on by default.

</div>

</div>

4. Use it as `app`. `operator/vk.sh` runs `valkey-cli -c --user app` in a node, and passes the password on standard input:

<!-- source: workshops/valkey-on-kubernetes/operator/vk.sh -->

<details class="vk-expand"><summary>Complete file: operator/vk.sh (shipped, read only)</summary>

```bash showLineNumbers
#!/usr/bin/env bash
# Run valkey-cli in cluster mode on a node of the ValkeyCluster "shop", as the user app.
#
#   operator/vk.sh [--pod <pod>] <command> [arguments...]
#
# The password goes to the pod on standard input, never on a command line.
set -euo pipefail
cd "$(dirname "$0")/.."
NAMESPACE=${NAMESPACE:-valkey-operator-demo}
POD=valkey-shop-0-0-0
if [ "${1:-}" = "--pod" ]; then POD=$2; shift 2; fi
kubectl exec -i -n "$NAMESPACE" "$POD" -c server -- \
  sh -c 'read -r VALKEYCLI_AUTH; export VALKEYCLI_AUTH; exec valkey-cli -c --no-auth-warning --user app "$@"' valkey-cli "$@" \
  < .runtime/app-cluster.password
```

</details>

```bash
operator/vk.sh SET shop:cart:42 3
```

<details class="vk-expand"><summary>Expected output</summary>

```text
OK
```

</details>

```bash
operator/vk.sh GET shop:cart:42
```

<details class="vk-expand"><summary>Expected output</summary>

```text
3
```

</details>

```bash
operator/vk.sh SET other:key 1
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NOPERM No permissions to access a key
```

</details>

Outside `shop:*`: the ACL refuses it.

## Check

Three shards, six nodes, every slot assigned:

```bash
operator/vk.sh CLUSTER INFO
```

<details class="vk-expand"><summary>Expected output</summary>

```text
cluster_state:ok
cluster_slots_assigned:16384
cluster_known_nodes:6
cluster_size:3
```

</details>

## Why it works

The declaration says what, the operator decides how: which pod is a primary, how the slots are split, how the ACL reaches every node (`ACL LOAD`, without a restart). Its status conditions (`Ready`, `ClusterFormed`, `SlotsAssigned`) are what automation and alerts read. A user per application, limited to its key prefix, means a bug in one application cannot delete another's keys or run `FLUSHALL`.

## Next

[11. Failover and scaling through the operator](../11-failover-and-scaling/)
