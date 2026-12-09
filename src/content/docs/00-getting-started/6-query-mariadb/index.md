---
title: 6. Query MariaDB
sidebar:
  order: 160
---

## Outcome

You can run SQL against the airline database (FlughafenDB) in Adminer and in `mycli`, the database the caching modules put Valkey in front of.

**Time:** 7 minutes

## Real-life use case

Most caches sit in front of a relational database. Before you cache a query you look at it in the database: how many rows it reads and how long it takes. That number is what the cache has to beat.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/00-getting-started/query-mariadb" title="Adminer in the browser and mycli in the terminal query the same FlughafenDB database in MariaDB on 127.0.0.1:3306" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/00-getting-started/query-mariadb">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    browser(["Your browser"])
    adminer["Adminer<br/>/proxy/8084/"]
    db[("flughafendb_large<br/>MariaDB 127.0.0.1:3306")]
    term(["Terminal"])
    mycli["mycli"]
    browser -->|"proxy"| adminer
    adminer -->|"SQL"| db
    term --> mycli
    mycli -->|"same DB"| db
```

</details>

## Do it

1. Connect to MariaDB.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

Print the database password in the terminal:

```bash
cat ~/workshop/.db_password; echo
```

<details class="vk-expand"><summary>Expected response</summary>

```text
<32 random characters>
```

</details>

Open Adminer: replace everything after `.cloudfront.net` in your code-server URL with `/proxy/8084/`. Sign in with:

| Field | Value |
| --- | --- |
| System | MySQL / MariaDB |
| Server | `127.0.0.1` |
| Username | `flughafen_user` |
| Password | the password you printed |
| Database | `flughafendb_large` |

<img src="/static/img/en/00-getting-started/browser-tools/adminer-login.png" alt="Adminer login form filled in for MariaDB on 127.0.0.1 with user flughafen_user and database flughafendb_large" width="800" loading="lazy" decoding="async" />

Choose **SQL command** to run the queries below; choose **Execute** after each.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
mycli -h 127.0.0.1 -P 3306 -u flughafen_user -p "$(cat ~/workshop/.db_password)" -D flughafendb_large
```

<details class="vk-expand"><summary>Expected response</summary>

```text
MariaDB 11…
mycli 1.27.0
…
flughafendb_large>
```

</details>

</div>

</div>

2. Run two queries, one at a time.

:::caution[First query]
The first query after the instance starts can take up to two minutes while MariaDB loads the data from disk.
:::

```sql
SELECT COUNT(*) AS airports FROM airport;
```

![What SELECT does: COUNT(*) reads the whole airport table and returns one number](/static/diagrams/lessons/00-getting-started/query-mariadb-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
+----------+
| airports |
+----------+
| 9856     |
+----------+
```

</details>

```sql
SELECT iata, name FROM airport WHERE iata IN ('FRA', 'JFK', 'SEA') ORDER BY iata;
```

![What SELECT does: WHERE iata IN returns only the three matching rows, sorted by code](/static/diagrams/lessons/00-getting-started/query-mariadb-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
+------+---------------------+
| iata | name                |
+------+---------------------+
| FRA  | FRANKFURT/ MAIN     |
| JFK  | KENNEDY INTL        |
| SEA  | SEATTLE-TACOMA INTL |
+------+---------------------+
```

</details>

<img src="/static/img/en/00-getting-started/browser-tools/adminer-query.png" alt="Adminer SQL command page showing the FRA, JFK and SEA airport rows" width="800" loading="lazy" decoding="async" />

3. In `mycli`, `\dt` lists the tables and `\q` quits. In Adminer, the left bar lists the tables.

## Check

The database has 14 tables, including `airport`, `flight`, `booking`, and `passenger`. The caching modules cache queries over these tables in Valkey:

```sql
SELECT COUNT(*) AS tables FROM information_schema.tables WHERE table_schema = 'flughafendb_large';
```

<details class="vk-expand"><summary>Expected response</summary>

```text
+--------+
| tables |
+--------+
| 14     |
+--------+
```

</details>

## Next

You are ready for the modules. Start with [Valkey data structures](../../01-data-structures/), or pick any module from the workshop home page.
