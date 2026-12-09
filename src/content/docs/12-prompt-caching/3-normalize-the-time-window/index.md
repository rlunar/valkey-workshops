---
title: 3. Normalize the time window
sidebar:
  order: 1330
---

## Outcome

You can turn "today", "tomorrow" or "now" into an explicit window in the city's time zone, and see the normalized prompt that becomes the cache key.

**Time:** 9 minutes

## Real-life use case

"Today" asked at 23:00 and at 01:00 are different days, and a server in UTC disagrees with a user in Buenos Aires about which. An assistant that caches "today" as text serves yesterday's forecast; one that resolves it to a dated window in the city's time zone cannot.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/normalize-the-time-window" title="The normalizer replaces the city with location:buenos-aires-ar and today with date:2026-09-22, and appends the units" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/normalize-the-time-window">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    prompt(["Prompt + units<br/>today, metric"])
    loc[["Location<br/>lesson 2"]]
    window["Time window<br/>city time zone"]
    intent[["WeatherIntent<br/>normalized prompt"]]
    prompt -->|"city"| loc
    prompt -->|"period"| window
    loc -->|"location:"| intent
    window -->|"date:"| intent
```

</details>

## Do it

1. In terminal 2, from the project folder with `GENAI_LAB` set (lesson 2), add the normalizer. `normalizer.py`:

| Part | What it does |
| --- | --- |
| `normalize(prompt, units)` | checks the units, resolves the city, then the period in the city's time zone |
| `_resolve_period(prompt, local_now)` | finds "now", "yesterday", "today", "this afternoon", "tomorrow", "next week" or "next N days" |
| `clock` | a function that returns the current time; checks pass a fixed one |

Each period becomes a half-open window `[start_at, end_at)`, so midnight belongs to one day only:

| Period | Window | Granularity |
| --- | --- | --- |
| `now` | the current local minute | `current` |
| `yesterday` | the previous local day | `hourly` |
| `today`, or no period | the current local day | `daily` |
| `this afternoon` | 12:00 to 18:00 local time | `hourly` |
| `tomorrow` | the next local day | `daily` |
| `next week` | next Monday through Sunday | `daily` |
| `next N days` | N days from today, 1 to 14 | `daily` |

Then the words are replaced by tokens, and the units are appended:

```python
normalized = re.sub(rf"(?<!\w){re.escape(resolved_location.matched_alias)}(?!\w)",
                    f"location:{resolved_location.location.location_id}", prompt.casefold(), count=1)
