---
title: 4. Fetch the forecast and write the answer
sidebar:
  order: 1340
---

## Outcome

You can fetch the forecast for a question from Open-Meteo through a Valkey JSON cache, and turn its records into the assistant's sentence.

**Time:** 10 minutes

## Real-life use case

Weather data changes every few minutes, and popular cities are asked about all day. Caching the raw forecast for ten minutes means one call to the weather service serves every question about that city and window in the meantime, and stays within the free API's fair-use limits.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/fetch-and-interpret" title="The provider reads the forecast from Valkey JSON; on a miss it calls Open-Meteo and stores the document with a 10-minute TTL" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/fetch-and-interpret">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    intent[["WeatherIntent<br/>lesson 3"]]
    prov["Weather provider<br/>weather.py"]
    vk[("Valkey Bundle<br/>JSON, 10 min TTL")]
    meteo(["Open-Meteo<br/>on a miss"])
    prose["Interpreter<br/>interpreter.py"]
    intent -->|"fetch"| prov
    prov -->|"JSON.GET"| vk
    prov -->|"miss"| meteo
    prov -->|"records"| prose
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/fetch-and-interpret-sequence" title="The first fetch misses and calls Open-Meteo; the second reads the JSON document from Valkey" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/12-prompt-caching/fetch-and-interpret-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant app as Weather service
    participant valkey as Valkey Bundle
    participant meteo as Open-Meteo
    Note over app,meteo: Fetch 1: a miss
    app->>valkey: JSON.GET openmeteo:…:forecast:… $
    valkey-->>app: (nil)
    app->>meteo: GET /v1/forecast?latitude=…
    meteo-->>app: JSON
    app->>valkey: MULTI, JSON.SET …, EXPIRE … 600, EXEC
    valkey-->>app: OK, 1
    Note over app,meteo: Fetch 2: a hit
    app->>valkey: JSON.GET openmeteo:…:forecast:… $
    valkey-->>app: document
```

</details>

## Do it

1. In terminal 2, from the project folder with `GENAI_LAB` set, add the weather provider. `weather.py`:

| Part | What it does |
| --- | --- |
| `OpenMeteoWeatherProvider.fetch(intent)` | builds the forecast parameters and calls the client |
| `_filter(payload, section, intent)` | keeps the hourly or daily rows inside `[start_at, end_at)` |
| `_record(row, units)` | renames Open-Meteo's fields to the ones the interpreter reads |

| Granularity | Open-Meteo parameters |
| --- | --- |
| `current` | `current=temperature_2m,relative_humidity_2m,…` |
| `hourly` | `hourly=…`, `start_date`, `end_date` in the city's time zone |
| `daily` | `daily=weather_code,temperature_2m_max,temperature_2m_min,…` |

Imperial units ask Open-Meteo for Fahrenheit; standard units are Kelvin, converted from Celsius. The client, `open_meteo_api/client.py`, ships with the project; you do not write it. Its `forecast(params)` does cache-aside: it builds a key from the parameters with `build_cache_key`, reads it with `JSON.GET`, and on a miss calls Open-Meteo and stores the document with `JSON.SET` and `EXPIRE` in one transaction (`ValkeyJsonCache` in `openweathermap_api/cache.py`). A failed cache read or write only logs a warning.

<!-- source: workshops/genai-weather/open_meteo_api/client.py -->

<details class="vk-expand"><summary>Complete file: open_meteo_api/client.py (shipped, read only)</summary>

```python showLineNumbers
"""HTTP client for the Open-Meteo forecast API, with Valkey JSON cache-aside."""

from __future__ import annotations

import logging
from typing import Any

import requests
from openweathermap_api.cache import ResponseCache, build_cache_key

DEFAULT_BASE_URL = "https://api.open-meteo.com/v1/forecast"
FORECAST_CACHE_KEY_PREFIX = "openmeteo:v1:cache:v1:response"
LOGGER = logging.getLogger(__name__)

