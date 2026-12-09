---
title: "6. Strings: SET, APPEND and byte ranges"
sidebar:
  order: 260
---

## Outcome

You can tell `SET` and `APPEND` apart, edit part of a string in place, see how Valkey stores it, and store binary bytes.

**Time:** 7 minutes

## Real-life use case

Media services store thumbnails, protobuf messages and compressed payloads next to text. Strings are binary-safe up to 512 MB, and knowing how they are stored explains why a small counter costs less memory than a long text, and why appending beats rewriting.

<!-- flix:start -->
**In Valkey Flix.** The movie page shows the tagline you store here, and the poster check reads raw bytes, the way a service validates uploaded images. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-06" title="Valkey Flix after lesson 6: the app reads 1 kind of data structure from Valkey; this lesson adds ds:tagline:603 to the strings" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-06">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    viewer(["Viewer<br/>browser"])
    app["Valkey Flix<br/>Streamlit app"]
    valkey[("Valkey Bundle<br/>127.0.0.1:16379")]
    strings[["Strings<br/>titles · views · locks"]]
    viewer -->|"pages"| app
    app -->|"GLIDE"| valkey
    valkey --> strings
```

</details>

<!-- flix:end -->

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings" title="The tagline string as byte cells: APPEND adds bytes at the end and SETRANGE overwrites four of them" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["SET ds:views:movie:27205 12345<br/>→ OK"]
    s2["OBJECT ENCODING ds:views:movie:27205<br/>→ 'int'"]
    s3["SET ds:tagline:603 'Welcome to the Real World'<br/>→ OK"]
    s4["OBJECT ENCODING ds:tagline:603<br/>→ 'embstr'"]
    s5["APPEND ds:tagline:603 '. Free your mind and the rest will follow.'<br/>→ (integer) 67"]
    s6["OBJECT ENCODING ds:tagline:603<br/>→ 'raw'"]
    s7["STRLEN ds:tagline:603<br/>→ (integer) 67"]
    s8["GETRANGE ds:tagline:603 0 13<br/>→ 'Welcome to the'"]
    s9["SETRANGE ds:tagline:603 15 'real'<br/>→ (integer) 67"]
    s10["GETRANGE ds:tagline:603 0 24<br/>→ 'Welcome to the real World'"]
    s11["SET ds:poster:603:magic '\x89PNG\r\n\x1a\n'<br/>→ OK"]
    s12["STRLEN ds:poster:603:magic<br/>→ (integer) 8"]
    s13["SET ds:tagline:604 'Welcome to the Desert of the Real'<br/>→ OK"]
    s14["LCS ds:tagline:603 ds:tagline:604<br/>→ 'Welcome to the eer  the el'"]
    s15["LCS ds:tagline:603 ds:tagline:604 LEN<br/>→ (integer) 26"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
    s6 --> s7
    s7 --> s8
    s8 --> s9
    s9 --> s10
    s10 --> s11
    s11 --> s12
    s12 --> s13
    s13 --> s14
    s14 --> s15
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings.mp4). Recorded with rrweb on the workshop instance.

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

Paste one command at a time at the prompt.

</div>

</div>

2. Store a number and short text, and check how each is stored:

Stores a view count. The text is a whole number that fits in 64 bits, so Valkey keeps it as an integer instead of as bytes.

```bash
SET ds:views:movie:27205 12345
```

![What SET does: A whole number is stored as an integer, not as text](/static/diagrams/lessons/01-data-structures/string-encodings/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/01.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/01.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=1)

</details>

Reports `int`. An integer needs no separate text buffer, which is why `INCR` can add to it directly (see [lesson 5](../5-strings-counters/)).

```bash
OBJECT ENCODING ds:views:movie:27205
```

![What OBJECT does: OBJECT ENCODING reports int: the 64-bit number is the value itself](/static/diagrams/lessons/01-data-structures/string-encodings/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"int"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/02.mp4" aria-label="Valkey Admin sending OBJECT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch OBJECT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/02.mp4)

[Watch OBJECT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=2)

</details>

Stores a 25-byte tagline, replacing any value the key had. Text this short is stored as one allocation that holds the key name and the bytes together.

```bash
SET ds:tagline:603 "Welcome to the Real World"
```

![What SET does: SET writes 25 bytes of text, replacing any old value; short text becomes embstr](/static/diagrams/lessons/01-data-structures/string-encodings/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/03.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/03.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=3)

</details>

Reports `embstr`, the embedded string. Text stays `embstr` up to 99 bytes with this 14-byte key name, and up to 112 bytes with a 1-byte name. Longer text is `raw`.

```bash
OBJECT ENCODING ds:tagline:603
```

![What OBJECT does: OBJECT ENCODING reports embstr: the text shares one allocation with the key](/static/diagrams/lessons/01-data-structures/string-encodings/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"embstr"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/04.mp4" aria-label="Valkey Admin sending OBJECT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch OBJECT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/04.mp4)

[Watch OBJECT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=4)

</details>

3. Add bytes at the end instead of rewriting the value:

Adds 42 bytes at the end without sending the old value to the server again, and returns the new length. An `embstr` cannot grow, so Valkey moves the 67 bytes into a buffer of their own.

```bash
APPEND ds:tagline:603 ". Free your mind and the rest will follow."
```

![What APPEND does: APPEND adds 42 bytes at the end and returns the new length, 67](/static/diagrams/lessons/01-data-structures/string-encodings/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 67
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/05.mp4" aria-label="Valkey Admin sending APPEND and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch APPEND in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/05.mp4)

[Watch APPEND in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=5)

</details>

Reports `raw`, although 67 bytes would still fit an `embstr`. A string that was modified with `APPEND` or `SETRANGE` stays `raw`; only a fresh `SET` of short text makes it `embstr` again.

```bash
OBJECT ENCODING ds:tagline:603
```

![What OBJECT does: OBJECT ENCODING now reports raw: a modified string keeps its own buffer](/static/diagrams/lessons/01-data-structures/string-encodings/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"raw"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/06.mp4" aria-label="Valkey Admin sending OBJECT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch OBJECT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/06.mp4)

[Watch OBJECT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=6)

</details>

Returns 67, the 25 original bytes plus the 42 appended ones. `STRLEN` counts bytes, not characters, which matters for text that is not plain ASCII.

```bash
STRLEN ds:tagline:603
```

![What STRLEN does: STRLEN returns the length in bytes, not characters: 25 + 42 = 67](/static/diagrams/lessons/01-data-structures/string-encodings/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 67
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/07.mp4" aria-label="Valkey Admin sending STRLEN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch STRLEN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/07.mp4)

[Watch STRLEN in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=7)

</details>

4. Read and overwrite a byte range. Offsets start at 0 and the end offset is included:

Reads bytes 0 to 13. Both offsets are included, so the reply is 14 bytes long: `Welcome to the`. Reading changes neither the value nor the encoding.

```bash
GETRANGE ds:tagline:603 0 13
```

![What GETRANGE does: GETRANGE reads bytes 0 to 13; both offsets are included](/static/diagrams/lessons/01-data-structures/string-encodings/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"Welcome to the"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/08.mp4" aria-label="Valkey Admin sending GETRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GETRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/08.mp4)

[Watch GETRANGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=8)

</details>

Overwrites 4 bytes starting at offset 15, where `Real` sits, with `real`. The reply is the length of the whole string, 67, not `OK`. A string shorter than the offset is padded with zero bytes. On a short `embstr`, `SETRANGE` also turns the value into `raw`.

```bash
SETRANGE ds:tagline:603 15 "real"
```

![What SETRANGE does: SETRANGE overwrites 4 bytes from offset 15 in place; the length stays 67](/static/diagrams/lessons/01-data-structures/string-encodings/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 67
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/09.mp4" aria-label="Valkey Admin sending SETRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SETRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/09.mp4)

[Watch SETRANGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=9)

</details>

Reads the first 25 bytes again: only the four overwritten bytes differ from the original tagline.

```bash
GETRANGE ds:tagline:603 0 24
```

![What GETRANGE does: Only those four bytes changed: Real is now real](/static/diagrams/lessons/01-data-structures/string-encodings/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"Welcome to the real World"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/10.mp4" aria-label="Valkey Admin sending GETRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GETRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/10.mp4)

[Watch GETRANGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=10)

</details>

5. Store the 8-byte signature that starts every PNG file.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

Valkey Admin drops each backslash, so `\x89` arrives as the three characters `x89` and `STRLEN` returns 12 instead of 8. Run this step in the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

`valkey-cli` turns `\x89`, `\r` and `\n` inside double quotes into single bytes:

Stores the 8-byte signature of a PNG file: the bytes 0x89, `PNG`, carriage return, line feed, 0x1a and line feed. Strings are binary-safe, so bytes that are not text, even a zero byte, are valid values.

```bash
SET ds:poster:603:magic "\x89PNG\r\n\x1a\n"
```

![What SET does: Any bytes are allowed: 8 bytes, most of them not printable](/static/diagrams/lessons/01-data-structures/string-encodings/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch the binary value in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=11)

</details>

Returns 8, the number of bytes in the signature. A reply of 12 means the backslashes were not turned into bytes, as happens in Valkey Admin.

```bash
STRLEN ds:poster:603:magic
```

![What STRLEN does: STRLEN counts 8 bytes; 12 would mean the backslashes were not interpreted](/static/diagrams/lessons/01-data-structures/string-encodings/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 8
```

