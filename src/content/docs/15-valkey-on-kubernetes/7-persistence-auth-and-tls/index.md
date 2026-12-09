---
title: 7. Persistence, authentication and TLS
sidebar:
  order: 1670
---

## Outcome

You can install a primary with two replicas, each with its own volume, protected by ACL users and TLS, from Secrets that never show a password.

**Time:** 10 minutes

## Real-life use case

A production cache needs what the quick try lacks: data that survives a pod replacement, a password per client, and encryption on the wire. The chart turns each on with a few values and reads the secrets from Kubernetes Secrets.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/persistence-auth-and-tls" title="valkey-prod runs a primary and two replicas with volumes; users and TLS files come from the Secrets valkey-users and valkey-tls" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/persistence-auth-and-tls">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    sec[["Secrets<br/>users, TLS files"]]
    p0[("valkey-prod-0<br/>primary, TLS")]
    p1[("valkey-prod-1, -2<br/>replicas, TLS")]
    pvc[("3 volumes<br/>1 GiB each")]
    sec -->|"mounted"| p0
    p0 -->|"replicates"| p1
    p0 -->|"data"| pvc
```

</details>

## Do it

1. Read the values:

| Value | Effect |
| --- | --- |
| `replica.enabled`, `replica.replicas: 3` | a StatefulSet: a primary and two replicas |
| `replica.replicationUser: replicator` | replicas authenticate as a user with `+psync +replconf +ping` only |
| `replica.minReplicasToWrite: 1` | the primary refuses writes when no replica is in sync |
| `persistence.enabled`, `size: 1Gi` | one volume per pod |
| `auth.usersExistingSecret`, `auth.aclUsers` | ACL users; each password is a key of the Secret `valkey-users` |
| `tls.enabled`, `tls.existingSecret` | `port 0`, `tls-port 6379`, `tls-replication yes`, files from `valkey-tls` |

<!-- source: workshops/valkey-on-kubernetes/helm/values-prod.yaml -->

<details class="vk-expand"><summary>Complete file: helm/values-prod.yaml (shipped, read only)</summary>

```yaml showLineNumbers
# Release "valkey-prod": a primary and two replicas, each with its own volume,
# ACL authentication from a Secret, and TLS from a Secret. make-secrets.sh creates both.
image:
  tag: "9.2-alpine"
replica:
  enabled: true
  replicas: 3            # the primary included
  replicationUser: replicator
  minReplicasToWrite: 1  # refuse writes when no replica is in sync
persistence:
  enabled: true
  size: 1Gi
auth:
  enabled: true
  usersExistingSecret: valkey-users  # one key per user, holding its password
  aclUsers:
    default:
      permissions: "~* &* +@all"
    replicator:
      permissions: "+psync +replconf +ping"
    app:
      permissions: "~app:* +@all -@dangerous"
tls:
  enabled: true
  existingSecret: valkey-tls  # server.crt, server.key, ca.crt
extraConfig: |
  maxmemory 128mb
  maxmemory-policy allkeys-lru
resources:
  requests:
    cpu: 100m
    memory: 128Mi
  limits:
    memory: 256Mi
```

</details>

2. Read the secrets script. It writes a random password per user into `.runtime/` (mode `0600`), creates a private CA and a certificate for every name the release uses, and loads both into Secrets. It prints no password:

<!-- source: workshops/valkey-on-kubernetes/make-secrets.sh -->

<details class="vk-expand"><summary>Complete file: make-secrets.sh (shipped, read only)</summary>

```bash showLineNumbers
#!/usr/bin/env bash
# Create the two Secrets the valkey-prod Helm release reads, without printing any password:
#   valkey-users  one random password per ACL user (default, replicator, app)
#   valkey-tls    a private CA and a server certificate for the release's service names
set -euo pipefail
cd "$(dirname "$0")"
NAMESPACE=${NAMESPACE:-valkey-helm}
RELEASE=${RELEASE:-valkey-prod}
DIR=.runtime/tls
mkdir -p "$DIR" && chmod 700 .runtime "$DIR"

kubectl get namespace "$NAMESPACE" > /dev/null 2>&1 || kubectl create namespace "$NAMESPACE"

# Passwords go from openssl into files, and from the files into the Secret.
umask 077
for user in default replicator app; do
  [ -s ".runtime/$user.password" ] || openssl rand -base64 24 | tr -d '\n' > ".runtime/$user.password"
done
kubectl create secret generic valkey-users -n "$NAMESPACE" \
  --from-file=default=.runtime/default.password \
  --from-file=replicator=.runtime/replicator.password \
  --from-file=app=.runtime/app.password \
  --dry-run=client -o yaml | kubectl apply -f -

