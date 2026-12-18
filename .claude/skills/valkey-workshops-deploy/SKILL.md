---
name: valkey-workshops-deploy
description: Build and test the Valkey workshops site locally, deploy the CDK stack to AWS Emulator to prove it deploys, then (only if both pass) deploy the stack and publish the site to AWS. Use when asked to deploy, release or publish the valkey-workshops site.
argument-hint: "[site|media|all]  (default: site)"
disable-model-invocation: true
---

# Deploy the Valkey workshops site

Three gates, in order. Stop at the first one that fails, report why, and do not run the next.

1. **Local build**: site and infrastructure build and their tests pass.
2. **Emulator deploy**: `cdk bootstrap` + `cdk deploy` of `ValkeyWorkshopsSite` succeed against AWS Emulator.
3. **AWS deploy**: `cdk deploy` to the real account, then `publish.sh` uploads the site (and media).

`$ARGUMENTS` picks what gate 3 publishes: `site` (default), `media` or `all`.

Work from the repository root (the directory with `astro.config.mjs`). Write every command's long
output to a file under `${TMPDIR:-/tmp}/vw-deploy/` and read the tail; do not stream it.

## Gate 1: local build

```sh
mkdir -p "${TMPDIR:-/tmp}/vw-deploy" && L="${TMPDIR:-/tmp}/vw-deploy"
corepack pnpm install --frozen-lockfile > "$L/install.log" 2>&1
corepack pnpm test > "$L/test.log" 2>&1
corepack pnpm build > "$L/build.log" 2>&1
node scripts/check-links.mjs > "$L/links.log" 2>&1
( cd infrastructure && corepack pnpm install --frozen-lockfile && corepack pnpm test ) > "$L/infra-test.log" 2>&1
( cd infrastructure && CDK_DEFAULT_ACCOUNT=123456789012 corepack pnpm synth ) > "$L/synth.log" 2>&1
```

- Run them one at a time and check each exit status. On failure show the failing lines
  (`grep -nE 'not ok|ERR_|Error|error' <log> | head`), state cause and fix, and stop.
- A missing `/_astro/ec.*.css` in the link check is Expressive Code's stale cache:
  `corepack pnpm clean`, then rebuild once. Anything else is a real failure.
- For `media` or `all`, `public/static/diagrams/` must exist (`corepack pnpm sync` with the
  Workshop Studio checkout). If it is missing, say so and stop.

Report: pages built, link-check line, test counts.

## Gate 2: CDK deploy against AWS Emulator

Follow the `aws-emulator` skill for installing, starting and connecting; the commands below are
the path for this repository. Rules that matter here:

- `aws-emulator -v` (the package installs to `/opt/aws-emulator/bin/`, which is not on `PATH`:
  `export PATH=/opt/aws-emulator/bin:$PATH` in the commands that call it). Not installed or older than
  the latest release (`gh release view -R aws/aws-emulator --json tagName`): installing or
  upgrading needs `sudo`; ask once before running it. If `dnf` reports `Error unpacking rpm
  package` or a held `/var/lib/rpm/.rpm.lock`, another package install is running: wait for it
  (`ps -eo pid,cmd | grep '[d]nf'`), never kill it, then check `rpm -q aws-emulator`.