# WMO weather interpretation codes, as documented by Open-Meteo.
WEATHER_CODES = {
    0: "clear sky",
    1: "mainly clear",
    2: "partly cloudy",
    3: "overcast",
    45: "fog",
    48: "depositing rime fog",
    51: "light drizzle",
    53: "moderate drizzle",
    55: "dense drizzle",
    56: "light freezing drizzle",
    57: "dense freezing drizzle",
    61: "slight rain",
    63: "moderate rain",
    65: "heavy rain",
    66: "light freezing rain",
    67: "heavy freezing rain",
    71: "slight snow fall",
    73: "moderate snow fall",
    75: "heavy snow fall",
    77: "snow grains",
    80: "slight rain showers",
    81: "moderate rain showers",
    82: "violent rain showers",
    85: "slight snow showers",
    86: "heavy snow showers",
    95: "thunderstorm",
    96: "thunderstorm with slight hail",
    99: "thunderstorm with heavy hail",
}

def describe_weather_code(code: Any) -> str | None:
    """The text for a WMO weather code, or None when the code is missing or unknown."""
    try:
        return WEATHER_CODES.get(int(code))
    except (TypeError, ValueError):
        return None

class OpenMeteoError(Exception):
    """An error that can be returned safely by the local API."""

    def __init__(self, message: str, *, status_code: int = 502, details: Any | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.details = details

class OpenMeteoClient:
    """Client for the Open-Meteo forecast API. No API key is needed."""

    def __init__(
        self,
        *,
        base_url: str = DEFAULT_BASE_URL,
        timeout_seconds: float = 10.0,
        session: requests.Session | None = None,
        cache: ResponseCache | None = None,
    ) -> None:
        if timeout_seconds <= 0:
            raise ValueError("timeout_seconds must be greater than zero")
        self.base_url = base_url
        self.timeout_seconds = timeout_seconds
        self.session = session or requests.Session()
        self.cache = cache

    @property
    def is_configured(self) -> bool:
        return True

    @property
    def cache_enabled(self) -> bool:
        return self.cache is not None

    def forecast(self, params: dict[str, Any]) -> Any:
        """GET /v1/forecast: read the raw JSON from Valkey first, from Open-Meteo on a miss."""
        request_params = {key: value for key, value in params.items() if value is not None}
        cache_key: str | None = None
        if self.cache is not None:
            try:
                # lat/lon in the key identity put the coordinates in the key name, as for the other weather caches.
                identity = {{"latitude": "lat", "longitude": "lon"}.get(key, key): value for key, value in request_params.items()}
                cache_key = build_cache_key("forecast", identity, key_prefix=FORECAST_CACHE_KEY_PREFIX)
                cached_payload = self.cache.get(cache_key)
                if cached_payload is not None:
                    return cached_payload
            except Exception as error:
                LOGGER.warning("Open-Meteo cache read failed; using upstream (%s)", type(error).__name__)
        try:
            response = self.session.get(self.base_url, params=request_params, timeout=self.timeout_seconds)
        except requests.RequestException as error:
            raise OpenMeteoError("Unable to reach Open-Meteo", status_code=502) from error
        try:
            payload = response.json()
        except ValueError as error:
            raise OpenMeteoError("Open-Meteo returned an invalid response", status_code=502,
                                 details={"upstream_status": response.status_code}) from error
        if not response.ok:
            status_code = response.status_code if response.status_code < 500 else 502
            raise OpenMeteoError("Open-Meteo request failed", status_code=status_code,
                                 details={"upstream_status": response.status_code, "upstream_error": payload})
        if self.cache is not None and cache_key is not None:
            try:
                self.cache.set(cache_key, payload)
            except Exception as error:
                LOGGER.warning("Open-Meteo cache write failed; returning upstream response (%s)", type(error).__name__)
        return payload
```

</details>

<details class="vk-expand"><summary>Create $GENAI_LAB/weather.py · copy all lines</summary>

```bash
cat > "$GENAI_LAB/weather.py" <<'PY'
"""Translate normalized intents into Open-Meteo forecast requests."""

from __future__ import annotations

from datetime import UTC, timedelta
from typing import Any, Protocol
from zoneinfo import ZoneInfo

from open_meteo_api.client import OpenMeteoClient, describe_weather_code

from .models import WeatherIntent

class WeatherProvider(Protocol):
    @property
    def is_configured(self) -> bool: ...

    @property
    def response_cache_enabled(self) -> bool: ...

    def fetch(self, intent: WeatherIntent) -> dict[str, Any]: ...

CURRENT_FIELDS = "temperature_2m,relative_humidity_2m,precipitation_probability,cloud_cover,weather_code"
HOURLY_FIELDS = CURRENT_FIELDS
DAILY_FIELDS = (
    "weather_code,temperature_2m_max,temperature_2m_min,"
    "precipitation_probability_max,relative_humidity_2m_mean,cloud_cover_mean"
)
KELVIN_OFFSET = 273.15

class OpenMeteoWeatherProvider:
    """Fetch Open-Meteo forecasts and trim them to an intent's time window.

    Each record uses the field names the interpreter reads: dt (unix time),
    temp (a number, or min/max for a day), humidity and clouds in percent,
    pop as a fraction from 0 to 1,
    and weather, a list holding one description.
    """

    def __init__(self, client: OpenMeteoClient) -> None:
        self.client = client

    @property
    def is_configured(self) -> bool:
        return self.client.is_configured

    @property
    def response_cache_enabled(self) -> bool:
        return self.client.cache_enabled

    def fetch(self, intent: WeatherIntent) -> dict[str, Any]:
        params: dict[str, Any] = {
            "latitude": intent.location.latitude,
            "longitude": intent.location.longitude,
            "timezone": intent.location.timezone,
            "timeformat": "unixtime",
        }
        if intent.units == "imperial":
            params["temperature_unit"] = "fahrenheit"
        if intent.granularity == "current":
            params["current"] = CURRENT_FIELDS
            payload = self.client.forecast(params)
            current = payload.get("current") if isinstance(payload, dict) else None
            records = [self._record(current, intent.units)] if isinstance(current, dict) else []
            return {"endpoint": "forecast/current", "records": records, "record_count": len(records)}

        section = "hourly" if intent.granularity == "hourly" else "daily"
        params[section] = HOURLY_FIELDS if section == "hourly" else DAILY_FIELDS
        local = ZoneInfo(intent.location.timezone)
        params["start_date"] = intent.start_at.astimezone(local).date().isoformat()
        params["end_date"] = (intent.end_at.astimezone(local) - timedelta(seconds=1)).date().isoformat()
        payload = self.client.forecast(params)
        return self._filter(payload, section, intent)

    @classmethod
    def _filter(cls, payload: Any, section: str, intent: WeatherIntent) -> dict[str, Any]:
        endpoint = f"forecast/{section}"
        columns = payload.get(section) if isinstance(payload, dict) else None
        if not isinstance(columns, dict) or not isinstance(columns.get("time"), list):
            return {"endpoint": endpoint, "records": [], "record_count": 0, "upstream_payload": payload}

        start_utc = intent.start_at.astimezone(UTC).timestamp()
        end_utc = intent.end_at.astimezone(UTC).timestamp()
        records = []
        for index, timestamp in enumerate(columns["time"]):
            if not isinstance(timestamp, (int, float)) or not start_utc <= timestamp < end_utc:
                continue
            row = {name: values[index] for name, values in columns.items()
                   if isinstance(values, list) and index < len(values)}
            records.append(cls._record(row, intent.units))

        metadata = {key: value for key, value in payload.items() if key != section}
        return {"endpoint": endpoint, "records": records, "record_count": len(records),
                "upstream_metadata": metadata}

    @classmethod
    def _record(cls, row: dict[str, Any], units: str) -> dict[str, Any]:
        record: dict[str, Any] = {"dt": row.get("time")}
        if "temperature_2m" in row:
            record["temp"] = cls._temperature(row["temperature_2m"], units)
        elif "temperature_2m_max" in row or "temperature_2m_min" in row:
            record["temp"] = {
                "min": cls._temperature(row.get("temperature_2m_min"), units),
                "max": cls._temperature(row.get("temperature_2m_max"), units),
            }
        for target, sources in (
            ("humidity", ("relative_humidity_2m", "relative_humidity_2m_mean")),
            ("pop", ("precipitation_probability", "precipitation_probability_max")),
            ("clouds", ("cloud_cover", "cloud_cover_mean")),
        ):
            value = next((row[name] for name in sources if row.get(name) is not None), None)
            if value is not None:
                # Open-Meteo sends percent; the interpreter reads pop as a fraction from 0 to 1.
                record[target] = value / 100 if target == "pop" else value
        description = describe_weather_code(row.get("weather_code"))
        if description:
            record["weather"] = [{"description": description}]
        return record

    @staticmethod
    def _temperature(value: Any, units: str) -> Any:
        """Open-Meteo returns celsius or fahrenheit; the standard unit system is kelvin."""
        if units == "standard" and isinstance(value, (int, float)):
            return round(value + KELVIN_OFFSET, 2)
        return value
PY
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

</details>

2. Add the interpreter. `ProseWeatherInterpreter.interpret(intent, weather)` writes one sentence: the place with its flag, the period with its date, the condition, the temperatures, the humidity and the chance of rain. It is deterministic: the same records always give the same sentence.

<details class="vk-expand"><summary>Create $GENAI_LAB/interpreter.py · copy all lines</summary>

```bash
cat > "$GENAI_LAB/interpreter.py" <<'PY'
"""Convert structured weather records into concise bot replies."""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any, Protocol

import pycountry

from .models import WeatherIntent

class WeatherInterpreter(Protocol):
    """Interpret structured weather data as a natural-language answer."""

    def interpret(self, intent: WeatherIntent, weather: dict[str, Any]) -> str: ...

class ProseWeatherInterpreter:
    """Produce deterministic prose from weather records."""

    def interpret(self, intent: WeatherIntent, weather: dict[str, Any]) -> str:
        records = self._flatten_records(weather.get("records", []))
        location = self._location_text(intent)
        period = self._period_text(intent)
        if not records:
            return (
                f"The weather in {location} {period} is unavailable because "
                "the weather service returned no records for the requested period."
            )

        descriptions = self._descriptions(records)
        condition = descriptions[0] if descriptions else self._cloud_condition(records)
        condition = condition or "available"
        condition_text, emoji = self._condition_style(condition)
        reply = (
            f"The weather in {location} {period} is {condition_text} {emoji}".strip()
        )

        temperatures = self._temperatures(records)
        if temperatures:
            reply += self._temperature_phrase(temperatures, intent.units, len(records))
        reply += "."

        if len(descriptions) > 1:
            alternatives = [
                self._condition_style(value)[0] for value in descriptions[1:3]
            ]
            reply += f" Conditions may also include {self._join(alternatives)}."

        humidity = self._numeric_values(records, "humidity")
        if humidity:
            reply += (
                f" Average humidity is {round(sum(humidity) / len(humidity))} percent."
            )

        precipitation = self._numeric_values(records, "pop")
        if precipitation:
            maximum_probability = max(precipitation)
            if maximum_probability <= 1:
                maximum_probability *= 100
            reply += (
                " The highest chance of precipitation is "
                f"{round(maximum_probability)} percent."
            )
        return reply

    @staticmethod
    def _location_text(intent: WeatherIntent) -> str:
        country_code = intent.location.country.upper()
        country_record = pycountry.countries.get(alpha_2=country_code)
        country = (
            getattr(country_record, "name", country_code)
            if country_record is not None
            else country_code
        )
        flag = (
            getattr(country_record, "flag", None)
            if country_record is not None
            else None
        ) or "".join(chr(127397 + ord(letter)) for letter in country_code)
        parts = [intent.location.name]
        if intent.location.region and intent.location.region.casefold() not in {
            intent.location.name.casefold(),
            country.casefold(),
        }:
            parts.append(intent.location.region)
        parts.append(country)
        return f"{', '.join(parts)} {flag}".strip()

    def _period_text(self, intent: WeatherIntent) -> str:
        label = "today" if intent.period == "today (default)" else intent.period
        if intent.granularity == "current":
            return f"right now, {self._full_date(intent.start_at.date())},"
        if intent.period == "this afternoon":
            return (
                f"this afternoon, {self._full_date(intent.start_at.date())}, "
                f"from {self._time(intent.start_at)} to {self._time(intent.end_at)},"
            )
        if (intent.end_at - intent.start_at).days == 1:
            return f"{label}, {self._full_date(intent.start_at.date())},"
        final_date = intent.end_at.date() - timedelta(days=1)
        return (
            f"for {label}, from {self._full_date(intent.start_at.date())} "
            f"through {self._full_date(final_date)},"
        )

    def _descriptions(self, records: list[dict[str, Any]]) -> list[str]:
        descriptions: list[str] = []
        for record in records:
            description = self._description(record)
            if description and description not in descriptions:
                descriptions.append(description)
        return descriptions

    @staticmethod
    def _description(record: dict[str, Any]) -> str | None:
        weather = record.get("weather")
        if isinstance(weather, list) and weather and isinstance(weather[0], dict):
            value = weather[0].get("description") or weather[0].get("main")
            if value:
                return str(value).casefold()
        if isinstance(weather, dict):
            value = weather.get("description") or weather.get("main")
            if value:
                return str(value).casefold()
        for name in ("description", "summary", "condition"):
            value = record.get(name)
            if value:
                return str(value).casefold()
        return None

    @staticmethod
    def _cloud_condition(records: list[dict[str, Any]]) -> str | None:
        percentages: list[float] = []
        for record in records:
            value = record.get("cloud_cover", record.get("clouds"))
            if isinstance(value, dict):
                value = value.get("all")
            if isinstance(value, (int, float)):
                percentages.append(float(value))
        if not percentages:
            return None
        average = sum(percentages) / len(percentages)
        if average <= 10:
            return "clear"
        if average <= 40:
            return "partly cloudy"
        return "cloudy"

    @staticmethod
    def _condition_style(description: str) -> tuple[str, str]:
        normalized = description.casefold()
        if "thunder" in normalized:
            return "stormy", "⛈️"
        if "snow" in normalized:
            return "snowy", "🌨️"
        if "rain" in normalized or "drizzle" in normalized:
            return "rainy", "🌧️"
        if any(word in normalized for word in ("fog", "mist", "haze", "smoke")):
            return "foggy", "🌫️"
        if "cloud" in normalized or "overcast" in normalized:
            return "cloudy", "⛅"
        if "clear" in normalized or "sun" in normalized:
            return "clear", "☀️"
        return normalized, "🌤️"

    def _temperatures(self, records: list[dict[str, Any]]) -> list[float]:
        values: list[float] = []
        for record in records:
            candidate = record.get("temp", record.get("temperature"))
            if candidate is None and isinstance(record.get("main"), dict):
                candidate = record["main"].get("temp")
            if isinstance(candidate, dict):
                preferred = [candidate.get(name) for name in ("min", "max", "day")]
                values.extend(
                    float(value)
                    for value in preferred
                    if isinstance(value, (int, float))
                )
            elif isinstance(candidate, (int, float)):
                values.append(float(candidate))
        return values

    @staticmethod
    def _temperature_phrase(
        values: list[float],
        units: str,
        record_count: int,
    ) -> str:
        unit = {
            "metric": "degrees Celsius",
            "imperial": "degrees Fahrenheit",
            "standard": "kelvin",
        }[units]
        minimum = min(values)
        maximum = max(values)
        if record_count == 1 or abs(maximum - minimum) < 0.005:
            return f" at {ProseWeatherInterpreter._number(maximum)} {unit}"
        return (
            f", with temperatures from {ProseWeatherInterpreter._number(minimum)} "
            f"to {ProseWeatherInterpreter._number(maximum)} {unit}"
        )

    @staticmethod
    def _numeric_values(records: list[dict[str, Any]], name: str) -> list[float]:
        values = []
        for record in records:
            value = record.get(name)
            if value is None and isinstance(record.get("main"), dict):
                value = record["main"].get(name)
            if isinstance(value, (int, float)):
                values.append(float(value))
        return values

    @staticmethod
    def _flatten_records(values: Any) -> list[dict[str, Any]]:
        if not isinstance(values, list):
            return []
        records: list[dict[str, Any]] = []
        for value in values:
            if not isinstance(value, dict):
                continue
            nested = value.get("data")
            if isinstance(nested, list):
                records.extend(item for item in nested if isinstance(item, dict))
            else:
                records.append(value)
        return records

    @staticmethod
    def _full_date(value: date) -> str:
        return (
            f"{value.strftime('%A %B')} {ProseWeatherInterpreter._ordinal(value.day)}, "
            f"{value.year}"
        )

    @staticmethod
    def _ordinal(day: int) -> str:
        if 10 < day % 100 < 14:
            suffix = "th"
        else:
            suffix = {1: "st", 2: "nd", 3: "rd"}.get(day % 10, "th")
        return f"{day}{suffix}"

    @staticmethod
    def _time(value: Any) -> str:
        return (
            f"{value.strftime('%I:%M %p').lstrip('0')} {value.tzname() or ''}".strip()
        )

    @staticmethod
    def _number(value: float) -> str:
        return f"{value:.2f}".rstrip("0").rstrip(".")

    @staticmethod
    def _join(values: list[str]) -> str:
        if len(values) == 1:
            return values[0]
        if len(values) == 2:
            return f"{values[0]} and {values[1]}"
        return f"{', '.join(values[:-1])}, and {values[-1]}"
PY
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

</details>

Create a check that runs both without the network: a stand-in client answers like Open-Meteo would for Buenos Aires on September 22, 2026:

<details class="vk-expand"><summary>Create check_interpreter.py · copy all lines</summary>

```bash
cat > check_interpreter.py <<'PY'
from datetime import datetime, timezone

from rich.console import Console

from cache_me_if_you_can_genai_lab.interpreter import ProseWeatherInterpreter
from cache_me_if_you_can_genai_lab.normalizer import PromptNormalizer
from cache_me_if_you_can_genai_lab.weather import OpenMeteoWeatherProvider

console = Console()

class CannedOpenMeteo:
    """Answers like Open-Meteo's forecast API, without the network."""
    is_configured, cache_enabled = True, False

    def forecast(self, params):
        console.print(f"daily {params['start_date']} to {params['end_date']}, {params['timezone']}")
        return {"daily": {"time": [1790046000], "weather_code": [61], "temperature_2m_max": [19.4],
                          "temperature_2m_min": [11.2], "precipitation_probability_max": [80],
                          "relative_humidity_2m_mean": [77], "cloud_cover_mean": [90]}}

normalizer = PromptNormalizer(clock=lambda: datetime(2026, 9, 22, 12, 0, tzinfo=timezone.utc))
intent = normalizer.normalize("What is the weather today in Buenos Aires?")
weather = OpenMeteoWeatherProvider(CannedOpenMeteo()).fetch(intent)
console.print(weather["records"][0])
console.print(ProseWeatherInterpreter().interpret(intent, weather))
PY
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

</details>

3. Run it:

```bash
uv run python check_interpreter.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
daily 2026-09-22 to 2026-09-22, America/Argentina/Buenos_Aires
{'dt': 1790046000, 'temp': {'min': 11.2, 'max': 19.4}, 'humidity': 77, 'pop': 0.8, 'clouds': 90, 'weather': [{'description': 'slight rain'}]}
The weather in Buenos Aires, Argentina 🇦🇷 today, Tuesday September 22nd, 2026, is rainy 🌧️ at 19.4 degrees Celsius. Average humidity is 77 percent. The highest chance of precipitation is 80 percent.
```

</details>

`1790046000` is midnight of September 22 in Buenos Aires, so the row falls inside the window. Weather code 61 is "slight rain". With one daily record, the sentence gives the day's highest temperature.

Now fetch the real forecast twice, through the Valkey JSON cache on the Valkey Bundle:

<details class="vk-expand"><summary>Create check_weather.py · copy all lines</summary>

```bash
cat > check_weather.py <<'PY'
from time import perf_counter

from open_meteo_api.client import FORECAST_CACHE_KEY_PREFIX, OpenMeteoClient
from openweathermap_api.cache import ValkeyJsonCache
from rich.console import Console
from valkey_client_manager import ValkeyClientManager

from cache_me_if_you_can_genai_lab.interpreter import ProseWeatherInterpreter
from cache_me_if_you_can_genai_lab.normalizer import PromptNormalizer
from cache_me_if_you_can_genai_lab.weather import OpenMeteoWeatherProvider

console = Console()
intent = PromptNormalizer().normalize("What is the weather today in Buenos Aires?")  # the real clock
with ValkeyClientManager(env_prefix="OPEN_METEO_CACHE", default_port=16379) as manager:
    cache = ValkeyJsonCache(manager.client, ttl_seconds=600, key_prefix=FORECAST_CACHE_KEY_PREFIX)
    provider = OpenMeteoWeatherProvider(OpenMeteoClient(cache=cache))
    for attempt in (1, 2):
        started = perf_counter()
        weather = provider.fetch(intent)
        console.print(f"fetch {attempt}: {weather['record_count']} record in {(perf_counter() - started) * 1000:.1f} ms")
console.print(ProseWeatherInterpreter().interpret(intent, weather))
PY
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

</details>

4. Run it:

```bash
uv run python check_weather.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
fetch 1: 1 record in 66.1 ms
fetch 2: 1 record in 0.3 ms
The weather in Buenos Aires, Argentina 🇦🇷 today, Sunday November 29th, 2026, is cloudy ⛅ at 32.5 degrees Celsius. Average humidity is 45 percent. The highest chance of precipitation is 0 percent.
```

</details>

Fetch 1 went to Open-Meteo; fetch 2 read the same document from Valkey. Your times and the weather differ.

5. Open a console on the Workshop connection and find the cached forecast.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/12-prompt-caching/fetch-and-interpret.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/12-prompt-caching/fetch-and-interpret.mp4). Recorded with rrweb on the workshop instance.

</details>

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
docker exec -it valkey-bundle sh -c 'VALKEYCLI_AUTH="$VALKEY_PASSWORD" exec valkey-cli'
```

<details class="vk-expand"><summary>Expected response</summary>

```text
127.0.0.1:6379>
```

</details>

This is the Valkey Bundle (`127.0.0.1:16379` on the instance, 6379 inside its container), with the JSON and Search modules. Paste one command at a time at the prompt, in a terminal of its own.

</div>

</div>

```bash
SCAN 0 MATCH openmeteo:v1:* COUNT 10000
```

![What SCAN does: One forecast document, keyed by its coordinates and a digest of the parameters](/static/diagrams/lessons/12-prompt-caching/fetch-and-interpret-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "openmeteo:v1:cache:v1:response:forecast:location:{-34.6037,-58.3816}:query:63bbb1a8b37f72a63cf575537d41c01de5174edf4bdf0dccb01a48f3f6fce29f"
```

<video class="vk-video" src="/static/recordings/lessons/12-prompt-caching/fetch-and-interpret/01.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/12-prompt-caching/fetch-and-interpret/01.mp4)

</details>

The key ends with a SHA-256 digest of the canonical parameters, so yours differs from day to day. A cursor of `0` means the scan covered the whole database.

```bash
EVAL "local k = server.call('SCAN', '0', 'MATCH', ARGV[1], 'COUNT', 10000)[2][1] if not k then return 'no key' end return {k, server.call('TTL', k), server.call('JSON.GET', k, '$.schema_version', '$.payload.daily.time')}" 0 openmeteo:v1:cache:v1:response:forecast:location:{-34.6037,-58.3816}:*
```

![What EVAL does: The document has a TTL of up to 600 s, schema version 1 and the day's timestamp](/static/diagrams/lessons/12-prompt-caching/fetch-and-interpret-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "openmeteo:v1:cache:v1:response:forecast:location:{-34.6037,-58.3816}:query:63bbb1a8b37f72a63cf575537d41c01de5174edf4bdf0dccb01a48f3f6fce29f"
2) (integer) 600
3) "{\"$.schema_version\":[1],\"$.payload.daily.time\":[[1795921200]]}"
```

<video class="vk-video" src="/static/recordings/lessons/12-prompt-caching/fetch-and-interpret/02.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/12-prompt-caching/fetch-and-interpret/02.mp4)

</details>

The script finds the key with `SCAN` and reads its `TTL` and two paths with `JSON.GET`. Your TTL is lower and the timestamp is today's.

## Check

Run the check again within ten minutes: now both fetches read the cached document:

```bash
uv run python check_weather.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
fetch 1: 1 record in 4.9 ms
fetch 2: 1 record in 0.2 ms
The weather in Buenos Aires, Argentina 🇦🇷 today, Sunday November 29th, 2026, is cloudy ⛅ at 32.5 degrees Celsius. Average humidity is 45 percent. The highest chance of precipitation is 0 percent.
```

</details>

## Why it works

The forecast cache sits below the answer: it caches what the weather service returned, keyed by exactly what was asked of it (coordinates, dates, fields, units). Every question that needs the same forecast within ten minutes shares one call, whatever its wording. The key puts the coordinates in braces, a hash tag, so the documents of one place would stay in one slot on a Valkey cluster. The client fails open: if Valkey is down it calls Open-Meteo and logs a warning.

## Next

[5. The exact-match prompt cache](../5-exact-match-prompt-cache/)
