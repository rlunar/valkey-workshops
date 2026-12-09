---
title: 2. Model a weather question
sidebar:
  order: 1320
---

## Outcome

You can create your own lab package and resolve the city in a question to a location with coordinates and a time zone.

**Time:** 9 minutes

## Real-life use case

"Weather in Buenos Aires", "buenos aires, argentina" and "BUENOS AIRES" ask about the same place. A cache that keys on the raw text stores three answers for one city. Resolving the city first gives every wording the same location id.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/model-the-question" title="The resolver matches a known alias to a Location with an id, coordinates and an IANA time zone, or asks a geocoder" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/model-the-question">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    prompt(["Prompt<br/>free text"])
    alias["Known alias?<br/>longest first"]
    geo(["Geocoder<br/>Open-Meteo, lesson 4"])
    loc[["Location<br/>id, lat/lon, zone"]]
    prompt -->|"match"| alias
    prompt -->|"no match"| geo
    alias -->|"static"| loc
    geo -->|"derived id"| loc
```

</details>

## Do it

1. In terminal 2, go to the project and name your lab package. Each new terminal needs both commands again:

```bash
cd ~/workshop/workshops/genai-weather
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

```bash
export GENAI_LAB=cache_me_if_you_can_genai_lab
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

2. Create the package:

```bash
mkdir -p "$GENAI_LAB"
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

The package's `__init__.py` imports its modules only when asked, so the package works while you are still adding them:

<details class="vk-expand"><summary>Create $GENAI_LAB/__init__.py · copy all lines</summary>

```bash
cat > "$GENAI_LAB/__init__.py" <<'PY'
"""Natural-language weather prompt and semantic caching."""

from importlib import import_module

__all__ = ["PromptNormalizer", "WeatherQuestionService", "create_app"]

def __getattr__(name: str):
    modules = {
        "create_app": ".app",
        "PromptNormalizer": ".normalizer",
        "WeatherQuestionService": ".service",
    }
    if name not in modules:
        raise AttributeError(name)
    value = getattr(import_module(modules[name], __name__), name)
    globals()[name] = value
    return value
PY
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

</details>

3. Add the data models. `models.py` holds two frozen dataclasses:

| Class | Fields | Used for |
| --- | --- | --- |
| `Location` | `location_id`, `name`, `country`, `latitude`, `longitude`, `timezone`, `aliases`, `region` | the place, with a stable id |
| `WeatherIntent` | the prompts, `location`, `start_at`, `end_at`, `granularity`, `period`, `units` | what the question asks |

`WeatherIntent.constraints` lists the fields two questions must share before one may reuse the other's answer:

```python
@property
def constraints(self) -> dict[str, str]:
    """Fields that must match before a semantic result can be reused."""
    return {
        "location_id": self.location.location_id,   # the same place
        "start_at": self.start_at.isoformat(),      # the same window, in local time
        "end_at": self.end_at.isoformat(),
        "granularity": self.granularity,            # current, hourly or daily
        "units": self.units,                        # metric, imperial or standard
    }
