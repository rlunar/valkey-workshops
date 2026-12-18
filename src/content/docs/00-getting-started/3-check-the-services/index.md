---
title: 3. Check the services
sidebar:
  order: 130
---

## Outcome

You can see every service the workshop runs, in Portainer or with `docker ps`, and the AI models Ollama serves.

**Time:** 6 minutes

## Real-life use case

When an app misbehaves, the first question on call is "is everything it depends on running?". A container list answers it in seconds: which containers are up, which image version each runs, and which port each one listens on.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/00-getting-started/check-the-services" title="Docker runs three Valkey servers, PostgreSQL, and the browser tools on 127.0.0.1; Ollama serves the AI models" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/00-getting-started/check-the-services">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    you(["You<br/>Portainer · docker ps"])
    docker["Docker<br/>8 containers"]
    valkey[("Valkey ×3<br/>6379 · 6380 · 16379")]
    pg[("PostgreSQL<br/>5432")]
    tools["Browser tools<br/>8082-8085"]
    ollama["Ollama<br/>5 models"]
    you -->|"list"| docker
    docker --> valkey
    docker --> pg
    docker --> tools
    you -->|"ollama list"| ollama
```

</details>

## Do it

1. List the containers.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

Print the Portainer password in the terminal:

```bash
grep PORTAINER_PASSWORD ~/workshop/.tools.env
```

<details class="vk-expand"><summary>Expected response</summary>

```text
PORTAINER_PASSWORD=<32 random hexadecimal characters>
```

</details>

Open Portainer: take your code-server URL, replace everything after `.cloudfront.net` with `/proxy/8085/`, and open it in a new tab. Sign in as `admin` with that password, choose the **primary** environment, then **Containers**.

<img src="/static/img/en/00-getting-started/browser-tools/portainer-containers.png" alt="Portainer container list with eight running containers: adminer, flughafendb_mariadb, pgadmin, portainer, valkey-admin, valkey-bundle, valkey-cache and valkey-server" width="800" loading="lazy" decoding="async" />

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
docker ps --format 'table {{.Image}}\t{{.Ports}}\t{{.Names}}'
```

<details class="vk-expand"><summary>Expected response</summary>

```text
IMAGE                                       PORTS                       NAMES
adminer:6.3.1-standalone                                                adminer
dpage/pgadmin4:9.19                                                     pgadmin
portainer/portainer-ce:2.45.4-alpine                                    portainer
rlunaws/postgrespro-airtravel:2y-20261126   127.0.0.1:5432->5432/tcp    airtravel-postgres
valkey/valkey-admin:1.3.0                                               valkey-admin
valkey/valkey-bundle:9.2-alpine             127.0.0.1:16379->6379/tcp   valkey-bundle
valkey/valkey:9.2-alpine                    127.0.0.1:6379->6379/tcp    valkey-cache
valkey/valkey:9.2-alpine                    127.0.0.1:6380->6379/tcp    valkey-server
```

</details>

`docker ps` sorts by creation time, so your order can differ.

</div>

</div>

2. List the AI models that later modules use:

```bash
ollama list
```

<details class="vk-expand"><summary>Expected response</summary>

```text
NAME                              ID              SIZE      MODIFIED
qwen3-embedding:0.6b              ac6da0dfba84    639 MB    36 minutes ago
nomic-embed-text-v2-moe:latest    ff9c2f10ef5e    957 MB    36 minutes ago
all-minilm:l6-v2                  1b226e2802db    45 MB     36 minutes ago
gpt-oss:20b                       f38aa0c53da5    13 GB     36 minutes ago
codellama:latest                  8fdf8f752f6e    3.8 GB    38 minutes ago
```

</details>

The `MODIFIED` times differ on your instance.

## Check

Eight containers are running. The four data stores publish their ports on `127.0.0.1` only; the browser tools share the host network and also listen on `127.0.0.1` (ports 8082-8085). Count them:

```bash
docker ps -q | wc -l
```

<details class="vk-expand"><summary>Expected response</summary>

```text
8
```

</details>

| Container | Port | Used for |
| --- | --- | --- |
| valkey-bundle | 16379 | Valkey 9.2 with the JSON, Search, Bloom and LDAP modules: most lessons |
| valkey-cache, valkey-server | 6379, 6380 | Plain Valkey 9.2 for the caching modules |
| airtravel-postgres | 5432 | PostgreSQL 19 with the airline database (`airtravel_2y`) behind the caching lessons |
| valkey-admin, pgadmin, adminer, portainer | 8082-8085 | Browser tools, behind the code-server password |

## Next

[4. Connect to Valkey](../4-connect-to-valkey/)
