---
title: 1. Join the event
sidebar:
  order: 110
---

## Outcome

You are signed in to the Valkey Workshops event and know where your code-server URL and password are.

**Time:** 5 minutes

## Real-life use case

Instructor-led AWS events hand every attendee a temporary AWS account with the same pre-built environment, so nobody installs anything or uses a personal account. The account and everything in it go away when the event ends.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/00-getting-started/join-the-event" title="Your access code and email open the event in Workshop Studio; the event dashboard's Event Outputs hold the code-server URL and password" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/00-getting-started/join-the-event">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    you(["You<br/>access code + email"])
    ws["Workshop Studio<br/>one-time passcode"]
    event["Event dashboard"]
    outputs[["Event Outputs<br/>URL · Password"]]
    you -->|"join"| ws
    ws -->|"Join event"| event
    event -->|"scroll down"| outputs
```

</details>

## Do it

1. Open the [Workshop Studio join page](https://catalog.us-east-1.prod.workshops.aws/join), enter the access code from your instructor, and choose **Email one-time passcode**.

<img src="/static/img/en/00-getting-started/workshop-studio/01_workshop-login.png" alt="Workshop Studio sign-in page with Email one-time passcode selected" width="800" loading="lazy" decoding="async" />

2. Enter an email address you can read now and choose **Send passcode**.

<img src="/static/img/en/00-getting-started/workshop-studio/02-workshop-email.png" alt="One-time email passcode form with the email field filled and an arrow to Send passcode" width="800" loading="lazy" decoding="async" />

3. Copy the 9-digit passcode from the email (it expires after 5 minutes), paste it, and choose **Sign in**.

<img src="/static/img/en/00-getting-started/workshop-studio/04-workshop-signin.png" alt="Sign-in form with the nine-digit passcode entered and an arrow to the Sign in button" width="800" loading="lazy" decoding="async" />

4. Accept the terms and choose **Join event**.

<img src="/static/img/en/00-getting-started/workshop-studio/05-workshop-join.png" alt="Workshop Studio review-and-join page with event terms and an arrow to the Join event button" width="800" loading="lazy" decoding="async" />

5. On the event dashboard, scroll down to **Event Outputs**. Keep this tab open: the next lesson uses the URL and the password.

<img src="/static/img/en/00-getting-started/vs-code-server/01-workshop-studio.png" alt="Workshop Studio event dashboard scrolled to Event Outputs with code-server Password and URL rows" width="800" loading="lazy" decoding="async" />

## Check

The **Event Outputs** table has these two rows:

```text
Password   <a long random string>
URL        https://<id>.cloudfront.net/?folder=/home/ubuntu/workshop/
```

The AWS account works only in the Region your instructor names; other Regions are blocked.

## Next

[2. Open code-server](../2-open-code-server/)
