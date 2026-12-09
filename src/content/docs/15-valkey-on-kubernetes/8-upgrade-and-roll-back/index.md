---
title: 8. Upgrade and roll back a release
sidebar:
  order: 1680
---

## Outcome

You can change a release with helm upgrade, read its history, and return to an earlier revision with helm rollback.

**Time:** 8 minutes

## Real-life use case

A change to a running cache goes through the same values file as the install: review it, upgrade, check, and keep the way back one command away.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/upgrade-and-roll-back" title="helm upgrade adds a fourth pod as revision 2; helm rollback 1 returns to three pods as revision 3, and the fourth volume stays" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/15-valkey-on-kubernetes/upgrade-and-roll-back">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    r1["Revision 1<br/>3 pods"]
    r2["Revision 2<br/>4 pods"]
    r3["Revision 3<br/>rollback to 1"]
    pvc[("valkey-data-…-3<br/>kept")]
    r1 -->|"upgrade"| r2
    r2 -->|"rollback"| r3
    r2 -->|"creates"| pvc
```

</details>

## Do it

1. Add a fourth pod, a third replica, with the same values plus one change:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): **Workloads** → **Stateful Sets** → **valkey-prod** shows the fourth pod.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
helm upgrade valkey-prod ./valkey-1.0.0.tgz -n valkey-helm -f helm/values-prod.yaml --set replica.replicas=4 --wait --timeout 5m
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Release "valkey-prod" has been upgraded. Happy Helming!
STATUS: deployed
REVISION: 2
```

</details>

```bash
kubectl get pods -n valkey-helm -l app.kubernetes.io/instance=valkey-prod
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME            READY   STATUS    RESTARTS   AGE
valkey-prod-0   1/1     Running   0          61s
valkey-prod-1   1/1     Running   0          47s
valkey-prod-2   1/1     Running   0          33s
valkey-prod-3   1/1     Running   0          16s
```

</details>

</div>

</div>

2. Read the history:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Headlamp (`/absproxy/8087/` after your `.cloudfront.net` address): **Configuration** → **Secrets** in **valkey-helm** has one `sh.helm.release.v1.valkey-prod.v<revision>` Secret per revision.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
helm history valkey-prod -n valkey-helm
```

<details class="vk-expand"><summary>Expected output</summary>

```text
REVISION	UPDATED                 	STATUS    	CHART       	APP VERSION	DESCRIPTION     
1       	Tue Dec  1 00:20:18 2026	superseded	valkey-1.0.0	9.1.3      	Install complete
2       	Tue Dec  1 00:21:02 2026	deployed  	valkey-1.0.0	9.1.3      	Upgrade complete
```

</details>

</div>

</div>

3. Roll back to revision 1:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

Use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
helm rollback valkey-prod 1 -n valkey-helm --wait --timeout 5m
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Rollback was a success! Happy Helming!
```

</details>

```bash
helm history valkey-prod -n valkey-helm
```

<details class="vk-expand"><summary>Expected output</summary>

```text
REVISION	UPDATED                 	STATUS    	CHART       	APP VERSION	DESCRIPTION     
1       	Tue Dec  1 00:20:18 2026	superseded	valkey-1.0.0	9.1.3      	Install complete
2       	Tue Dec  1 00:21:02 2026	superseded	valkey-1.0.0	9.1.3      	Upgrade complete
3       	Tue Dec  1 00:21:19 2026	deployed  	valkey-1.0.0	9.1.3      	Rollback to 1
```

</details>

</div>

</div>

## Check

Three pods again, but four volumes: the fourth stays until you delete it:

```bash
kubectl get pvc -n valkey-helm -l app.kubernetes.io/instance=valkey-prod
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NAME                        STATUS   VOLUME                 
valkey-data-valkey-prod-0   Bound    pvc-d02df70f-6f67-46d6-
valkey-data-valkey-prod-1   Bound    pvc-8ec1605a-fe14-4c06-
valkey-data-valkey-prod-2   Bound    pvc-ad7e745e-17cd-450c-
valkey-data-valkey-prod-3   Bound    pvc-2fe2425a-e8f5-40ef-
```

</details>

## Why it works

A rollback is a new revision with old values, not an undo: Helm renders revision 1 again and applies the difference, so the StatefulSet shrinks to three pods. It does not touch the data: StatefulSet volumes outlive their pods, so a later scale-up finds the old data again, and you delete the claim yourself when you are sure (`kubectl delete pvc valkey-data-valkey-prod-3 -n valkey-helm`). Changes that a StatefulSet cannot make in place, such as volume size, need a new release.

## Next

[9. Install the Valkey operator](../9-install-the-operator/)
