# Infrastructure: S3 + CloudFront

A private S3 bucket behind CloudFront (stack `ValkeyWorkshopsSite`, us-east-1).
The guide is public documentation, so viewers are anonymous; the bucket is not
public. Adapted from the valkey.io mockup (`valkey-sandbox/valkey.io/infrastructure`).

## Security

- Bucket: all four Block Public Access settings, TLS-only bucket policy, S3-managed
  encryption, bucket-owner-enforced ownership (no ACLs), versioning with 30-day
  noncurrent expiry. Kept when the stack is deleted (the media is slow to re-upload).
- CloudFront reads the bucket through origin access control; the bucket policy
  allows `s3:GetObject` to this distribution only. GET and HEAD only; HTTP redirects to HTTPS.
- Response headers: the managed SecurityHeadersPolicy values, except
  `X-Frame-Options: SAMEORIGIN`, because lessons embed the animated diagram
  pages from the same site. `X-Robots-Tag: noindex, nofollow` while the site is a
  preview; `-c allow_crawlers=true` removes it (the pages also carry a
  `noindex` meta tag in `astro.config.mjs`).
- GitHub Actions deploys with OIDC: no AWS keys in GitHub. The role trusts only
  jobs in the `production` environment of `rlunar/valkey-workshops`
  (`cdk.json`), by the repository's immutable OIDC subject
  (`github_subject_prefix`: owner and repository IDs, so a renamed or recreated
  repository with the same name gets no access), lasts one hour, and can only list/write/delete objects in this
  bucket, invalidate this distribution and read this stack's outputs.
- The default `*.cloudfront.net` certificate accepts TLS 1.0. With a custom
  domain, add an ACM certificate and set `minimumProtocolVersion` to `TLS_V1_2_2021`.
- Not included: access logs, WAF, alarms.

`pnpm test` checks these properties on the synthesized template.

## What deploys what

| Content | Published by | When |
|---|---|---|
| The site (`dist/`, everything except `static/`) | GitHub Actions (`.github/workflows/site.yml`) | after each push to `main` |
| The media (`public/static/` → `static/`, about 430 MB) | you, `scripts/publish.sh media` | when the Workshop Studio diagrams or recordings change |

The media comes from the Workshop Studio checkout (`pnpm sync`), which GitHub
cannot reach, so CI never deletes or replaces it.

## First deploy (once)

From `infrastructure/`, with credentials for the target account (not production):

```sh
pnpm install
pnpm test
npx cdk diff
npx cdk deploy                       # creates the bucket, distribution and GitHub role
```

The account already has a GitHub OIDC provider? Pass its ARN instead of creating
a second one: `npx cdk deploy -c github_oidc_provider_arn=arn:aws:iam::<account>:oidc-provider/token.actions.githubusercontent.com`.

Then publish everything once from the repository root. The site's URL
(canonical links, `og:url`, sitemap) comes from the stack's `WebsiteUrl`
output; `publish.sh` refuses a `dist/` built for any other URL:

```sh
pnpm sync
SITE_URL="$(aws cloudformation describe-stacks --stack-name ValkeyWorkshopsSite --region us-east-1 \
  --query "Stacks[0].Outputs[?OutputKey=='WebsiteUrl'].OutputValue" --output text)" pnpm build
infrastructure/scripts/publish.sh all   # shows what it will change and asks first; -y/--yes skips the question
```

## Turn on continuous deploy (once)

1. Copy the `GitHubDeployRoleArn` output of the stack.
2. In GitHub: Settings → Environments → New environment `production`.
   Deployment branches: **Selected branches** → `main`.
3. In that environment add the variable `AWS_DEPLOY_ROLE_ARN` with the role ARN.

Until the variable is set, the Deploy job skips with a warning. With `gh`:

```sh
gh api -X PUT repos/rlunar/valkey-workshops/environments/production \
  -F 'deployment_branch_policy[protected_branches]=false' -F 'deployment_branch_policy[custom_branch_policies]=true'
gh api -X POST repos/rlunar/valkey-workshops/environments/production/deployment-branch-policies -f name=main
gh variable set AWS_DEPLOY_ROLE_ARN --env production --repo rlunar/valkey-workshops --body '<role ARN>'
```
