---
title: 3. Six Valkey pods in a StatefulSet
sidebar:
  order: 1630
---

## Outcome

You can run six Valkey pods with stable names and one persistent volume each, and limit voluntary disruptions with a PodDisruptionBudget.

**Time:** 8 minutes

## Real-life use case

A Valkey node is not interchangeable: it has a node ID, slots, and data on disk. A StatefulSet keeps each pod's name and volume across restarts, which a Deployment does not.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/statefulset" title="The StatefulSet valkey creates valkey-0 to valkey-5, each with its PersistentVolumeClaim data-valkey-N" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/statefulset">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    sts["StatefulSet valkey<br/>replicas: 6"]
    pods[("valkey-0 … valkey-5<br/>stable names")]
    pvc[("data-valkey-N<br/>1 GiB each")]
    pdb["PodDisruptionBudget<br/>maxUnavailable: 1"]
    sts -->|"creates"| pods
    sts -->|"claims"| pvc
    pdb -->|"protects"| pods
```

</details>

## Do it

1. Read the StatefulSet:

| | Deployment | StatefulSet |
| --- | --- | --- |
| pod names | random (`valkey-7d9f…`) | ordered (`valkey-0` … `valkey-5`) |
| storage | shared or none | one PersistentVolumeClaim per pod, from `volumeClaimTemplates` |
| DNS | through the Service only | one record per pod, through the headless Service |

`podManagementPolicy: Parallel` starts the six pods together, because Valkey nodes do not depend on each other to start. The probes run `valkey-cli PING`; the limits keep each pod to half a CPU and 256 MiB.

<!-- source: workshops/valkey-on-kubernetes/manifests/statefulset.yaml -->

<details class="vk-expand"><summary>Complete file: manifests/statefulset.yaml (shipped, read only)</summary>

```yaml showLineNumbers
# Six Valkey nodes (three primaries and three replicas once initialized), each with its own volume.
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: valkey
  namespace: valkey-demo
spec:
  serviceName: valkey-cluster
  replicas: 6
  podManagementPolicy: Parallel  # the nodes do not depend on each other to start
  selector:
    matchLabels:
      app: valkey
  template:
    metadata:
      labels:
        app: valkey
    spec:
      containers:
        - name: valkey
          image: valkey/valkey:9.2-alpine
          command: ["valkey-server", "/etc/valkey/valkey.conf"]
          ports:
            - containerPort: 6379
              name: client
            - containerPort: 16379
              name: cluster-bus
          startupProbe:
            exec:
              command: ["sh", "-c", "valkey-cli PING | grep -q PONG"]
            periodSeconds: 2
            failureThreshold: 30
          readinessProbe:
            exec:
              command: ["sh", "-c", "valkey-cli PING | grep -q PONG"]
            periodSeconds: 5
          livenessProbe:
            exec:
              command: ["sh", "-c", "valkey-cli PING | grep -q PONG"]
            periodSeconds: 10
            failureThreshold: 6
          volumeMounts:
            - name: config
              mountPath: /etc/valkey
            - name: data
              mountPath: /data
          resources:
            requests:
              cpu: 100m
              memory: 128Mi
            limits:
              cpu: 500m
              memory: 256Mi
      volumes:
        - name: config
          configMap:
            name: valkey-config
  volumeClaimTemplates:
    - metadata:
        name: data
      spec:
        accessModes: ["ReadWriteOnce"]
        resources:
          requests:
            storage: 1Gi
```

</details>

2. Create it, and wait for the six pods:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): choose **Workloads** → **Stateful Sets**, then **valkey**.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl apply -f manifests/statefulset.yaml
```

<details class="vk-expand"><summary>Expected output</summary>

```text
statefulset.apps/valkey created
```

</details>

```bash
kubectl rollout status statefulset/valkey -n valkey-demo --timeout=180s
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Waiting for 6 pods to be ready...
Waiting for 6 pods to be ready...
Waiting for 5 pods to be ready...
Waiting for 4 pods to be ready...
Waiting for 3 pods to be ready...
Waiting for 2 pods to be ready...
Waiting for 1 pods to be ready...
partitioned roll out complete: 6 new pods have been updated...
```