- Use a port of its own, 9397, so an emulator on the default 9297 (another session's) is left alone. Start it in the
  background with telemetry off and an idle timeout, and remember that this run started it:

  ```sh
  mkdir -p ~/.aws/emulator
  nohup aws-emulator -p 9397 -t off --idle-timeout 1800 > ~/.aws/emulator/9397.log 2>&1 &
  echo $! > "$L/emulator.pid"
  for i in $(seq 30); do curl -sf --cacert ~/.aws/emulator/9397/ca.pem https://127.0.0.1:9397/__admin/health && break; sleep 1; done
  ```

- Write `~/.aws/emulator/9397.env` exactly as in the aws-emulator skill's `references/connect.md`
  (port 9397), plus `export NODE_EXTRA_CA_CERTS=$HOME/.aws/emulator/9397/ca.pem` (the CDK CLI is
  Node.js). Run every emulator command in a subshell that sources it, never in the user's shell.
- First check, every time: `( . ~/.aws/emulator/9397.env && aws sts get-caller-identity --query Account --output text )`
  must print `000000000000`. Anything else means real AWS: stop and make no further calls.

Deploy, from the repository root. The OIDC provider is created through the emulator's IAM API
and passed in, because the emulator's CloudFormation returns a generated name, not the ARN, for
`Ref` of an `AWS::IAM::OIDCProvider` (seen on 1.0.1312: the role then fails with
`Invalid principal in policy: "FEDERATED":"ValkeyWorkshopsSite-GitHubOidc…"`). On AWS the stack
creates the provider itself; this step only tests everything else.

```sh
( . ~/.aws/emulator/9397.env && set -e
  cd infrastructure
  npx cdk bootstrap aws://000000000000/us-east-1
  arn=$(aws iam create-open-id-connect-provider --url https://token.actions.githubusercontent.com \
    --client-id-list sts.amazonaws.com --query OpenIDConnectProviderArn --output text)
  npx cdk deploy ValkeyWorkshopsSite --require-approval never -c github_oidc_provider_arn="$arn"
) > "$L/emulator-deploy.log" 2>&1
```

The emulator starts empty, so this is always a create. If a later attempt in the same emulator
finds the stack in a failed state, `aws cloudformation delete-stack` it (emulator only) and wait
for `stack-delete-complete` first.

Verify, each in a subshell that sources the env file (`O` = the stack's outputs):

1. `aws cloudformation describe-stacks --stack-name ValkeyWorkshopsSite --query 'Stacks[0].StackStatus'`
   is `CREATE_COMPLETE` or `UPDATE_COMPLETE`, with outputs `WebsiteUrl`, `SiteBucketName`,
   `DistributionId`, `GitHubDeployRoleArn`.
2. The deploy role's trust policy names the `sub` in `infrastructure/cdk.json`
   (`github_subject_prefix` + `:environment:production`):
   `aws iam get-role --role-name <name from GitHubDeployRoleArn> --query 'Role.AssumeRolePolicyDocument.Statement[0].Condition'`.
3. `aws s3 sync dist/ s3://<SiteBucketName>/ --exclude 'static/*' --only-show-errors` succeeds.
4. The emulator serves the distribution itself: `WebsiteUrl` is `https://127.0.0.1:<port>`.
   With `curl --cacert "$AWS_CA_BUNDLE"`: `/` and `/00-getting-started/` return 200,
   `/07-leaderboards` returns 301 (the CloudFront Function), and `/` carries
   `X-Frame-Options: SAMEORIGIN` and `X-Robots-Tag: noindex, nofollow`.

Known emulator differences, not failures (seen on 1.0.1312): a missing page returns 403 instead
of the 404 the error responses map it to, and `Strict-Transport-Security` is not sent. Gate 3's
`publish.sh` checks the 404 on AWS. Do not run `publish.sh` here: it reads the real stack's
outputs through its own credential handling.

On failure: find the first failing resource
(`aws cloudformation describe-stack-events --stack-name ValkeyWorkshopsSite --query "StackEvents[?contains(ResourceStatus,'FAILED')].[LogicalResourceId,ResourceType,ResourceStatusReason]" --output table`,
or the bootstrap stack `CDKToolkit`). Decide whether it is the stack or the emulator: a
`NotImplemented` error (HTTP 501), or a value that differs from what CloudFormation documents
(as with the OIDC provider `Ref`), is an emulator gap. Say which, name the resource type and
operation, and for a gap offer the aws-emulator compatibility check. Either way the gate failed:
stop, unless the gap has a workaround that leaves the rest of the stack tested; then apply it,
say so in the report, and add it to this skill.

Clean up: stop the emulator only if this run started it (`kill "$(cat "$L/emulator.pid")"`);
its state is in memory and goes with it. Never stop an emulator this run did not start.

## Gate 3: deploy to AWS

This changes the real account. Before any write:

1. Credentials: `aws sts get-caller-identity --query Arn --output text`. If it fails or the
   token expired, use the ADA profile (`ada profile list`; `export AWS_PROFILE=<profile>` when
   `~/.aws/config` gives it an ADA `credential_process`, else
   `ada credentials update --profile <p> --account <id> --role <role> --once`); Midway expired
   means the user runs `mwinit`. The account must not be `000000000000`.
2. `cd infrastructure && npx cdk diff ValkeyWorkshopsSite > "$L/diff.log" 2>&1` and show the
   resource changes.
3. Ask the user to confirm, showing: the account and role ARN, whether `cdk diff` changes
   anything (and what), and what gets published (`$ARGUMENTS`, default `site`). Replacements or
   deletions of the bucket, the distribution or the deploy role get their own line. Without an
   explicit yes, stop.

After the yes:

```sh
( cd infrastructure && npx cdk deploy ValkeyWorkshopsSite --require-approval never ) > "$L/deploy.log" 2>&1   # skip when the diff is empty
URL=$(aws cloudformation describe-stacks --stack-name ValkeyWorkshopsSite --region us-east-1 \
  --query "Stacks[0].Outputs[?OutputKey=='WebsiteUrl'].OutputValue" --output text)
SITE_URL="$URL" corepack pnpm build > "$L/build-prod.log" 2>&1
node scripts/check-links.mjs
infrastructure/scripts/publish.sh --yes "${ARGUMENTS:-site}" > "$L/publish.log" 2>&1
```

- `--yes` because the user already confirmed in this conversation; `publish.sh` has no terminal
  to ask on here.
- `publish.sh` checks anonymous access at the end; its last lines are the result. A failed
  check: show the failing lines and stop.
- `media` and `all` upload about 430 MB: tell the user it takes several minutes before starting.

## Report

One line per gate (passed, failed with cause, or not run), then the live URL and what was
published. If the deploy role's trust policy, the bucket or the distribution changed, say so.
