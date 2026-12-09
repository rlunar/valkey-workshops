---
title: 4. Connect to Valkey
sidebar:
  order: 140
---

## Outcome

You are connected to Valkey from the browser with Valkey Admin and from the terminal with `valkey-cli`, and you have written and read your first key.

**Time:** 8 minutes

## Real-life use case

Engineers keep a GUI and a CLI connected to the same Valkey server: the GUI to browse keys and watch the server, the CLI to script and paste exact commands. Both speak the same protocol, so a key written in one shows up in the other at once.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/00-getting-started/connect-to-valkey" title="Valkey Admin in the browser and valkey-cli in the terminal reach the same Valkey Bundle server on 127.0.0.1:16379" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/00-getting-started/connect-to-valkey">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    browser(["Your browser"])
    admin["Valkey Admin<br/>/proxy/8082/"]
    bundle[("valkey-bundle<br/>127.0.0.1:16379")]
    term(["Terminal"])
    cli["valkey-cli<br/>docker exec"]
    browser -->|"proxy"| admin
    admin -->|"password"| bundle
    term --> cli
    cli -->|"same server"| bundle
```

</details>

## Do it

1. Connect.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

Print the Valkey password in the terminal and copy the value after `=`:

```bash
grep VALKEY_PASSWORD ~/workshop/.valkey.env
```

<details class="vk-expand"><summary>Expected response</summary>

```text
VALKEY_PASSWORD=<64 random hexadecimal characters>
```

</details>

Open Valkey Admin: replace everything after `.cloudfront.net` in your code-server URL with `/proxy/8082/`. Choose **Add Connection** and fill in:

| Field | Value |
| --- | --- |
| Endpoint Type | Node |
| Alias | Workshop |
| Host, Port | `127.0.0.1`, `16379` |
| Auth Type | Password |
| Username, Password | `default`, the password you copied |
| Use TLS | off |

Choose **Connect**. Valkey Admin stores the connection in this browser, so later lessons only open it.

<img src="/static/img/en/00-getting-started/browser-tools/valkey-admin-add-connection.png" alt="Valkey Admin Add Connection form filled in for host 127.0.0.1, port 16379, user default, TLS off" width="800" loading="lazy" decoding="async" />

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/00-getting-started/connect-to-valkey.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/00-getting-started/connect-to-valkey.mp4). Recorded with rrweb on the workshop instance.

</details>

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

Start `valkey-cli` inside the Valkey Bundle container. It reads the password from the container's environment, so the password never appears in your command line:

```bash
docker exec -it valkey-bundle sh -c 'VALKEYCLI_AUTH="$VALKEY_PASSWORD" exec valkey-cli'
```

<details class="vk-expand"><summary>Expected response</summary>

```text
127.0.0.1:6379>
```

</details>

</div>

</div>

2. Write a key and read it back. In Valkey Admin, open the connection, choose **Send Command** (the `>_` icon in the left bar), paste one command and choose **Send**. In the CLI, paste one command at a time at the `127.0.0.1:6379>` prompt.

```bash
PING
```

![What PING does: The server answers PONG: the connection and password work](/static/diagrams/lessons/00-getting-started/connect-to-valkey-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
PONG
```

<video class="vk-video" src="/static/recordings/lessons/00-getting-started/connect-to-valkey/01.mp4" aria-label="Valkey Admin sending PING and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PING in Valkey Admin as a video (MP4)](/static/recordings/lessons/00-getting-started/connect-to-valkey/01.mp4)

</details>

```bash
SET greeting "hello, valkey"
```

![What SET does: SET creates the string key greeting](/static/diagrams/lessons/00-getting-started/connect-to-valkey-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/00-getting-started/connect-to-valkey/02.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/00-getting-started/connect-to-valkey/02.mp4)

</details>

```bash
GET greeting
```

