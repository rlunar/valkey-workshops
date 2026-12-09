---
title: 6. Install the official Helm chart
sidebar:
  order: 1660
---

## Outcome

You can add the Valkey Helm repository, read the chart's values, and install a standalone Valkey release in one command.

**Time:** 8 minutes

## Real-life use case

Writing and maintaining manifests for every environment is work. The official chart from valkey-io packages the Deployment or StatefulSet, Services, probes, ACLs, TLS and Sentinel behind one values file.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/install-the-helm-chart" title="helm install renders the chart's templates with values-dev.yaml into a Deployment and a Service in the namespace valkey-helm" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/install-the-helm-chart">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    chart["valkey 1.0.0<br/>valkey-io/valkey-helm"]
    values[["values-dev.yaml<br/>your settings"]]
    rel["Release valkey-dev<br/>revision 1"]
    pod[("Valkey pod<br/>Deployment + Service")]
    chart -->|"templates"| rel
    values -->|"values"| rel
    rel -->|"installs"| pod
```

</details>

## Do it

1. Add the repository of the official chart, and download version 1.0.0 into the lesson folder, so every later command uses the same file:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

Helm runs from the terminal; use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
helm repo add valkey https://valkey.io/valkey-helm/
```

<details class="vk-expand"><summary>Expected output</summary>

```text
"valkey" has been added to your repositories
```

</details>

```bash
./fetch-chart.sh valkey
```

<details class="vk-expand"><summary>Expected output</summary>

```text
helm pull valkey/valkey --version 1.0.0
Error: failed to fetch https://github.com/valkey-io/valkey-helm/releases/download/valkey-1.0.0/valkey-1.0.0.tgz : 618 
valkey-1.0.0.tgz: SHA-256 OK
```

</details>

The script runs `helm pull` with the pinned version, tries again if GitHub refuses the download for a moment, and checks the file's SHA-256 against the repository index.

</div>

</div>

<!-- source: workshops/valkey-on-kubernetes/fetch-chart.sh -->

<details class="vk-expand"><summary>Complete file: fetch-chart.sh (shipped, read only)</summary>

```bash showLineNumbers
#!/usr/bin/env bash
# Download a pinned chart from the Valkey Helm repository into this folder and check its SHA-256.
#
#   ./fetch-chart.sh valkey            -> valkey-1.0.0.tgz
#   ./fetch-chart.sh valkey-operator   -> valkey-operator-0.10.1.tgz
#
# It runs `helm pull valkey/<chart> --version <version>`, and tries again up to 5 times:
# the charts are GitHub release files, and that download sometimes fails with status 618.
set -euo pipefail
cd "$(dirname "$0")"

case "${1:-}" in
  valkey)          version=1.0.0  sha=efb890856be4b2b4378a5332ff74c0366f0d6147951bd89c405912b43c0389e7 ;;
  valkey-operator) version=0.10.1 sha=d271349736e77b4ccd4523ed3f7b8f3648242ca7a2a8d3d8f79f0a23f7d891a1 ;;
  *) echo "usage: $0 valkey|valkey-operator" >&2; exit 2 ;;
esac
file="$1-$version.tgz"

if [ ! -s "$file" ]; then
  echo "helm pull valkey/$1 --version $version"
  for attempt in 1 2 3 4 5; do
    helm pull "valkey/$1" --version "$version" && break
    [ "$attempt" = 5 ] && { echo "download failed 5 times; run the script again in a minute" >&2; exit 1; }
    sleep "$attempt"
  done
fi

if command -v sha256sum > /dev/null; then sum=$(sha256sum "$file"); else sum=$(shasum -a 256 "$file"); fi
sum=${sum%% *}
[ "$sum" = "$sha" ] || { rm -f "$file"; echo "$file does not match the pinned SHA-256; deleted" >&2; exit 1; }
echo "$file: SHA-256 OK"
```

</details>

2. See what the chart installs and which Valkey it runs:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

Use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
helm show chart ./valkey-1.0.0.tgz
```

<details class="vk-expand"><summary>Expected output</summary>

```text
description: Valkey Sentinel for automatic failover, with coordinated failover on graceful shutdown (requires Valkey 9.0 or later)
      description: Optional HAProxy front-end that routes clients to the master named by a Sentinel majority
      description: tls.volume accepts any volume source for the TLS files
      description: Readiness probe enabled by default
      description: Standalone deploymentStrategy defaults to Recreate
      description: "Breaking: persistence, extraConfig, extraEnv, extraVolumes/extraVolumeMounts, metrics labels/annotations and networkPolicy reworked; replica.replicas counts all pods. Removed keys are refused at render. See UPGRADE.md"
      description: Metrics exporter hardened by default (restricted Pod Security Standard)
appVersion: 9.1.3
description: Valkey, an open source, high-performance in-memory datastore
name: valkey
version: 1.0.0
```

</details>

</div>

</div>

3. The values file sets only what differs from the chart's defaults: the image tag, and resources. Without `replica.enabled` the chart runs one pod as a Deployment, with no persistence and no password: a quick try, not production.

<!-- source: workshops/valkey-on-kubernetes/helm/values-dev.yaml -->

<details class="vk-expand"><summary>Complete file: helm/values-dev.yaml (shipped, read only)</summary>

```yaml showLineNumbers
# Release "valkey-dev": one Valkey pod, no replicas, no persistence, no password.
# Good for a quick try in a lab cluster only.
image:
  tag: "9.2-alpine"
resources:
  requests:
    cpu: 100m
    memory: 128Mi
  limits:
    memory: 256Mi
```

</details>

4. Install the release `valkey-dev`:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): after this step, choose the namespace **valkey-helm**, then **Configuration** → **Secrets**: Helm stores the release as `sh.helm.release.v1.valkey-dev.v1`.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
helm install valkey-dev ./valkey-1.0.0.tgz -n valkey-helm --create-namespace -f helm/values-dev.yaml --wait --timeout 3m
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME: valkey-dev
NAMESPACE: valkey-helm
STATUS: deployed
REVISION: 1
```

</details>

</div>

</div>

5. Talk to it:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): open the pod in **valkey-helm**, choose **Terminal**, and run `valkey-cli PING`.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl get pods -n valkey-helm
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME                          READY   STATUS    RESTARTS   AGE
valkey-dev-78b597cf95-h6qt8   1/1     Running   0          12s
```

</details>

```bash
kubectl exec -n valkey-helm deploy/valkey-dev -c valkey -- valkey-cli PING
```

<details class="vk-expand"><summary>Expected output</summary>

```text
PONG
```

</details>

</div>

</div>

## Check

Helm lists the release, its revision and the chart:

```bash
helm list -n valkey-helm
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME      	NAMESPACE  	REVISION	UPDATED                                	STATUS  	CHART       	APP VERSION
valkey-dev	valkey-helm	1       	2026-12-01 00:20:05.021651191 +0000 UTC	deployed	valkey-1.0.0	9.1.3
```

</details>

## Why it works

A release is the chart rendered with your values, and Helm stores each revision in a Secret in the namespace, so it can show what changed and roll back (lesson 8). The chart's `appVersion` (9.1.3) is the Valkey it runs by default; the values pin `9.2-alpine` instead. Pinning the chart version, as `fetch-chart.sh` does with `helm pull --version`, keeps a release reproducible when the chart publishes a new one.

## Next

[7. Persistence, authentication and TLS](../7-persistence-auth-and-tls/)