</details>

kubectl prints a line each time the count changes, so you may see fewer lines.

</div>

</div>

3. List the pods and their volumes:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): choose **Workloads** → **Pods**, and **Storage** → **Persistent Volume Claims**.

<img src="/static/img/en/15-valkey-on-kubernetes/headlamp-pods.png" alt="Headlamp listing the six pods valkey-0 to valkey-5 in the namespace valkey-demo, all running" width="800" loading="lazy" decoding="async" />

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl get pods -n valkey-demo -o wide
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME       READY   STATUS    RESTARTS   AGE   IP            NODE                        NOMINATE
valkey-0   1/1     Running   0          13s   10.244.0.14   valkey-demo-control-plane   <none>  
valkey-1   1/1     Running   0          13s   10.244.0.11   valkey-demo-control-plane   <none>  
valkey-2   1/1     Running   0          13s   10.244.0.9    valkey-demo-control-plane   <none>  
valkey-3   1/1     Running   0          13s   10.244.0.12   valkey-demo-control-plane   <none>  
valkey-4   1/1     Running   0          13s   10.244.0.16   valkey-demo-control-plane   <none>  
valkey-5   1/1     Running   0          13s   10.244.0.15   valkey-demo-control-plane   <none>
```

</details>

Your IP addresses and ages differ.

```bash
kubectl get pvc -n valkey-demo
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME            STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAG
data-valkey-0   Bound    pvc-de37bdda-4d2a-4b73-b150-887d0ccfd53e   1Gi        RWO            standa
data-valkey-1   Bound    pvc-6ecfa32a-4780-4c7c-b19b-99a45b912114   1Gi        RWO            standa
data-valkey-2   Bound    pvc-98dcf170-9ab4-4ffa-9245-e473e2bc7c29   1Gi        RWO            standa
data-valkey-3   Bound    pvc-c41f7ead-b0d6-4e71-87dd-c39dac111379   1Gi        RWO            standa
data-valkey-4   Bound    pvc-cb63d793-92d8-4723-b72f-a1009da5beba   1Gi        RWO            standa
data-valkey-5   Bound    pvc-3a53f0f1-79e0-4db8-925a-63e70ebb229a   1Gi        RWO            standa
```

</details>

</div>

</div>

4. Read and apply the PodDisruptionBudget. It limits voluntary disruptions, such as a node drain, to one Valkey pod at a time; it cannot prevent a crash.

<!-- source: workshops/valkey-on-kubernetes/manifests/pdb.yaml -->

<details class="vk-expand"><summary>Complete file: manifests/pdb.yaml (shipped, read only)</summary>

```yaml showLineNumbers
# Voluntary disruptions (node drains, upgrades) may take at most one Valkey pod at a time.
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: valkey
  namespace: valkey-demo
spec:
  maxUnavailable: 1
  selector:
    matchLabels:
      app: valkey
```

</details>

5. Apply it:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): choose **Workloads** → **Pod Disruption Budgets**.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl apply -f manifests/pdb.yaml
```

<details class="vk-expand"><summary>Expected output</summary>

```text
poddisruptionbudget.policy/valkey created
```

</details>

</div>

</div>

## Check

One disruption allowed at a time:

```bash
kubectl get pdb -n valkey-demo
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME     MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
valkey   N/A             1                 1                     0s
```

</details>

## Why it works

The six pods run Valkey in cluster mode but do not know each other yet: each is a cluster of one with no slots. The StatefulSet gives them what a cluster node needs from its platform, a name and a disk that come back after a restart; lesson 5 replaces a pod to prove it. On this one-node kind cluster every volume lives on the same machine; on a real cluster, spread the pods over nodes and zones with anti-affinity.

## Next

[4. Initialize the Valkey Cluster](../4-initialize-the-cluster/)
