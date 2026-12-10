---
title: 1. The airline app and its slow queries
sidebar:
  order: 610
---

## Outcome

You can run the airline app against PostgreSQL, see which of its queries are slow, and connect Valkey Admin to the cache server.

**Time:** 8 minutes

## Real-life use case

An airline's flight-status pages run the same SQL thousands of times an hour: one flight, its passenger manifest, a passenger's trips. The database behind them holds two years of flights: 21 million tickets and 27.6 million flight segments. Some pages find their rows through an index in a millisecond; others wait for a scan over millions of rows. A cache keeps the answers in memory so that repeated reads skip the database.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/05-caching/the-airline-app-and-its-slow-queries" title="The airline app sends SQL to PostgreSQL and keeps answers in valkey-cache; a cache miss costs a database query, a hit costs a memory read" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/05-caching/the-airline-app-and-its-slow-queries">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    user(["Flight status page"])
    app["airport_app.py<br/>Streamlit"]
    cache[("valkey-cache<br/>127.0.0.1:6379")]
    db[("PostgreSQL<br/>airtravel_2y")]
    user --> app
    app -->|"GET / SET"| cache
    app -->|"SQL"| db
```

</details>

## Do it

1. Add the **Cache** connection. This module uses `valkey-cache` on `127.0.0.1:6379`, a Valkey server for caching only, so that its memory limits and eviction experiments never touch the data of other modules.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), choose **Add Connection** and fill in the same fields as for the **Workshop** connection in [Connect to Valkey](../../00-getting-started/4-connect-to-valkey/), with alias `Cache` and port `6379`. The password is the same. Choose **Connect**, then **Send Command** (the `>_` icon).

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/05-caching/the-airline-app-and-its-slow-queries.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/05-caching/the-airline-app-and-its-slow-queries.mp4). Recorded with rrweb on the workshop instance.

</details>

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
docker exec -it valkey-cache sh -c 'VALKEYCLI_AUTH="$VALKEY_PASSWORD" exec valkey-cli'
```

<details class="vk-expand"><summary>Expected response</summary>

```text
127.0.0.1:6379>
```

</details>

This is the cache server, `valkey-cache` on `127.0.0.1:6379`, not the Valkey Bundle of other modules. Paste one command at a time at the prompt. Keep this terminal open and run `uv` commands in a second one (**Terminal** → **New Terminal** in code-server).

</div>

</div>

```bash
PING
```

![What PING does: The cache server answers](/static/diagrams/lessons/05-caching/the-airline-app-and-its-slow-queries-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
PONG
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/the-airline-app-and-its-slow-queries/01.mp4" aria-label="Valkey Admin sending PING and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PING in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/the-airline-app-and-its-slow-queries/01.mp4)

</details>

```bash
DBSIZE
```

![What DBSIZE does: The cache is empty](/static/diagrams/lessons/05-caching/the-airline-app-and-its-slow-queries-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/the-airline-app-and-its-slow-queries/02.mp4" aria-label="Valkey Admin sending DBSIZE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch DBSIZE in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/the-airline-app-and-its-slow-queries/02.mp4)

</details>

You see more keys if you ran this module before.

2. Prepare the project. `baseline-cache` holds the airline app and every program of this module:

```bash
cd ~/workshop/workshops/baseline-cache
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

```bash
uv sync --locked
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Using CPython 3.13.18
Creating virtual environment at: .venv
Resolved 111 packages in 0.81ms
…
```

</details>

`setup_env.py` creates a private `.env` file (mode `0600`) with the passwords of `valkey-cache` and PostgreSQL, copied from the workshop's private files. It never prints them. `CACHE_KEY_PREFIX` (`baseline:attendee:`) starts every key the programs write, and `CACHE_TTL` (3600) is their default lifetime in seconds.

<!-- source: workshops/baseline-cache/setup_env.py -->

<details class="vk-expand"><summary>Complete implementation · setup_env.py</summary>

```python showLineNumbers
"""Create private local configuration without printing any credentials."""

from pathlib import Path
import os
import secrets

from dotenv import dotenv_values, set_key
from rich.console import Console

def provisioned_credentials(destination: Path) -> dict:
    """Find the private service settings without importing them into the shell."""
    explicit = os.environ.get("WORKSHOP_CREDENTIALS_FILE")
    if explicit:
        if not Path(explicit).is_file():
            raise FileNotFoundError("WORKSHOP_CREDENTIALS_FILE does not exist")
        return dotenv_values(explicit)
    candidates = [parent / ".valkey.env" for parent in destination.resolve().parents]
    candidates += [Path.home() / "workshop/.valkey.env", Path.home() / "workshop/valkey/.valkey.env"]
    for candidate in candidates:
        if candidate.is_file():
            return dotenv_values(candidate)
    return {}

def main() -> None:
    destination = Path(os.environ.get("WORKSHOP_ENV_FILE", ".env"))
    if not destination.exists():
        destination.write_text(Path(".env.example").read_text())
    destination.chmod(0o600)
    settings = dotenv_values(destination)
    provisioned = provisioned_credentials(destination)
    if not settings.get("VALKEY_PASSWORD"):
        password = os.environ.get("VALKEY_PASSWORD") or provisioned.get("VALKEY_PASSWORD") or secrets.token_urlsafe(32)
        set_key(destination, "VALKEY_PASSWORD", password)
    if not settings.get("SECRET_KEY"):
        set_key(destination, "SECRET_KEY", secrets.token_urlsafe(32))
    if not settings.get("VECTOR_PASSWORD"):
        set_key(destination, "VECTOR_PASSWORD", os.environ.get("VECTOR_PASSWORD") or dotenv_values(destination)["VALKEY_PASSWORD"])
    if not settings.get("DB_PASSWORD"):
        for parent in destination.resolve().parents:
            password_file = parent / ".db_password"
            if password_file.is_file():
                set_key(destination, "DB_PASSWORD", password_file.read_text().strip())
                break
    Console().print(f"[green]Private configuration ready:[/green] {destination}")
    Console().print("Match VALKEY_PASSWORD, VECTOR_PASSWORD and DB_PASSWORD to the provisioned services.")