![What GET does: GET reads the value back](/static/diagrams/lessons/00-getting-started/connect-to-valkey-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"hello, valkey"
```

<video class="vk-video" src="/static/recordings/lessons/00-getting-started/connect-to-valkey/03.mp4" aria-label="Valkey Admin sending GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/00-getting-started/connect-to-valkey/03.mp4)

</details>

```bash
TYPE greeting
```

![What TYPE does: TYPE names the data structure the key holds](/static/diagrams/lessons/00-getting-started/connect-to-valkey-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
string
```

<video class="vk-video" src="/static/recordings/lessons/00-getting-started/connect-to-valkey/04.mp4" aria-label="Valkey Admin sending TYPE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TYPE in Valkey Admin as a video (MP4)](/static/recordings/lessons/00-getting-started/connect-to-valkey/04.mp4)

</details>

```bash
TTL greeting
```

![What TTL does: TTL -1: the key has no expiry and stays until deleted](/static/diagrams/lessons/00-getting-started/connect-to-valkey-commands/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) -1
```

<video class="vk-video" src="/static/recordings/lessons/00-getting-started/connect-to-valkey/05.mp4" aria-label="Valkey Admin sending TTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/00-getting-started/connect-to-valkey/05.mp4)

</details>

`TTL` returns `-1` because the key never expires. Valkey Admin shows the same replies without the quotes and the `(integer)` label.

<img src="/static/img/en/00-getting-started/browser-tools/valkey-admin-sendcommand.png" alt="Valkey Admin Send Command page showing the GET greeting command and its hello, valkey reply" width="800" loading="lazy" decoding="async" />

3. Ask the server what it is and which modules it loaded:

```bash
INFO server
```

![What INFO server does: INFO server describes the process: version, mode and port](/static/diagrams/lessons/00-getting-started/connect-to-valkey-commands/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
# Server
redis_version:7.2.4
server_name:valkey
valkey_version:9.2.0
…
server_mode:standalone
os:Linux 7.0.0-1018-aws aarch64
…
tcp_port:6379
…
```

<video class="vk-video" src="/static/recordings/lessons/00-getting-started/connect-to-valkey/06.mp4" aria-label="Valkey Admin sending INFO server and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch INFO server in Valkey Admin as a video (MP4)](/static/recordings/lessons/00-getting-started/connect-to-valkey/06.mp4)

</details>

```bash
MODULE LIST
```

![What MODULE LIST does: MODULE LIST shows the modules Valkey Bundle loaded; later lessons use them](/static/diagrams/lessons/00-getting-started/connect-to-valkey-commands/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) "name"
   2) "json"
   3) "ver"
   4) (integer) 10100
   …
2) 1) "name"
   2) "search"
   …
3) 1) "name"
   2) "bf"
   …
4) 1) "name"
   2) "ldap"
   …
5) 1) "name"
   2) "lua"
   …
```

<video class="vk-video" src="/static/recordings/lessons/00-getting-started/connect-to-valkey/07.mp4" aria-label="Valkey Admin sending MODULE LIST and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch MODULE LIST in Valkey Admin as a video (MP4)](/static/recordings/lessons/00-getting-started/connect-to-valkey/07.mp4)

</details>

`valkey_version` starts with `9.2.` and `server_mode` is `standalone` (`redis_version` is kept for older clients). The modules are `json`, `search`, `bf` (Bloom), `ldap`, and `lua`: later lessons use them.

## Check

The key is there:

```bash
EXISTS greeting
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/00-getting-started/connect-to-valkey/08.mp4" aria-label="Valkey Admin sending EXISTS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXISTS in Valkey Admin as a video (MP4)](/static/recordings/lessons/00-getting-started/connect-to-valkey/08.mp4)

</details>

The CLI prompt says port `6379` because `valkey-cli` runs inside the container; Docker publishes that port to the host as `127.0.0.1:16379`. Type `exit` to leave `valkey-cli`.

## Next

[5. Tour Valkey Admin](../5-tour-valkey-admin/)
