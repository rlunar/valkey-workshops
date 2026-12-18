---
title: 6. Query PostgreSQL
sidebar:
  order: 160
---

## Outcome

You can run SQL in pgAdmin and in `pgcli` against the airline database, the PostgreSQL database that the caching modules put Valkey in front of.

**Time:** 7 minutes

## Real-life use case

Most caches sit in front of a relational database. Before you cache a query, you look at it in the database to see how many rows it reads and how long it takes. The cache has to beat that time.

### The dataset

The database is the [Postgres Pro airline demo database](https://postgrespro.com/community/demodb), in its two-year edition: `airtravel_2y`, about 11 GB. It models an airline's bookings, tickets, flights, airports, airplanes, seats and boarding passes. It runs on PostgreSQL 19 in the container `airtravel-postgres`, which listens on `127.0.0.1:5432` only. The data clock is fixed. `bookings.now()` returns the instant the snapshot was taken, so every workshop instance holds the same rows and the expected responses below match yours.

| Table | Rows | What it holds |
| --- | ---: | --- |
| `bookings` | 9.7 million | One purchase, with its total amount |
| `tickets` | 21.1 million | One passenger on one booking |
| `segments` | 27.6 million | One ticket on one flight, with fare class and price |
| `boarding_passes` | 26.3 million | A seat on a flight, issued at check-in |
| `flights` | 135,571 | Scheduled and actual departure and arrival |
| `routes` | 7,242 | A flight number between two airports, by validity period |
| `airports_data`, `airplanes_data`, `seats` | 5,501, 10, 1,741 | Reference data |

You sign in as `workshop`. It can read and change rows in the `bookings` schema but cannot create or drop tables. Your password is in `~/workshop/.db_password`.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/00-getting-started/query-postgresql" title="pgAdmin in the browser and pgcli in the terminal query the same airtravel_2y database in PostgreSQL on 127.0.0.1:5432" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/00-getting-started/query-postgresql">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    browser(["Your browser"])
    pgadmin["pgAdmin<br/>/absproxy/8083/"]
    db[("airtravel_2y<br/>PostgreSQL :5432")]
    term(["Terminal"])
    pgcli["pgcli"]
    browser -->|"proxy"| pgadmin
    pgadmin -->|"SQL"| db
    term --> pgcli
    pgcli -->|"same DB"| db
```

</details>

## Do it

1. Connect to PostgreSQL.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

Print the pgAdmin login and the database password in the terminal:

```bash
grep '^PGADMIN_' ~/workshop/.tools.env; cat ~/workshop/.db_password; echo
```

<details class="vk-expand"><summary>Expected response</summary>

```text
PGADMIN_EMAIL=workshop@example.com
PGADMIN_PASSWORD=<32 random characters>
<32 random characters>
```

</details>

Open pgAdmin: replace everything after `.cloudfront.net` in your code-server URL with `/absproxy/8083/`. Sign in with `PGADMIN_EMAIL` and `PGADMIN_PASSWORD`.

In the left bar, expand **Servers** → **Workshop** → **Airline (airtravel_2y)**. When pgAdmin asks for the password of `workshop`, paste the database password you printed. The server is already registered with these settings:

| Field | Value |
| --- | --- |
| Host | `127.0.0.1` |
| Port | `5432` |
| Maintenance database | `airtravel_2y` |
| Username | `workshop` |

Select **airtravel_2y** under **Databases**, then choose **Tools** → **Query Tool**. Paste each query below and run it with **F5**.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
env PGPASSWORD="$(cat ~/workshop/.db_password)" pgcli -h 127.0.0.1 -p 5432 -U workshop -d airtravel_2y
```

<details class="vk-expand"><summary>Expected response</summary>

```text
Server: PostgreSQL 19.0
…
workshop@127:airtravel_2y>
```

</details>

`env PGPASSWORD=…` passes the password to this one command only, and your shell history keeps the `$(cat …)`, not the password.

</div>

</div>

2. Run two queries, one at a time. `airports` is a view over `airports_data` that returns names in English.

```sql
SELECT COUNT(*) AS airports FROM airports;
```

![What SELECT does: COUNT(*) reads every airport and returns one number](/static/diagrams/lessons/00-getting-started/query-postgresql-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
+----------+
| airports |
|----------|
| 5501     |
+----------+
```

</details>

```sql
SELECT airport_code, airport_name, city FROM airports WHERE airport_code IN ('FRA', 'JFK', 'SEA') ORDER BY airport_code;
```

![What SELECT does: WHERE airport_code IN returns only the three matching rows, sorted by code](/static/diagrams/lessons/00-getting-started/query-postgresql-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
+--------------+-------------------+-------------------+
| airport_code | airport_name      | city              |
|--------------+-------------------+-------------------|
| FRA          | Frankfurt am Main | Frankfurt am main |
| JFK          | John F. Kennedy   | New York          |
| SEA          | Tacoma            | Seattle           |
+--------------+-------------------+-------------------+
```

</details>

3. In `pgcli`, `\dt` lists the tables, `\dv` the views, and `\q` quits. In pgAdmin, expand **airtravel_2y** → **Schemas** → **bookings** → **Tables**.

## Check

The `bookings` schema has 9 tables. The caching modules cache queries over `flights`, `routes`, `tickets` and `segments` in Valkey:

```sql
SELECT COUNT(*) AS tables FROM information_schema.tables WHERE table_schema = 'bookings' AND table_type = 'BASE TABLE';
```

<details class="vk-expand"><summary>Expected response</summary>

```text
+--------+
| tables |
|--------|
| 9      |
+--------+
```

</details>

## Next

You are ready for the modules. Start with [Valkey data structures](../../01-data-structures/), or pick any module from the workshop home page.
