---
title: 5. A Flask session backend
sidebar:
  order: 750
---

## Outcome

You can run a Flask app whose sessions live in Valkey, sign in and out, and inspect what the framework stores.

**Time:** 8 minutes

## Real-life use case

Web frameworks put the session behind one interface, so moving sessions to Valkey is a small class, not an application rewrite. The cookie keeps only a signed session id; the data stays on the server.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/06-sessions/flask-session-backend" title="The browser holds a signed cookie with the session id; Flask reads and writes the session in valkey-cache under that id" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/06-sessions/flask-session-backend">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    browser(["Browser<br/>signed cookie"])
    app["session_demo<br/>Flask, port 5001"]
    valkey[("valkey-cache<br/>flight_session:<id>")]
    db[("MariaDB<br/>passengers, flights")]
    browser -->|"cookie"| app
    app -->|"GET / SET"| valkey
    app -->|"SQL"| db
```

</details>

## Do it

1. Read the session backend. `session_demo/glide_session.py` replaces Flask's cookie sessions:

| Method | What it does | Valkey |
| --- | --- | --- |
| `open_session()` | checks the cookie's signature, then loads the session by id | `GET baseline:attendee:flight_session:<id>` |
| `save_session()` | writes the session as tagged JSON and renews its TTL (31 days) on every request; deletes it when empty | `SET … EX 2678400` or `DEL` |
| `regenerate()` | deletes the old id and creates a new one at sign-in and sign-out, so a stolen id stops working | `DEL` |

The core of `save_session()`:

```python
self.cache.client.set(self._key(session.sid),            # flight_session:<43 random characters>
                      self.serializer.dumps(dict(session)),  # tagged JSON keeps dates and bytes
                      expiry=ExpirySet(ExpiryType.SEC, self.ttl))
```

This backend stores the session as one string: Flask hands over the whole session dictionary, so field-level updates (lesson 1) would not save work here.

<!-- source: workshops/baseline-cache/session_demo/glide_session.py -->

<details class="vk-expand"><summary>Complete implementation · session_demo/glide_session.py, used by session_demo/app.py</summary>

```python showLineNumbers
"""Flask server-side sessions using native GLIDE and Flask's signed serializer."""

from __future__ import annotations

import re
import secrets

from flask.sessions import SessionInterface, SessionMixin, SecureCookieSessionInterface
from flask.json.tag import TaggedJSONSerializer
from glide_sync import ExpirySet, ExpiryType
from itsdangerous import BadSignature
from werkzeug.datastructures import CallbackDict

class GlideSession(CallbackDict, SessionMixin):
    def __init__(self, initial=None, sid: str | None = None, new: bool = False):
        def on_update(session):
            session.modified = True
            session.accessed = True

        super().__init__(initial, on_update)
        self.sid = sid or secrets.token_urlsafe(32)
        self.new = new
        self.modified = False
        self.accessed = False

class GlideSessionInterface(SessionInterface):
    """Cookies contain only signed IDs; Valkey owns tagged JSON and expiration."""

    serializer = TaggedJSONSerializer()
    session_class = GlideSession

    def __init__(self, cache, key_prefix: str = "flight_session:", ttl: int = 2_678_400):
        self.cache = cache
        self.key_prefix = key_prefix
        self.ttl = ttl
        if ttl < 1:
            raise ValueError("Session TTL must be positive")

    def _key(self, sid: str) -> str:
        return self.cache.key(self.key_prefix + sid)

    @staticmethod
    def _signer(app):
        signer = SecureCookieSessionInterface().get_signing_serializer(app)
        if signer is None:
            raise RuntimeError("Set SECRET_KEY in the private .env before starting Flask")
        return signer

    def open_session(self, app, request):
        cookie = request.cookies.get(self.get_cookie_name(app))
        sid = None
        if cookie:
            try:
                candidate = self._signer(app).loads(cookie, max_age=self.ttl)
                if isinstance(candidate, str) and re.fullmatch(r"[A-Za-z0-9_-]{43}", candidate):
                    sid = candidate
            except BadSignature:
                pass
        if sid:
            stored = self.cache.client.get(self._key(sid))
            if stored is not None:
                data = self.serializer.loads(stored.decode("utf-8"))
                if isinstance(data, dict):
                    return self.session_class(data, sid=sid)
        # Missing, expired, or tampered IDs never revive an old session.
        return self.session_class(new=True)

    def regenerate(self, session) -> None:
        """Delete the old ID and rotate it at login or logout."""
        self.cache.client.delete([self._key(session.sid)])
        session.sid = secrets.token_urlsafe(32)
        session.modified = True
        session.new = True

    def save_session(self, app, session, response):
        name = self.get_cookie_name(app)
        cookie_options = {
            "domain": self.get_cookie_domain(app),
            "path": self.get_cookie_path(app),
            "secure": self.get_cookie_secure(app),
            "httponly": self.get_cookie_httponly(app),
            "samesite": self.get_cookie_samesite(app),
        }
        response.vary.add("Cookie")
        if not session:
            if session.modified:
                self.cache.client.delete([self._key(session.sid)])
                response.delete_cookie(name, **cookie_options)
            return
        if session.modified or session.new or app.config.get("SESSION_REFRESH_EACH_REQUEST", True):
            self.cache.client.set(
                self._key(session.sid),
                self.serializer.dumps(dict(session)),
                expiry=ExpirySet(ExpiryType.SEC, self.ttl),
            )
            response.set_cookie(
                name,
                self._signer(app).dumps(session.sid),
                expires=self.get_expiration_time(app, session),
                **cookie_options,
            )
