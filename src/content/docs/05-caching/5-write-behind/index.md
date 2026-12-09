---
title: 5. Write-behind
sidebar:
  order: 650
---

## Outcome

You can answer writes at cache speed by queueing the database update in a Valkey list and applying it in the background.

**Time:** 8 minutes

## Real-life use case

A flight-operations screen updates hundreds of flights a minute. Write-behind (write-back) answers each update as soon as the cache holds it and a task is queued; a worker writes the database a moment later.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/05-caching/write-behind" title="Write-behind: SET the cache and RPUSH a task in one round trip; a worker moves the task to a processing list, updates MariaDB and removes it" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/05-caching/write-behind">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["LLEN baseline:attendee:flight_updates_queue<br/>→ (integer) 0"]
    s2["LLEN baseline:attendee:flight_updates_processing<br/>→ (integer) 0"]
    s3["GET baseline:attendee:flight:115<br/>→ '{'flight_id': 115, 'flightno': 'A…"]
    s1 --> s2
    s2 --> s3
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/05-caching/write-behind-sequence" title="Between the RPUSH and the worker, the cache is newer than the database" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/05-caching/write-behind-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant app as App
    participant valkey as valkey-cache
    participant worker as Worker
    participant db as MariaDB
    Note left of app: a few ms
    app->>valkey: SET …:flight:115 <new row> + RPUSH …:flight_updates_queue <task>
    valkey-->>app: OK, 1
    app->>app: update acknowledged
    Note over db: still the old departure
    Note over app,db: later: the worker
    worker->>valkey: LMOVE queue → processing
    valkey-->>worker: <task>
    worker->>db: UPDATE flight SET departure = …
    db-->>worker: 1 row
    worker->>valkey: LREM processing <task>
    valkey-->>worker: 1
```

</details>

## Do it

1. Read the write path and the worker in `daos/write_behind_cache.py`:

| Function | What it does |
| --- | --- |
| `update_flight_departure()` | one pipeline: `SET` the new row in the cache, `RPUSH` a JSON task to `flight_updates_queue` |
| `process_queue()` | `LMOVE` a task to `flight_updates_processing`, apply it in a database transaction, then remove it |
| `recover_processing_tasks()` | after a crash, moves unfinished tasks back to the queue (at-least-once delivery) |
| `_retry_or_dead_letter()` | after `WRITE_BEHIND_MAX_RETRIES` failures, moves a task to a dead-letter list |

`samples/demo_write_behind_cache.py` delays flight 115 by two hours, shows the cache and the database disagreeing, processes the queue, shows them agreeing, and restores the times.

<!-- source: workshops/baseline-cache/daos/write_behind_cache.py -->

<details class="vk-expand"><summary>Complete implementation · daos/write_behind_cache.py, used by samples/demo_write_behind_cache.py</summary>

```python showLineNumbers
"""
Write-behind cache pattern implementation.

Updates are published atomically to Valkey and processed with at-least-once
semantics. A task remains in a processing list until its database transaction
commits, and bounded retries route poison tasks to a dead-letter list.
"""

import json
import os
from rich.console import Console
print = Console(soft_wrap=True).print
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
from uuid import uuid4

from sqlalchemy import text
from sqlalchemy.engine import Engine

# Add parent directory to path when running as a script.
if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).parent.parent))

from core import get_cache_client, get_db_engine, quote_identifier
from glide_sync import Batch, ExpirySet, ExpiryType, ListDirection

