---
title: 2. Open code-server
sidebar:
  order: 120
---

## Outcome

You have VS Code running in your browser on the workshop instance, with the workshop code open and a terminal ready.

**Time:** 5 minutes

## Real-life use case

Teams use browser-based IDEs such as code-server for onboarding, training, and locked-down laptops: the tools, runtimes, and data stores run on one server, and every person gets the same setup through a single HTTPS URL.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/00-getting-started/open-code-server" title="Your browser reaches code-server on the workshop instance through CloudFront; the password protects the IDE and every browser tool behind it" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/00-getting-started/open-code-server">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    browser(["Your browser"])
    cf["CloudFront<br/>HTTPS"]
    cs["code-server<br/>password"]
    home[["~/workshop<br/>code + terminal"]]
    browser -->|"URL"| cf
    cf -->|"instance"| cs
    cs -->|"Explorer"| home
```

</details>

## Do it

1. In **Event Outputs**, copy the **Password**, then open the **URL** in a new tab.
2. Paste the password and choose **Submit**.

<img src="/static/img/en/00-getting-started/vs-code-server/02-vs-code-server.png" alt="Code-server login page with a password field, Submit button, and arrow showing where to paste the password" width="800" loading="lazy" decoding="async" />

3. Pick a color theme, or skip it. Close the welcome tab and any side panels.

<img src="/static/img/en/00-getting-started/vs-code-server/06-workshop-studio.png" alt="VS Code welcome page with an arrow pointing to the color-theme choices" width="800" loading="lazy" decoding="async" />

4. Open a terminal: **Terminal** > **New Terminal** (or `` Ctrl+` ``). Add two more terminal tabs with **+**; some lessons run three programs at once.

<img src="/static/img/en/00-getting-started/vs-code-server/07-vs-code-terminal.png" alt="VS Code Terminal menu open with New Terminal highlighted above the integrated terminal" width="800" loading="lazy" decoding="async" />

5. If the browser asks to allow clipboard access, choose **Allow**, so that you can paste commands into the terminal.

<img src="/static/img/en/00-getting-started/coding-tools/code_tools_03-2.png" alt="Browser clipboard permission dialog over code-server with an arrow to the Allow button" width="800" loading="lazy" decoding="async" />

6. In the terminal, list the workshop folder:

```bash
ls ~/workshop ~/workshop/workshops
```

<details class="vk-expand"><summary>Expected response</summary>

```text
/home/ubuntu/workshop:
cache_me_if_you_can  datasets  docs  infra  quickstart.sh  README.md  workshops

/home/ubuntu/workshop/workshops:
baseline-cache  genai-weather  python-common  README.md  recommendations
redis-to-valkey-migration  semantic-faq  tests  valkey-data-structures
```

</details>

You see the Airport app folder and one project per module. Each lesson names the folder it uses.

## Check

The generated passwords are in three private files in `~/workshop`:

```bash
ls ~/workshop/.*env ~/workshop/.db_password
```

<details class="vk-expand"><summary>Expected response</summary>

```text
/home/ubuntu/workshop/.db_password
/home/ubuntu/workshop/.tools.env
/home/ubuntu/workshop/.valkey.env
```

</details>

`.valkey.env` holds the Valkey password, `.db_password` the PostgreSQL password of the `workshop` user, and `.tools.env` the pgAdmin and Portainer logins. Only your user can read them.

## Next

[3. Check the services](../3-check-the-services/)
