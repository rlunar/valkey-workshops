---
title: Getting started
sidebar:
  order: 100
---

![Module 00: Getting started. Join the event and connect to every service](/static/img/heroes/00-getting-started.svg)

In six short lessons (about 40 minutes) you join the event, open the browser-based IDE, and connect to every service the workshop runs. Every later module assumes these connections.

## Architecture

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/00-getting-started/architecture" title="Your browser reaches code-server through CloudFront; Docker on the instance runs Valkey Bundle, PostgreSQL, Ollama and the browser tools on loopback" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/00-getting-started/architecture">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    you(["Your browser"])
    cf["CloudFront<br/>HTTPS"]
    cs["code-server<br/>password"]
    tools["Browser tools<br/>Valkey Admin · pgAdmin"]
    valkey[("Valkey Bundle<br/>127.0.0.1:16379")]
    pg[("PostgreSQL<br/>127.0.0.1:5432")]
    ollama["Ollama<br/>local models"]
    term["Terminal<br/>valkey-cli · pgcli"]
    you -->|"HTTPS"| cf
    cf --> cs
    cs -->|"/proxy/"| tools
    cs --> term
    tools --> valkey
    tools --> pg
    term --> valkey
    term --> ollama
```

</details>

## Lessons

| Lesson | You can | Time |
| --- | --- | --- |
| [1. Join the event](1-join-the-event/) | Sign in to the event and find your code-server URL and password | 5 min |
| [2. Open code-server](2-open-code-server/) | Use VS Code in the browser with the workshop code and a terminal | 5 min |
| [3. Check the services](3-check-the-services/) | List the containers in Portainer or with `docker ps`, and the Ollama models | 6 min |
| [4. Connect to Valkey](4-connect-to-valkey/) | Write and read a key in Valkey Admin and in `valkey-cli` | 8 min |
| [5. Tour Valkey Admin](5-tour-valkey-admin/) | Find keys, memory, and slow commands | 8 min |
| [6. Query PostgreSQL](6-query-postgresql/) | Run SQL on the airline database in pgAdmin and in `pgcli` | 7 min |

## Browser or CLI

Every step that talks to a data store has two tabs. **Browser** uses web tools that open inside code-server: Valkey Admin, Adminer, pgAdmin, and Portainer. **CLI** uses the terminal: `valkey-cli`, `pgcli`, `docker`, and `kubectl`. Both reach the same servers, so you can switch at any step.

The browser tools listen only on the instance's loopback address (`127.0.0.1`). You reach them through code-server, so the code-server password protects them too.

| Tool | Path after your `.cloudfront.net` address | Login |
| --- | --- | --- |
| Valkey Admin | `/proxy/8082/` | Valkey password in `~/workshop/.valkey.env` |
| pgAdmin | `/absproxy/8083/` | `PGADMIN_EMAIL` and `PGADMIN_PASSWORD` in `~/workshop/.tools.env` |
| Adminer | `/proxy/8084/` | `workshop` and the database password in `~/workshop/.db_password` |
| Portainer | `/proxy/8085/` | `admin` and `PORTAINER_PASSWORD` in `~/workshop/.tools.env` |

:::note[Running on your own machine]
These lessons use the environment that AWS provides at an event. The Valkey workshops code repository explains how to run the labs on your own machine with Docker.
:::