class WriteBehindCache:
    """Write-behind cache implementation for flight data."""

    QUEUE_KEY = "flight_updates_queue"
    PROCESSING_KEY = "flight_updates_processing"
    DEAD_LETTER_KEY = "flight_updates_dead_letter"

    def __init__(
        self,
        db_engine: Optional[Engine] = None,
        cache: Optional[Any] = None,
        max_retries: Optional[int] = None,
    ):
        """Initialize injectable database and transactional cache connections."""
        self.db_engine = db_engine or get_db_engine()
        self.cache = cache or get_cache_client()
        self.QUEUE_KEY = self.cache.key(self.QUEUE_KEY)
        self.PROCESSING_KEY = self.cache.key(self.PROCESSING_KEY)
        self.DEAD_LETTER_KEY = self.cache.key(self.DEAD_LETTER_KEY)
        self.default_ttl = int(os.getenv("CACHE_TTL", "3600"))
        self.max_retries = max_retries or int(
            os.getenv("WRITE_BEHIND_MAX_RETRIES", "3")
        )

        cache_type = getattr(self.cache, "cache_type", "valkey").lower()
        if cache_type not in {"redis", "valkey"}:
            raise ValueError(
                "WriteBehindCache requires Redis or Valkey for transactions and lists"
            )
        if self.max_retries < 1:
            raise ValueError("WRITE_BEHIND_MAX_RETRIES must be at least 1")

    def _generate_cache_key(self, entity_type: str, entity_id: int) -> str:
        """Generate a cache key for an entity."""
        return f"{entity_type}:{entity_id}"

    def _quote_identifier(self, identifier: str) -> str:
        """Quote a SQL identifier for the configured database dialect."""
        return quote_identifier(self.db_engine, identifier)

    def _flight_query(self) -> str:
        """Build the shared flight query with portable reserved identifiers."""
        from_column = self._quote_identifier("from")
        to_column = self._quote_identifier("to")
        return f"""
            SELECT
                f.flight_id,
                f.flightno,
                f.departure,
                f.arrival,
                f.airline_id,
                f.airplane_id,
                dep.iata AS from_airport,
                arr.iata AS to_airport,
                al.airlinename
            FROM flight f
            JOIN airport dep ON f.{from_column} = dep.airport_id
            JOIN airport arr ON f.{to_column} = arr.airport_id
            JOIN airline al ON f.airline_id = al.airline_id
            WHERE f.flight_id = :flight_id
        """

    def get_flight(
        self, flight_id: int
    ) -> tuple[Optional[Dict], str, float, str, str]:
        """Get flight data using the cache-aside pattern."""
        cache_key = self._generate_cache_key("flight", flight_id)
        start_time = time.perf_counter()
        cached_data = self.cache.get(cache_key)

        if cached_data:
            latency_ms = (time.perf_counter() - start_time) * 1000
            return json.loads(cached_data), "CACHE_HIT", latency_ms, cache_key, ""

        query_str = self._flight_query()
        with self.db_engine.connect() as conn:
            row = conn.execute(text(query_str), {"flight_id": flight_id}).fetchone()

        if not row:
            latency_ms = (time.perf_counter() - start_time) * 1000
            return None, "CACHE_MISS", latency_ms, cache_key, query_str.strip()

        flight_data = dict(row._mapping)
        for key, value in flight_data.items():
            if isinstance(value, datetime):
                flight_data[key] = value.isoformat()

        self.cache.set(cache_key, json.dumps(flight_data), self.default_ttl)
        latency_ms = (time.perf_counter() - start_time) * 1000
        return flight_data, "CACHE_MISS", latency_ms, cache_key, query_str.strip()

    def update_flight_departure(
        self,
        flight_id: int,
        new_departure: datetime,
        new_arrival: datetime,
        user: str = "system",
        comment: Optional[str] = None,
    ) -> tuple[bool, str]:
        """Atomically update cached data and publish its database update task."""
        cache_key = self._generate_cache_key("flight", flight_id)
        flight_data, _, _, _, _ = self.get_flight(flight_id)
        if not flight_data:
            return False, cache_key

        flight_data["departure"] = new_departure.isoformat()
        flight_data["arrival"] = new_arrival.isoformat()
        update_task = {
            "id": str(uuid4()),
            "flight_id": flight_id,
            "new_departure": new_departure.isoformat(),
            "new_arrival": new_arrival.isoformat(),
            "user": user,
            "comment": comment or "Flight time updated",
            "queued_at": datetime.now(timezone.utc).isoformat(),
            "attempts": 0,
        }

        pipeline = Batch(is_atomic=True)
        pipeline.set(self.cache.key(cache_key), json.dumps(flight_data), expiry=ExpirySet(ExpiryType.SEC, self.default_ttl))
        pipeline.rpush(self.QUEUE_KEY, [json.dumps(update_task)])
        self.cache.client.exec(pipeline, raise_on_error=True)
        return True, cache_key

    def get_queue_length(self) -> int:
        """Return all pending tasks, including tasks awaiting acknowledgement."""
        return self.cache.client.llen(self.QUEUE_KEY) + self.cache.client.llen(
            self.PROCESSING_KEY
        )

    def get_dead_letter_length(self) -> int:
        """Return the number of tasks that exhausted their retry budget."""
        return self.cache.client.llen(self.DEAD_LETTER_KEY)

    def recover_processing_tasks(self) -> int:
        """Move tasks abandoned by a previous single worker back to the queue."""
        recovered = 0
        while self.cache.client.lmove(
            self.PROCESSING_KEY, self.QUEUE_KEY, ListDirection.RIGHT, ListDirection.LEFT
        ):
            recovered += 1
        return recovered

    def _acknowledge(self, task_json: str) -> None:
        """Remove a committed task from the processing list."""
        self.cache.client.lrem(self.PROCESSING_KEY, 1, task_json)

    def _retry_or_dead_letter(self, task_json: str, error: Exception) -> None:
        """Atomically move a failed task out of processing for retry or review."""
        try:
            task = json.loads(task_json)
            if not isinstance(task, dict):
                raise ValueError("Task payload must be a JSON object")
        except (json.JSONDecodeError, TypeError, ValueError):
            task = {"raw_task": task_json.decode("utf-8", errors="replace") if isinstance(task_json, bytes) else task_json, "attempts": self.max_retries - 1}

        attempts = int(task.get("attempts", 0)) + 1
        task["attempts"] = attempts
        task["last_error"] = str(error)[:1000]
        task["last_attempt_at"] = datetime.now(timezone.utc).isoformat()
        destination = (
            self.DEAD_LETTER_KEY if attempts >= self.max_retries else self.QUEUE_KEY
        )

        pipeline = Batch(is_atomic=True)
        pipeline.lrem(self.PROCESSING_KEY, 1, task_json)
        if destination == self.DEAD_LETTER_KEY:
            flight_id = task.get("flight_id")
            if flight_id is not None:
                try:
                    cache_key = self._generate_cache_key("flight", int(flight_id))
                except (TypeError, ValueError):
                    cache_key = None
                if cache_key:
                    pipeline.delete([self.cache.key(cache_key)])
            pipeline.rpush(destination, [json.dumps(task)])
        else:
            # Retry before newer tasks so updates for one flight cannot reorder.
            pipeline.lpush(destination, [json.dumps(task)])
        self.cache.client.exec(pipeline, raise_on_error=True)

    def _apply_task(self, task: Dict, queries_executed: List[str]) -> None:
        """Apply one queue task in a database transaction."""
        flight_id = int(task["flight_id"])
        new_departure = datetime.fromisoformat(task["new_departure"])
        new_arrival = datetime.fromisoformat(task["new_arrival"])
        user = task["user"]
        comment = task["comment"]

        from_column = self._quote_identifier("from")
        to_column = self._quote_identifier("to")
        user_column = self._quote_identifier("user")
        select_query_str = f"""
            SELECT flight_id, flightno,
                   {from_column} AS from_id, {to_column} AS to_id,
                   departure, arrival, airline_id, airplane_id
            FROM flight
            WHERE flight_id = :flight_id
        """
        update_query_str = """
            UPDATE flight
            SET departure = :new_departure,
                arrival = :new_arrival
            WHERE flight_id = :flight_id
        """
        log_query_str = f"""
            INSERT INTO flight_log (
                log_date, {user_column}, flight_id,
                flightno_old, flightno_new,
                from_old, from_new,
                to_old, to_new,
                departure_old, departure_new,
                arrival_old, arrival_new,
                airplane_id_old, airplane_id_new,
                airline_id_old, airline_id_new,
                comment
            ) VALUES (
                :log_date, :user, :flight_id,
                :flightno, :flightno,
                :from_id, :from_id,
                :to_id, :to_id,
                :departure_old, :departure_new,
                :arrival_old, :arrival_new,
                :airplane_id, :airplane_id,
                :airline_id, :airline_id,
                :comment
            )
        """

        with self.db_engine.begin() as conn:
            queries_executed.append(select_query_str.strip())
            old_data = conn.execute(
                text(select_query_str), {"flight_id": flight_id}
            ).fetchone()
            if not old_data:
                raise LookupError(f"Flight {flight_id} no longer exists")

            old_dict = dict(old_data._mapping)
            if (
                old_dict["departure"] == new_departure
                and old_dict["arrival"] == new_arrival
            ):
                return

            queries_executed.append(update_query_str.strip())
            conn.execute(
                text(update_query_str),
                {
                    "flight_id": flight_id,
                    "new_departure": new_departure,
                    "new_arrival": new_arrival,
                },
            )

            queries_executed.append(log_query_str.strip())
            conn.execute(
                text(log_query_str),
                {
                    "log_date": datetime.now(timezone.utc),
                    "user": user,
                    "flight_id": flight_id,
                    "flightno": old_dict["flightno"],
                    "from_id": old_dict["from_id"],
                    "to_id": old_dict["to_id"],
                    "departure_old": old_dict["departure"],
                    "departure_new": new_departure,
                    "arrival_old": old_dict["arrival"],
                    "arrival_new": new_arrival,
                    "airplane_id": old_dict["airplane_id"],
                    "airline_id": old_dict["airline_id"],
                    "comment": comment,
                },
            )

    def process_queue(self, batch_size: int = 10) -> tuple[int, int, List[str]]:
        """Process a batch with at-least-once delivery and bounded retries."""
        if batch_size < 1:
            raise ValueError("batch_size must be at least 1")

        self.recover_processing_tasks()
        processed = 0
        failed = 0
        queries_executed: List[str] = []

        for _ in range(batch_size):
            task_json = self.cache.client.lmove(
                self.QUEUE_KEY, self.PROCESSING_KEY, ListDirection.LEFT, ListDirection.RIGHT
            )
            if not task_json:
                break

            try:
                task = json.loads(task_json)
                if not isinstance(task, dict):
                    raise ValueError("Task payload must be a JSON object")
                self._apply_task(task, queries_executed)
                self._acknowledge(task_json)
                processed += 1
            except Exception as error:
                failed += 1
                self._retry_or_dead_letter(task_json, error)

        return processed, failed, queries_executed

    def flush_queue(self) -> int:
        """Process all pending updates, including bounded retry attempts."""
        total_processed = 0
        while self.get_queue_length() > 0:
            processed, _, _ = self.process_queue(batch_size=100)
            total_processed += processed
            if processed == 0 and self.get_queue_length() == 0:
                break
        return total_processed

    def verify_consistency(self, flight_id: int) -> Dict:
        """Compare the cached flight times with the database values."""
        cache_key = self._generate_cache_key("flight", flight_id)
        cached_data = self.cache.get(cache_key)
        cache_flight = json.loads(cached_data) if cached_data else None
        query_str = self._flight_query()

        with self.db_engine.connect() as conn:
            row = conn.execute(text(query_str), {"flight_id": flight_id}).fetchone()

        if not row:
            return {
                "consistent": False,
                "error": "Flight not found in database",
                "query": query_str.strip(),
                "cache_key": cache_key,
            }

        db_flight = dict(row._mapping)
        for key, value in db_flight.items():
            if isinstance(value, datetime):
                db_flight[key] = value.isoformat()

        if not cache_flight:
            return {
                "consistent": False,
                "reason": "Data exists in database but not in cache",
                "db_data": db_flight,
                "cache_data": None,
                "query": query_str.strip(),
                "cache_key": cache_key,
            }

        consistent = (
            cache_flight.get("departure") == db_flight.get("departure")
            and cache_flight.get("arrival") == db_flight.get("arrival")
        )
        return {
            "consistent": consistent,
            "db_data": db_flight,
            "cache_data": cache_flight,
            "query": query_str.strip(),
            "cache_key": cache_key,
            "queue_length": self.get_queue_length(),
            "dead_letter_length": self.get_dead_letter_length(),
        }

    def close(self) -> None:
        """Close database and cache connections."""
        self.db_engine.dispose()
        self.cache.close()