if __name__ == "__main__":
    main()
```

</details>

```bash
uv run python setup_env.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Private configuration ready: .env
Match VALKEY_PASSWORD, VECTOR_PASSWORD and DB_PASSWORD to the provisioned services.
```

</details>

3. Run the three kinds of query the app makes, in PostgreSQL directly.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

Open pgAdmin (`/absproxy/8083/` after your `.cloudfront.net` address) and connect to **Airline (airtravel_2y)** as in [Query PostgreSQL](../../00-getting-started/6-query-postgresql/). Select **airtravel_2y**, choose **Tools** → **Query Tool**, and run each statement with **F5**. The time is under the result, in **Messages**.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
env PGPASSWORD="$(cat ~/workshop/.db_password)" pgcli -h 127.0.0.1 -p 5432 -U workshop -d airtravel_2y
```

<details class="vk-expand"><summary>Expected response</summary>

```text
workshop@127:airtravel_2y>
```

</details>

Paste one statement at a time. pgcli prints the time after each result.

</div>

</div>

```sql
SELECT flight_id, route_no, status, scheduled_departure, scheduled_arrival FROM flights WHERE flight_id = 115;
```

![What the SQL does: One flight by its primary key: an index lookup](/static/diagrams/lessons/05-caching/the-airline-app-and-its-slow-queries-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
+-----------+----------+---------+------------------------+------------------------+
| flight_id | route_no | status  | scheduled_departure    | scheduled_arrival      |
|-----------+----------+---------+------------------------+------------------------|
| 115       | PG0231   | Arrived | 2024-12-25 15:35:00+00 | 2024-12-25 17:30:00+00 |
+-----------+----------+---------+------------------------+------------------------+
SELECT 1
Time: 0.002s
```

</details>

```sql
SELECT COUNT(*) AS passengers FROM segments WHERE flight_id = 115;
```

![What the SQL does: The manifest size: the flight_id index finds 160 of 27.6 million segments](/static/diagrams/lessons/05-caching/the-airline-app-and-its-slow-queries-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
+------------+
| passengers |
|------------|
| 160        |
+------------+
SELECT 1
Time: 0.001s
```

</details>

A segment is one ticket on one flight, so 160 segments means 160 passengers. Now find the tickets of one of them. `passenger_id` is the number of the passenger's travel document:

```sql
SELECT ticket_no, book_ref, passenger_name FROM tickets WHERE passenger_id = 'CN 3954659102685' ORDER BY ticket_no;
```

![What the SQL does: One passenger's tickets: no index on passenger_id, so PostgreSQL scans all 21.1 million tickets](/static/diagrams/lessons/05-caching/the-airline-app-and-its-slow-queries-commands/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
+---------------+----------+----------------+
| ticket_no     | book_ref | passenger_name |
|---------------+----------+----------------|
| 0005432000301 | 1AHDEO   | Fang Dai       |
| 0005432000307 | 1AHDEO   | Fang Dai       |
| 0005436656817 | XTXD3T   | Fang Dai       |
| 0005451005839 | 6UU5YG   | Fang Dai       |
+---------------+----------+----------------+
SELECT 4
Time: 0.454s
```

</details>

The first two queries take about a millisecond because an index finds their rows. The third returns 4 rows but takes about half a second: `tickets` has no index on `passenger_id`, so PostgreSQL reads all 1.7 GB of the table. Prefix it with `EXPLAIN` to see `Parallel Seq Scan on tickets`. The app's **Passenger Flights** page runs this scan and then joins the tickets to their flights, routes, airports and boarding passes. A page that runs it on every view waits that long every time.

4. Start the airline app. It runs the same queries and caches their answers in `valkey-cache`:

```bash
uv run streamlit run airport_app.py --server.address 127.0.0.1
```

<details class="vk-expand"><summary>Expected output</summary>

```text
You can now view your Streamlit app in your browser.

  Local URL: http://localhost:8501
```

</details>

Choose **Open in Browser** in the code-server notification; the app opens under `/proxy/8501/`. Choose **Get Flight Details** for flight 115 twice, then **Get Manifest** and **Get Passenger Flights** twice each. The first click of each reads PostgreSQL (red bars); the second reads Valkey (green bars).

<img src="/static/img/en/cache-me-if-you-can/database-query-caching/airport_app_postgresql_latency.png" alt="Query latency chart of the airline app: a 1,276 ms passenger-flights query from PostgreSQL (7 joins) next to cached reads under 1 ms" width="800" loading="lazy" decoding="async" />

Stop the app with **Ctrl+C** in its terminal.

## Check

The cache server starts without a memory limit, and `noeviction` means it would refuse writes rather than delete keys when full. Lesson 9 changes that:

```bash
CONFIG GET maxmemory-policy
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "maxmemory-policy"
2) "noeviction"
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/the-airline-app-and-its-slow-queries/03.mp4" aria-label="Valkey Admin sending CONFIG GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/the-airline-app-and-its-slow-queries/03.mp4)

</details>

## Why it works

A relational database answers each query from disk-backed pages and indexes, and the cost grows with the joins and the rows it reads. Valkey keeps a finished answer in memory under a key, so a repeated read costs one network round trip. The next lessons build that cache step by step.

## Next

[2. Cache-aside](../2-cache-aside/)