```

</details>

2. Start the app in a terminal in `~/workshop/workshops/baseline-cache` (lesson 1 of [Caching](../../05-caching/1-the-airline-app-and-its-slow-queries/) prepared it):

```bash
uv run python -m session_demo.app
```

<details class="vk-expand"><summary>Expected output</summary>

```text
* Serving Flask app 'app'
 * Debug mode: off
 * Running on http://127.0.0.1:5001
```

</details>

Choose **Open in Browser** in the code-server notification; the app opens under `/proxy/5001/`. Sign in with passport `P104010` (passenger Zubin Mehta), then add the weather for a city and a flight, as in the pictures below.

<img src="/static/img/en/cache-me-if-you-can/5-other-use-cases/session_store_01.png" alt="Flight session demo sign-in page asking for a passport number" width="800" loading="lazy" decoding="async" />

<img src="/static/img/en/cache-me-if-you-can/5-other-use-cases/session_store_06.png" alt="Flight session demo dashboard with the weather and a selected flight, both stored in the session" width="800" loading="lazy" decoding="async" />

3. Open a console and look at what Flask stored.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Cache** connection and choose **Send Command** (the `>_` icon). If you have not added it yet (lesson 1 of [Caching](../../05-caching/) does), choose **Add Connection** with alias `Cache`, host `127.0.0.1`, port `6379`, user `default` and the password from [Connect to Valkey](../../00-getting-started/4-connect-to-valkey/).

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/06-sessions/flask-session-backend.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/06-sessions/flask-session-backend.mp4). Recorded with rrweb on the workshop instance.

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
EVAL "local r = server.call('SCAN', '0', 'MATCH', ARGV[1], 'COUNT', 1000) local k = r[2][1] if not k then return 'no session' end return {k, server.call('TTL', k), server.call('GET', k)}" 0 baseline:attendee:flight_session:*
```

![What EVAL does: One session key: its TTL is 31 days and its value is tagged JSON](/static/diagrams/lessons/06-sessions/flask-session-backend-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "baseline:attendee:flight_session:hHgiw2iJFrELJpiIv2PQNoaiEe2TCVBnPlQqv31vgg4"
2) (integer) 2678400
3) "{\"passenger\":{\"city\":\"Geras\",\"country\":\"United States\",\"firstname\":\"Zubin\",\"lastname\":\"Mehta\",\"passportno\":\"P104010\",\"zip\":3753},\"passenger_id\":1000}"
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/flask-session-backend/01.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/flask-session-backend/01.mp4)

</details>

The script finds the first session key with `SCAN` and returns its name, `TTL` and value. Your session id differs: it is random. Your value also holds the weather and flights you added.

4. Sign out in the app (**Logout**). `regenerate()` deletes the session, and the empty session that follows is not saved:

## Check

No session key is left after sign-out:

```bash
EVAL "local r = server.call('SCAN', '0', 'MATCH', ARGV[1], 'COUNT', 1000) local k = r[2][1] if not k then return 'no session' end return {k, server.call('TTL', k), server.call('GET', k)}" 0 baseline:attendee:flight_session:*
```

<details class="vk-expand"><summary>Expected response</summary>

```text
"no session"
```

<video class="vk-video" src="/static/recordings/lessons/06-sessions/flask-session-backend/02.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/06-sessions/flask-session-backend/02.mp4)

</details>

## Why it works

The cookie holds only a signed, random id, so the browser never sees the session data and cannot change it, and the server can end a session at any time by deleting its key. Rotating the id at sign-in prevents session fixation: an id an attacker planted before sign-in stops working. Stop the app with **Ctrl+C**. Its 31-day TTL is a remember-me session; combine it with the idle timeout from lesson 2 for anything sensitive.

## Next

You have finished Sessions. Pick another module from the workshop home page.