```

<details class="vk-expand"><summary>Create $GENAI_LAB/models.py · copy all lines</summary>

```bash
cat > "$GENAI_LAB/models.py" <<'PY'
"""Data models for normalized weather questions."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Any

@dataclass(frozen=True)
class Location:
    """A supported city with coordinates and an IANA time zone."""

    location_id: str
    name: str
    country: str
    latitude: float
    longitude: float
    timezone: str
    aliases: tuple[str, ...]
    region: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.location_id,
            "name": self.name,
            "country": self.country,
            "region": self.region,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "timezone": self.timezone,
        }

@dataclass(frozen=True)
class WeatherIntent:
    """A prompt resolved to a location and an explicit time window."""

    original_prompt: str
    normalized_prompt: str
    location: Location
    start_at: datetime
    end_at: datetime
    granularity: str
    period: str
    units: str

    @property
    def constraints(self) -> dict[str, str]:
        """Fields that must match before a semantic result can be reused."""
        return {
            "location_id": self.location.location_id,
            "start_at": self.start_at.isoformat(),
            "end_at": self.end_at.isoformat(),
            "granularity": self.granularity,
            "units": self.units,
        }

    def to_dict(self) -> dict[str, Any]:
        return {
            "location": self.location.to_dict(),
            "period": self.period,
            "start_at": self.start_at.isoformat(),
            "end_at": self.end_at.isoformat(),
            "granularity": self.granularity,
            "units": self.units,
        }
PY
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

</details>

4. Add the location resolver. `locations.py`:

| Part | What it does |
| --- | --- |
| `LOCATIONS` | three built-in places with aliases: Mexico City, Buenos Aires, New York City |
| `resolve(prompt)` | tries each alias, longest first, as a whole word; then the geocoder, if one is configured |
| `_to_location(match, query)` | turns a geocoder match into a `Location`, with its time zone from `timezonefinder` |
| `_extract_query(prompt)` | finds the city after "in", "at" or "for", or before "weather" |

A geocoded city gets an id derived from its canonical fields, so the same place always gets the same id:

```python
canonical = "|".join((name.strip().casefold(), (state or "").casefold(), country_code,
                      f"{float(latitude):.4f}", f"{float(longitude):.4f}"))
digest = hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:10]
location_id = f"{slug}-{digest}"   # for example paris-ile-de-france-fr-1a2b3c4d5e
```

<details class="vk-expand"><summary>Create $GENAI_LAB/locations.py · copy all lines</summary>

```bash
cat > "$GENAI_LAB/locations.py" <<'PY'
"""Resolve workshop aliases and arbitrary worldwide cities."""

from __future__ import annotations

from dataclasses import dataclass
import hashlib
import re
from typing import Any, Protocol
import unicodedata

from .models import Location

LOCATIONS = (
    Location(
        location_id="mexico-city-mx",
        name="Mexico City",
        country="MX",
        latitude=19.4326,
        longitude=-99.1332,
        timezone="America/Mexico_City",
        aliases=(
            "mexico city, mexico",
            "mexico city",
            "ciudad de méxico",
            "ciudad de mexico",
            "cdmx",
        ),
    ),
    Location(
        location_id="buenos-aires-ar",
        name="Buenos Aires",
        country="AR",
        latitude=-34.6037,
        longitude=-58.3816,
        timezone="America/Argentina/Buenos_Aires",
        aliases=("buenos aires, argentina", "buenos aires argentina", "buenos aires"),
    ),
    Location(
        location_id="new-york-city-us",
        name="New York City",
        country="US",
        latitude=40.7128,
        longitude=-74.0060,
        timezone="America/New_York",
        aliases=("new york city", "new york", "nyc"),
    ),
)

class GeocodingClient(Protocol):
    """Operations required from a worldwide place-name geocoder."""

    def search(self, query: str, *, limit: int = 5) -> list[dict[str, Any]]: ...

class CoordinateTimezoneFinder(Protocol):
    """Resolve an IANA timezone from geographic coordinates."""

    def timezone_at(self, *, lng: float, lat: float) -> str | None: ...

class UnknownLocationError(ValueError):
    """Raised when a prompt does not identify a resolvable city."""

@dataclass(frozen=True)
class ResolvedLocation:
    location: Location
    matched_alias: str

class LocationResolver:
    """Resolve known aliases first, then geocode arbitrary city names."""

    _PERIOD_SUFFIX = re.compile(
        r"\s+(?:yesterday|today|tomorrow|now|this\s+afternoon|next\s+week|"
        r"next\s+(?:\d+|[a-z]+)\s+days?)\b.*$",
        re.IGNORECASE,
    )

    def __init__(
        self,
        locations: tuple[Location, ...] = LOCATIONS,
        *,
        geocoder: GeocodingClient | None = None,
        timezone_finder: CoordinateTimezoneFinder | None = None,
    ) -> None:
        if (geocoder is None) != (timezone_finder is None):
            raise ValueError("geocoder and timezone_finder must be configured together")
        self.locations = locations
        self.geocoder = geocoder
        self.timezone_finder = timezone_finder
        self._aliases = sorted(
            ((alias, location) for location in locations for alias in location.aliases),
            key=lambda item: len(item[0]),
            reverse=True,
        )

    def resolve(self, prompt: str) -> ResolvedLocation:
        for alias, location in self._aliases:
            if re.search(
                rf"(?<!\w){re.escape(alias)}(?!\w)",
                prompt,
                flags=re.IGNORECASE,
            ):
                return ResolvedLocation(location=location, matched_alias=alias)

        if self.geocoder is None or self.timezone_finder is None:
            supported = ", ".join(location.name for location in self.locations)
            raise UnknownLocationError(
                f"No supported city was found. Try one of: {supported}"
            )

        query = self._extract_query(prompt)
        matches = self.geocoder.search(query, limit=5)
        if not matches:
            raise UnknownLocationError(
                f"No city matching '{query}' was found. "
                "Try including its state or province and country."
            )
        location = self._to_location(matches[0], query)
        return ResolvedLocation(location=location, matched_alias=query)

    def _to_location(self, match: dict[str, Any], query: str) -> Location:
        name = match.get("name")
        country = match.get("country")
        latitude = match.get("lat")
        longitude = match.get("lon")
        if (
            not isinstance(name, str)
            or not name.strip()
            or not isinstance(country, str)
            or len(country.strip()) != 2
            or not isinstance(latitude, (int, float))
            or not isinstance(longitude, (int, float))
        ):
            raise UnknownLocationError(
                "The geocoder returned an incomplete location match"
            )

        timezone = self.timezone_finder.timezone_at(
            lng=float(longitude),
            lat=float(latitude),
        )
        if not timezone:
            raise UnknownLocationError(
                f"The timezone for '{query}' could not be determined"
            )

        state_value = match.get("state")
        state = state_value.strip() if isinstance(state_value, str) else None
        country_code = country.upper()
        canonical = "|".join(
            (
                name.strip().casefold(),
                (state or "").casefold(),
                country_code,
                f"{float(latitude):.4f}",
                f"{float(longitude):.4f}",
            )
        )
        digest = hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:10]
        slug = self._slug(f"{name}-{state or ''}-{country_code}")
        return Location(
            location_id=f"{slug}-{digest}",
            name=name.strip(),
            country=country_code,
            latitude=float(latitude),
            longitude=float(longitude),
            timezone=timezone,
            aliases=(query, name.strip()),
            region=state,
        )

    @classmethod
    def _extract_query(cls, prompt: str) -> str:
        prompt = " ".join(prompt.split())
        for preposition in ("in", "at", "for"):
            matches = list(
                re.finditer(
                    rf"\b{preposition}\s+(?P<location>.+)$",
                    prompt,
                    flags=re.IGNORECASE,
                )
            )
            for match in reversed(matches):
                candidate = cls._clean_candidate(match.group("location"))
                if candidate and not re.match(
                    r"^(?:today|tomorrow|yesterday|now|this\s+afternoon|next\b)",
                    candidate,
                    flags=re.IGNORECASE,
                ):
                    return candidate

        location_first = re.match(
            r"^\s*(?P<location>.+?)\s+(?:weather|forecast|temperature)\b",
            prompt,
            flags=re.IGNORECASE,
        )
        if location_first:
            candidate = cls._clean_candidate(location_first.group("location"))
            if candidate:
                return candidate

        raise UnknownLocationError(
            "No city was found in the prompt. Try 'What is the weather in Paris?'"
        )

    @classmethod
    def _clean_candidate(cls, candidate: str) -> str:
        candidate = cls._PERIOD_SUFFIX.sub("", candidate)
        candidate = re.sub(
            r"\s+(?:in\s+)?(?:metric|imperial|standard)\s+units?\b.*$",
            "",
            candidate,
            flags=re.IGNORECASE,
        )
        return candidate.strip(" \t\r\n?.!;:")

    @staticmethod
    def _slug(value: str) -> str:
        normalized = unicodedata.normalize("NFKD", value)
        ascii_value = normalized.encode("ascii", "ignore").decode("ascii")
        slug = re.sub(r"[^a-z0-9]+", "-", ascii_value.casefold()).strip("-")
        return slug[:64] or "location"
PY
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

</details>

Create a check that resolves three questions with the built-in aliases only, without the network:

<details class="vk-expand"><summary>Create check_locations.py · copy all lines</summary>

```bash
cat > check_locations.py <<'PY'
from rich.console import Console

from cache_me_if_you_can_genai_lab.locations import LocationResolver, UnknownLocationError

console = Console()
resolver = LocationResolver()  # the built-in aliases; no geocoder, so no network
for prompt in ("What is the weather today in Buenos Aires?", "Will it rain in NYC tomorrow?", "Weather in Paris, France"):
    try:
        resolved = resolver.resolve(prompt)
        location = resolved.location
        console.print(f"{prompt} -> {location.location_id}, {location.timezone}, matched '{resolved.matched_alias}'")
    except UnknownLocationError as error:
        console.print(f"{prompt} -> {error}")
PY
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

</details>

5. Run it:

```bash
uv run python check_locations.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
What is the weather today in Buenos Aires? -> buenos-aires-ar, America/Argentina/Buenos_Aires, matched 'buenos aires'
Will it rain in NYC tomorrow? -> new-york-city-us, America/New_York, matched 'nyc'
Weather in Paris, France -> No supported city was found. Try one of: Mexico City, Buenos Aires, New York City
```

</details>

Paris is not a built-in alias. Lesson 4 adds the Open-Meteo geocoder, which resolves any city.

## Check

Your package has three modules so far:

```bash
ls "$GENAI_LAB"/*.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
cache_me_if_you_can_genai_lab/__init__.py
cache_me_if_you_can_genai_lab/locations.py
cache_me_if_you_can_genai_lab/models.py
```

</details>

## Why it works

The cache identity starts with the place. An alias table catches the common wordings of the cities the assistant sees most; the geocoder handles the rest, and the derived id makes its answer stable: the same name, region, country and coordinates always produce the same id. The time zone matters as much as the coordinates: "today" in Buenos Aires starts three hours after "today" in UTC, which lesson 3 uses.

## Next

[3. Normalize the time window](../3-normalize-the-time-window/)