if __name__ == "__main__":
    from datetime import timedelta

    cache = WriteBehindCache()
    flight_id = 115
    print("=" * 60)
    print("Write-Behind Cache Pattern Demo")
    print("=" * 60)

    flight, source, latency, cache_key, _ = cache.get_flight(flight_id)
    print(f"Source: {source}; latency: {latency:.3f} ms; key: {cache_key}")
    if flight:
        current_departure = datetime.fromisoformat(flight["departure"])
        current_arrival = datetime.fromisoformat(flight["arrival"])
        success, _ = cache.update_flight_departure(
            flight_id,
            current_departure + timedelta(hours=2),
            current_arrival + timedelta(hours=2),
            user="demo_user",
            comment="Flight delayed by 2 hours",
        )
        print(f"Update queued: {success}; pending tasks: {cache.get_queue_length()}")
        processed, failed, _ = cache.process_queue()
        print(f"Processed: {processed}; failed attempts: {failed}")
    cache.close()
```

</details>

```bash
uv run python samples/demo_write_behind_cache.py --flush
```

<details class="vk-expand"><summary>Expected output</summary>

```text
…
✓ Cache and queue flushed successfully
…
║ STEP 1: Initial Read - Cache-Aside Pattern                                                                                                         ║
…
║ STEP 2: Second Read - Cache Hit Expected                                                                                                           ║
…
║ STEP 3: Update Flight Times - Write-Behind Pattern (Fast!)                                                                                         ║
…
✓ Write-behind update completed in 5.715 ms
…
Queue Status: 1 pending update(s)
…
║ STEP 4: Consistency Check - Before Queue Processing                                                                                                ║
…
Queue Status: 1 pending update(s)
…
⚠ Data INCONSISTENCY detected (expected in write-behind)
…
│ departure │ 2026-04-01T11:19:00 │ 2026-04-01T13:19:00 │ ✗     │
…
║ STEP 5: Process Queue - Background Worker Simulation                                                                                               ║
…
Queue Status: 1 pending update(s)
…
✓ Processed: 1 update(s)
…
║ STEP 6: Consistency Check - After Queue Processing                                                                                                 ║
…
Queue Status: 0 pending update(s)
…
✓ Data is now CONSISTENT between database and cache
…
│ departure │ 2026-04-01T13:19:00 │ 2026-04-01T13:19:00 │ ✓     │
…
║ STEP 7: Read Updated Flight Data                                                                                                                   ║
…
║ STEP 8: Restore Original Flight Times                                                                                                              ║
…
✓ Queue flushed: 1 update(s) processed
…
```

</details>

2. Open a console on the Cache connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Cache** connection (lesson 1 adds it) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/05-caching/write-behind.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/05-caching/write-behind.mp4). Recorded with rrweb on the workshop instance.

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

3. Look at the queue the worker emptied:

```bash
LLEN baseline:attendee:flight_updates_queue
```

![What LLEN does: The queue is empty: the demo processed every task](/static/diagrams/lessons/05-caching/write-behind/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/write-behind/01.mp4" aria-label="Valkey Admin sending LLEN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LLEN in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/write-behind/01.mp4)

[Watch LLEN in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/write-behind&step=1)

</details>

```bash
LLEN baseline:attendee:flight_updates_processing
```

![What LLEN does: No task is half done](/static/diagrams/lessons/05-caching/write-behind/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/write-behind/02.mp4" aria-label="Valkey Admin sending LLEN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LLEN in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/write-behind/02.mp4)

[Watch LLEN in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/write-behind&step=2)

</details>

```bash
GET baseline:attendee:flight:115
```

![What GET does: The cache has the restored row](/static/diagrams/lessons/05-caching/write-behind/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"{\"flight_id\": 115, \"flightno\": \"AM5136\", \"departure\": \"2026-04-01T11:19:00\", \"arrival\": \"2026-04-01T15:03:00\", \"airline_id\": 3, \"airplane_id\": 5314, \"from_airport\": \"YPC\", \"to_airport\": \"XGR\", \"airlinename\": \"American Samoa Airli\"}"
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/write-behind/03.mp4" aria-label="Valkey Admin sending GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/write-behind/03.mp4)

[Watch GET in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/write-behind&step=3)

</details>

## Check

An empty list is not a key at all:

```bash
EXISTS baseline:attendee:flight_updates_queue
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/write-behind/04.mp4" aria-label="Valkey Admin sending EXISTS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXISTS in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/write-behind/04.mp4)

</details>

## Why it works

Write-behind turns many slow database writes into fast cache writes and lets the worker batch them, at the price of a window in which the database is behind the cache, and of failure handling: a task must survive a worker crash (`LMOVE` to a processing list), a poison task must not block the queue (retries, then a dead-letter list), and the cache must be durable enough to hold writes the database does not have yet. Use it when write throughput matters more than the database being current every millisecond.

## Next

[6. TTLs and jitter](../6-ttls-and-jitter/)
