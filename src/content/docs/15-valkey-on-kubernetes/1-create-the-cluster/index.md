---
title: 1. Create the Kubernetes cluster
sidebar:
  order: 1610
---

## Outcome

You can create a local Kubernetes cluster with kind, open it in Headlamp, and create the namespace for the Valkey lessons.

**Time:** 7 minutes

## Real-life use case

Before a team runs Valkey on a shared Kubernetes platform, it tries the manifests on a cluster of its own. kind runs a whole Kubernetes cluster as Docker containers on one machine, in about 30 seconds, and deletes it as quickly.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/create-the-cluster" title="kind runs a Kubernetes node as a Docker container; kubectl and Headlamp talk to its API server" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/create-the-cluster">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    kind["kind<br/>kind create cluster"]
    node["Kubernetes node<br/>a Docker container"]
    cli(["kubectl, k9s, helm<br/>terminal"])
    ui(["Headlamp<br/>/absproxy/8087/"])
    kind -->|"creates"| node
    cli -->|"API"| node
    ui -->|"API"| node
```

</details>

## Do it

The instance has `kind` 0.27 (Kubernetes 1.32), `kubectl`, `helm` 3 and `k9s`. The lesson files are in `~/workshop/workshops/valkey-on-kubernetes`: the manifests in `manifests/`, the Helm values in `helm/`, the operator's resources in `operator/`, and three scripts you read before you run them.

1. Open a terminal and go to the lesson files:

```bash
cd ~/workshop/workshops/valkey-on-kubernetes
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

2. Create a cluster named `valkey-demo` (about 30 seconds, plus a minute or two the first time, while it downloads the node image):

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

Headlamp shows a cluster that exists; create it in the CLI tab first.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kind create cluster --name valkey-demo --wait 120s
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Creating cluster "valkey-demo" ...
 • Ensuring node image (kindest/node:v1.32.2) 🖼  ...
 ✓ Ensuring node image (kindest/node:v1.32.2) 🖼
 • Preparing nodes 📦   ...
 ✓ Preparing nodes 📦 
 • Writing configuration 📜  ...
 ✓ Writing configuration 📜
 • Starting control-plane 🕹️  ...
 ✓ Starting control-plane 🕹️
 • Installing CNI 🔌  ...
 ✓ Installing CNI 🔌
 • Installing StorageClass 💾  ...
 ✓ Installing StorageClass 💾
 • Waiting ≤ 2m0s for control-plane = Ready ⏳  ...
 ✓ Waiting ≤ 2m0s for control-plane = Ready ⏳
 • Ready after 16s 💚
Set kubectl context to "kind-valkey-demo"
You can now use your cluster with:

kubectl cluster-info --context kind-valkey-demo

Not sure what to do next? 😅  Check out https://kind.sigs.k8s.io/docs/user/quick-start/
```

</details>

</div>

</div>

3. Check the node:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address), after the next step: choose **Nodes**.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl get nodes
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME                        STATUS   ROLES           AGE   VERSION
valkey-demo-control-plane   Ready    control-plane   19s   v1.32.2
```

</details>

</div>

</div>

4. Start Headlamp, the Kubernetes web UI. `headlamp.sh` runs it as a container on kind's Docker network, published on `127.0.0.1:8087` only, with a kubeconfig in `.runtime/` (mode `0600`):

<!-- source: workshops/valkey-on-kubernetes/headlamp.sh -->

<details class="vk-expand"><summary>Complete file: headlamp.sh (shipped, read only)</summary>

```bash showLineNumbers
#!/usr/bin/env bash
# Start or stop Headlamp, the Kubernetes web UI, for the kind cluster valkey-demo.
#
#   ./headlamp.sh start   then open /absproxy/8087/ after your .cloudfront.net address
#   ./headlamp.sh stop
#
# Headlamp runs on the kind Docker network so it reaches the API server by its
# internal name, and is published on 127.0.0.1:8087 only; code-server's
# password-protected proxy is the only way in. The kubeconfig it reads grants
# cluster-admin on this lab cluster, so it stays in .runtime/ with mode 0600.
set -euo pipefail
cd "$(dirname "$0")"
IMAGE=ghcr.io/headlamp-k8s/headlamp:v0.46.0
NAME=headlamp
PORT=${HEADLAMP_PORT:-8087}

case "${1:-start}" in
  start)
    mkdir -p .runtime && chmod 700 .runtime
    (umask 077 && kind get kubeconfig --name valkey-demo --internal > .runtime/kubeconfig)
    docker rm -f "$NAME" > /dev/null 2>&1 || true
    docker run -d --name "$NAME" --network kind --user "$(id -u):$(id -g)" \
      -p "127.0.0.1:${PORT}:4466" -v "$PWD/.runtime/kubeconfig:/kube/config:ro" \
      "$IMAGE" -kubeconfig /kube/config -base-url "/absproxy/${PORT}" -enable-helm > /dev/null
    for _ in $(seq 1 30); do
      curl -sf -o /dev/null "http://127.0.0.1:${PORT}/absproxy/${PORT}/" && { echo "Headlamp ready: /absproxy/${PORT}/"; exit 0; }
      sleep 1
    done
    echo "Headlamp did not start; see: docker logs $NAME" >&2
    exit 1
    ;;
  stop)
    docker rm -f "$NAME" > /dev/null 2>&1 || true
    echo "Headlamp stopped"
    ;;
  *)
    echo "usage: $0 start|stop" >&2
    exit 2
    ;;
esac
```

</details>

```bash
./headlamp.sh start
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Headlamp ready: /absproxy/8087/
```

</details>

Open `/absproxy/8087/` after your `.cloudfront.net` address (`absproxy`, not `proxy`: Headlamp needs its path prefix). It opens on the cluster overview; choose **Nodes** to see the one node of `valkey-demo`.

<img src="/static/img/en/15-valkey-on-kubernetes/headlamp-overview.png" alt="Headlamp's Nodes page: the node valkey-demo-control-plane, Ready, with no taints" width="800" loading="lazy" decoding="async" />

5. Create the namespace for lessons 2 to 5:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): choose **Namespaces**, then **Create**, and enter `valkey-demo`.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl create namespace valkey-demo
```

<details class="vk-expand"><summary>Expected output</summary>

```text
namespace/valkey-demo created
```

</details>

</div>

</div>

## Check

The namespace exists:

```bash
kubectl get namespace valkey-demo
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME          STATUS   AGE
valkey-demo   Active   0s
```

</details>

## Why it works

A kind node is a Docker container running the kubelet and a container runtime, so everything a real cluster does (Services, StatefulSets, volumes through a local storage class) works the same, on one machine. Headlamp uses the same API as kubectl, with the cluster-admin credentials of the kubeconfig: that is why it listens on loopback only, behind code-server's password, like every browser tool of this workshop.

## Next

[2. Configuration and a headless Service](../2-configmap-and-service/)