[Watch STRLEN in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=12)

</details>

</div>

</div>

6. Compare two taglines with `LCS` (longest common subsequence), for example to find near-duplicate titles:

Stores a second tagline to compare with the first one. It is a separate key and does not change the first.

```bash
SET ds:tagline:604 "Welcome to the Desert of the Real"
```

![What SET does: A second tagline to compare](/static/diagrams/lessons/01-data-structures/string-encodings/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/11.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/11.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=13)

</details>

Compares the two values on the server and returns the longest sequence of bytes that both contain in the same order. The bytes do not have to be next to each other, and only the result travels to the client.

```bash
LCS ds:tagline:603 ds:tagline:604
```

![What LCS does: LCS returns the longest sequence of bytes both strings share, in order](/static/diagrams/lessons/01-data-structures/string-encodings/step-14.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"Welcome to the eer  the el"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/12.mp4" aria-label="Valkey Admin sending LCS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LCS in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/12.mp4)

[Watch LCS in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=14)

</details>

With `LEN`, the server returns only the length of that common sequence, not the sequence itself, which is cheaper for long values.

```bash
LCS ds:tagline:603 ds:tagline:604 LEN
```

![What LCS does: LEN returns only the length of that sequence: 26](/static/diagrams/lessons/01-data-structures/string-encodings/step-15.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 26
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/13.mp4" aria-label="Valkey Admin sending LCS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LCS in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/13.mp4)

[Watch LCS in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=15)

</details>

## Check

The four overwritten bytes:

```bash
GETRANGE ds:tagline:603 15 18
```

<details class="vk-expand"><summary>Expected response</summary>

```text
"real"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/14.mp4" aria-label="Valkey Admin sending GETRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GETRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/14.mp4)

</details>

## Why it works

`LCS` compares the bytes on the server, so only the result travels. `SET` always replaces the whole value; `APPEND` and `SETRANGE` change only the bytes they name, so a growing log line or a fixed-width record does not need a read and a full rewrite. A whole number is stored inside the value pointer (`int`); up to 112 bytes (fewer with a longer key name), the key and the text share one allocation (`embstr`); longer or modified text gets its own buffer (`raw`). Values are bytes, so an image goes in with one `SET` from any client library; keep values to kilobytes, because a large value blocks the server while it is copied.

## Next

[7. Hashes: objects](../7-hashes/)