normalized = re.sub(re.escape(period.matched_text), period.token, normalized, count=1)  # today -> date:2026-09-22
normalized = " ".join(re.sub(r"[^\w:/+\-.]+", " ", normalized).split())                 # punctuation, spaces
normalized = f"{normalized} units:{units}"
```

<details class="vk-expand"><summary>Create $GENAI_LAB/normalizer.py · copy all lines</summary>

```bash
cat > "$GENAI_LAB/normalizer.py" <<'PY'
"""Normalize natural-language weather periods into explicit local times."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, time, timedelta, timezone
import re
from zoneinfo import ZoneInfo

from .locations import LocationResolver
from .models import WeatherIntent

class PromptNormalizationError(ValueError):
    """Raised when a weather prompt cannot be normalized safely."""

@dataclass(frozen=True)
class _ResolvedPeriod:
    matched_text: str | None
    token: str
    start_at: datetime
    end_at: datetime
    granularity: str
    label: str

_NUMBER_WORDS = {
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "seven": 7,
    "eight": 8,
    "nine": 9,
    "ten": 10,
    "eleven": 11,
    "twelve": 12,
    "thirteen": 13,
    "fourteen": 14,
}

class PromptNormalizer:
    """Resolve a supported city and relative period without invoking an LLM."""

    def __init__(
        self,
        location_resolver: LocationResolver | None = None,
        clock: Callable[[], datetime] | None = None,
    ) -> None:
        self.location_resolver = location_resolver or LocationResolver()
        self.clock = clock or (lambda: datetime.now(timezone.utc))

    def normalize(self, prompt: str, *, units: str = "metric") -> WeatherIntent:
        prompt = prompt.strip()
        if not prompt:
            raise PromptNormalizationError("prompt must not be empty")
        if units not in {"standard", "metric", "imperial"}:
            raise PromptNormalizationError(
                "units must be standard, metric, or imperial"
            )

        resolved_location = self.location_resolver.resolve(prompt)
        zone = ZoneInfo(resolved_location.location.timezone)
        current = self.clock()
        if current.tzinfo is None:
            current = current.replace(tzinfo=timezone.utc)
        local_now = current.astimezone(zone)
        period = self._resolve_period(prompt, local_now)

        normalized = re.sub(
            rf"(?<!\w){re.escape(resolved_location.matched_alias)}(?!\w)",
            f"location:{resolved_location.location.location_id}",
            prompt.casefold(),
            count=1,
            flags=re.IGNORECASE,
        )
        if period.matched_text:
            normalized = re.sub(
                re.escape(period.matched_text),
                period.token,
                normalized,
                count=1,
                flags=re.IGNORECASE,
            )
        else:
            normalized = f"{normalized} {period.token}"
        normalized = re.sub(r"[^\w:/+\-.]+", " ", normalized)
        normalized = " ".join(normalized.split())
        normalized = f"{normalized} units:{units}"

        return WeatherIntent(
            original_prompt=prompt,
            normalized_prompt=normalized,
            location=resolved_location.location,
            start_at=period.start_at,
            end_at=period.end_at,
            granularity=period.granularity,
            period=period.label,
            units=units,
        )

    def _resolve_period(
        self,
        prompt: str,
        local_now: datetime,
    ) -> _ResolvedPeriod:
        local_midnight = datetime.combine(
            local_now.date(),
            time.min,
            tzinfo=local_now.tzinfo,
        )

        afternoon = re.search(r"\bthis\s+afternoon\b", prompt, re.IGNORECASE)
        if afternoon:
            noon = local_midnight.replace(hour=12)
            evening = local_midnight.replace(hour=18)
            if noon <= local_now < evening:
                start_at = local_now.replace(second=0, microsecond=0)
            else:
                start_at = noon
            return _ResolvedPeriod(
                matched_text=afternoon.group(0),
                token=f"time:{start_at.isoformat()}/{evening.isoformat()}",
                start_at=start_at,
                end_at=evening,
                granularity="hourly",
                label="this afternoon",
            )

        next_week = re.search(r"\bnext\s+week\b", prompt, re.IGNORECASE)
        if next_week:
            days_until_next_monday = 7 - local_midnight.weekday()
            start_at = local_midnight + timedelta(days=days_until_next_monday)
            end_at = start_at + timedelta(days=7)
            return self._date_range(next_week.group(0), start_at, end_at, "next week")

        next_days = re.search(
            r"\bnext\s+(?P<count>\d+|" + "|".join(_NUMBER_WORDS) + r")\s+days?\b",
            prompt,
            re.IGNORECASE,
        )
        if next_days:
            raw_count = next_days.group("count").casefold()
            count = int(raw_count) if raw_count.isdigit() else _NUMBER_WORDS[raw_count]
            if not 1 <= count <= 14:
                raise PromptNormalizationError(
                    "relative day ranges must contain between 1 and 14 days"
                )
            return self._date_range(
                next_days.group(0),
                local_midnight,
                local_midnight + timedelta(days=count),
                f"next {count} days",
            )

        now_match = re.search(r"\bnow\b", prompt, re.IGNORECASE)
        if now_match:
            start_at = local_now.replace(second=0, microsecond=0)
            end_at = start_at + timedelta(minutes=1)
            return _ResolvedPeriod(
                matched_text=now_match.group(0),
                token=f"time:{start_at.isoformat()}",
                start_at=start_at,
                end_at=end_at,
                granularity="current",
                label="now",
            )

        relative_days = (
            (r"\byesterday\b", -1, "yesterday", "hourly"),
            (r"\btomorrow\b", 1, "tomorrow", "daily"),
            (r"\btoday\b", 0, "today", "daily"),
        )
        for pattern, offset, label, granularity in relative_days:
            match = re.search(pattern, prompt, re.IGNORECASE)
            if match:
                start_at = local_midnight + timedelta(days=offset)
                end_at = start_at + timedelta(days=1)
                return _ResolvedPeriod(
                    matched_text=match.group(0),
                    token=f"date:{start_at.date().isoformat()}",
                    start_at=start_at,
                    end_at=end_at,
                    granularity=granularity,
                    label=label,
                )

        return _ResolvedPeriod(
            matched_text=None,
            token=f"date:{local_midnight.date().isoformat()}",
            start_at=local_midnight,
            end_at=local_midnight + timedelta(days=1),
            granularity="daily",
            label="today (default)",
        )

    @staticmethod
    def _date_range(
        matched_text: str,
        start_at: datetime,
        end_at: datetime,
        label: str,
    ) -> _ResolvedPeriod:
        last_date = (end_at - timedelta(days=1)).date().isoformat()
        return _ResolvedPeriod(
            matched_text=matched_text,
            token=f"range:{start_at.date().isoformat()}/{last_date}",
            start_at=start_at,
            end_at=end_at,
            granularity="daily",
            label=label,
        )
PY
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

</details>

Create a check with a fixed clock, so your output matches the one below:

<details class="vk-expand"><summary>Create check_normalizer.py · copy all lines</summary>

```bash
cat > check_normalizer.py <<'PY'
from datetime import datetime, timezone

from rich.console import Console

from cache_me_if_you_can_genai_lab.normalizer import PromptNormalizer

console = Console()
# A fixed clock: noon UTC on September 22, 2026, which is 9:00 in Buenos Aires.
normalizer = PromptNormalizer(clock=lambda: datetime(2026, 9, 22, 12, 0, tzinfo=timezone.utc))
for prompt, units in (
    ("What is the weather today in Buenos Aires?", "metric"),
    ("what is the weather TODAY in buenos aires", "metric"),
    ("What is the weather today in Buenos Aires?", "imperial"),
    ("What will the weather be like tomorrow in Buenos Aires?", "metric"),
):
    intent = normalizer.normalize(prompt, units=units)
    console.print(f"{prompt} ({units})")
    console.print(f"  window     {intent.start_at.isoformat()} -> {intent.end_at.isoformat()}, {intent.granularity}")
    console.print(f"  normalized {intent.normalized_prompt}")
PY
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

</details>

2. Run it:

```bash
uv run python check_normalizer.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
What is the weather today in Buenos Aires? (metric)
  window     2026-09-22T00:00:00-03:00 -> 2026-09-23T00:00:00-03:00, daily
  normalized what is the weather date:2026-09-22 in location:buenos-aires-ar units:metric
what is the weather TODAY in buenos aires (metric)
  window     2026-09-22T00:00:00-03:00 -> 2026-09-23T00:00:00-03:00, daily
  normalized what is the weather date:2026-09-22 in location:buenos-aires-ar units:metric
What is the weather today in Buenos Aires? (imperial)
  window     2026-09-22T00:00:00-03:00 -> 2026-09-23T00:00:00-03:00, daily
  normalized what is the weather date:2026-09-22 in location:buenos-aires-ar units:imperial
What will the weather be like tomorrow in Buenos Aires? (metric)
  window     2026-09-23T00:00:00-03:00 -> 2026-09-24T00:00:00-03:00, daily
  normalized what will the weather be like date:2026-09-23 in location:buenos-aires-ar units:metric
```

</details>

The first two questions differ in case and punctuation, and normalize to the same string. Imperial units and "tomorrow" produce different strings: different answers.

## Check

With the real clock, "now" asks for the current weather:

```bash
uv run python -c 'import cache_me_if_you_can_genai_lab.normalizer as n; print(n.PromptNormalizer().normalize("weather in NYC now").granularity)'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
current
```

</details>

## Why it works

The normalized prompt keeps the wording but replaces everything relative with something absolute: the alias with a location id, the period with a date or a window, and the unit system written out. Two questions with the same normalized prompt ask for exactly the same thing, so lesson 5 can use its digest as the cache key. Resolving the period in the city's time zone, not the server's, keeps "today" correct for every user.

## Next

[4. Fetch the forecast and write the answer](../4-fetch-and-interpret/)