# One certificate for every name a client or replica uses: the services and each pod behind the headless service.
if [ ! -s "$DIR/server.crt" ]; then
  openssl req -x509 -new -nodes -newkey rsa:2048 -days 30 -subj "/CN=valkey-lab-ca" \
    -keyout "$DIR/ca.key" -out "$DIR/ca.crt" 2> /dev/null
  openssl req -new -nodes -newkey rsa:2048 -subj "/CN=$RELEASE" \
    -keyout "$DIR/server.key" -out "$DIR/server.csr" 2> /dev/null
  printf 'subjectAltName=DNS:%s,DNS:%s.%s.svc.cluster.local,DNS:%s-read.%s.svc.cluster.local,DNS:*.%s-headless.%s.svc.cluster.local,DNS:localhost,IP:127.0.0.1\n' \
    "$RELEASE" "$RELEASE" "$NAMESPACE" "$RELEASE" "$NAMESPACE" "$RELEASE" "$NAMESPACE" > "$DIR/san.ext"
  openssl x509 -req -in "$DIR/server.csr" -CA "$DIR/ca.crt" -CAkey "$DIR/ca.key" -CAcreateserial \
    -days 30 -extfile "$DIR/san.ext" -out "$DIR/server.crt" 2> /dev/null
fi
kubectl create secret generic valkey-tls -n "$NAMESPACE" \
  --from-file=server.crt="$DIR/server.crt" --from-file=server.key="$DIR/server.key" --from-file=ca.crt="$DIR/ca.crt" \
  --dry-run=client -o yaml | kubectl apply -f -
```

</details>

3. Create the Secrets:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): choose **Configuration** → **Secrets**; Headlamp hides the values until you ask.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
./make-secrets.sh
```

<details class="vk-expand"><summary>Expected output</summary>

```text
secret/valkey-users created
secret/valkey-tls created
```

</details>

</div>

</div>

4. Install the release `valkey-prod` (about a minute):

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): **Workloads** → **Stateful Sets** shows `valkey-prod`, and **Storage** → **Persistent Volume Claims** its three volumes.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
helm install valkey-prod ./valkey-1.0.0.tgz -n valkey-helm -f helm/values-prod.yaml --wait --timeout 5m
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME: valkey-prod
STATUS: deployed
REVISION: 1
```

</details>

</div>

</div>

5. List its pods and volumes:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): **Workloads** → **Pods** and **Storage** → **Persistent Volume Claims**.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl get pods,pvc -n valkey-helm -l app.kubernetes.io/instance=valkey-prod
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME                READY   STATUS    RESTARTS   AGE
pod/valkey-prod-0   1/1     Running   0          44s
pod/valkey-prod-1   1/1     Running   0          30s
pod/valkey-prod-2   1/1     Running   0          16s

NAME                                              STATUS   VOLUME                           
persistentvolumeclaim/valkey-data-valkey-prod-0   Bound    pvc-d02df70f-6f67-46d6-8817-b0246
persistentvolumeclaim/valkey-data-valkey-prod-1   Bound    pvc-8ec1605a-fe14-4c06-9b8d-7f608
persistentvolumeclaim/valkey-data-valkey-prod-2   Bound    pvc-ad7e745e-17cd-450c-96bd-38d41
```

</details>

</div>

</div>

6. Connect without a password, then with one. Inside the pod, the chart provides the default user's password in the variable `VALKEY_PROBE_PASSWORD`, and the CA at `/tls/ca.crt`:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): in **valkey-prod-0**'s **Terminal**, run the same `valkey-cli` commands.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
kubectl exec -n valkey-helm valkey-prod-0 -c valkey -- valkey-cli --tls --cacert /tls/ca.crt PING
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NOAUTH Authentication required.
```

</details>

The connection is encrypted, but the default user needs its password.

```bash
kubectl exec -n valkey-helm valkey-prod-0 -c valkey -- sh -c 'VALKEYCLI_AUTH="$VALKEY_PROBE_PASSWORD" valkey-cli --tls --cacert /tls/ca.crt INFO replication'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
# Replication
role:master
connected_slaves:2
min_slaves_good_slaves:2
slave0:ip=valkey-prod-1.valkey-prod-headless.valkey-helm.svc.cluster.local,port=6379,state=online,offset=56,lag=0,type=replica
…
```

</details>

</div>

</div>

## Check

Plain TCP is refused: the release listens only with TLS:

```bash
kubectl exec -n valkey-helm valkey-prod-0 -c valkey -- valkey-cli PING
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Error: Connection reset by peer
command terminated with exit code 1
```

</details>

## Why it works

The chart writes the configuration in an init container: it reads the passwords from the Secret, writes the ACL file, and points each replica at `valkey-prod-0` through the headless Service, with `masteruser replicator`. No password is in the values file or a command line, so the values can live in git. The certificate covers the Service names and every pod behind the headless Service, which TLS replication needs. Rotating a password means updating the Secret and restarting the pods.

## Next

[8. Upgrade and roll back a release](../8-upgrade-and-roll-back/)
