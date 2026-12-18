#!/usr/bin/env bash
# Publish the built site to the stack's bucket, invalidate CloudFront, and check
# that anonymous requests succeed (the guide is public).
#
#   infrastructure/scripts/publish.sh [-y|--yes] site    dist/ except static/  (GitHub Actions runs this)
#   infrastructure/scripts/publish.sh [-y|--yes] media   public/static/ -> static/  (needs `pnpm sync` first)
#   infrastructure/scripts/publish.sh [-y|--yes] all     both
#
#   -y, --yes   publish without asking. Without it the script shows what it is
#               about to change and asks first; with no terminal to ask on it stops.
#
# Output uses gum (https://github.com/charmbracelet/gum) when it is installed,
# plain text otherwise (CI).
#
# Credentials come from the environment (AWS_PROFILE, or the OIDC role in CI).
# Outside CI, expired or missing credentials are refreshed with ADA
# (Amazon's credential helper) when it is installed:
#   ADA_PROFILE=<name>   the ADA profile to use (`ada profile list`); default:
#                        AWS_PROFILE, else the only ADA profile there is.
#   Midway expired? Run `mwinit` first.
# Region us-east-1; stack ValkeyWorkshopsSite (override with STACK_NAME).
set -euo pipefail

usage() { echo "usage: $0 [-y|--yes] site|media|all" >&2; exit 2; }

mode='' yes=false
for arg in "$@"; do
  case "$arg" in
    -y | --yes) yes=true ;;
    -h | --help) sed -n '2,21p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    site | media | all) [[ -z "$mode" ]] || usage; mode=$arg ;;
    *) usage ;;
  esac
done
[[ -n "$mode" ]] || usage

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
STACK_NAME=${STACK_NAME:-ValkeyWorkshopsSite}
export AWS_REGION=us-east-1 AWS_DEFAULT_REGION=us-east-1

# --- Output: gum when it is there and stdout is a terminal, plain text otherwise.

if command -v gum >/dev/null && [[ -t 1 ]]; then GUM=true; else GUM=false; fi

say() {
  if $GUM; then gum style --bold --foreground 99 "==> $*"; else printf '==> %s\n' "$*"; fi
}
die() {
  if $GUM; then gum style --foreground 196 "publish: $*" >&2; else printf 'publish: %s\n' "$*" >&2; fi
  exit 1
}
# run "<title>" cmd args...: a spinner while it runs; its output only if it fails.
run() {
  local title=$1; shift
  if $GUM; then
    gum spin --spinner dot --title "$title" --show-error -- "$@"
  else
    say "$title"
    "$@"
  fi
}
# One "  key  value" line per argument pair, as a bordered box with gum.
summary() {
  local lines=() key
  while (($#)); do key=$1; lines+=("$(printf '%-12s %s' "$key" "$2")"); shift 2; done
  if $GUM; then
    gum style --border rounded --border-foreground 99 --padding '0 1' "${lines[@]}"
  else
    printf '  %s\n' "${lines[@]}"
  fi
}
confirm() {
  $yes && return 0
  [[ -t 0 ]] || die "not a terminal, so nothing to confirm on: rerun with --yes to publish"
  if command -v gum >/dev/null; then
    gum confirm "$1" || die "cancelled; nothing was changed"
  else
    local answer
    read -r -p "$1 [y/N] " answer
    [[ "$answer" =~ ^[Yy]([Ee][Ss])?$ ]] || die "cancelled; nothing was changed"
  fi
}

# --- Credentials: valid ones, or refresh them through ADA, or stop with what to run.

ensure_credentials() {
  aws sts get-caller-identity >/dev/null 2>&1 && return 0
  [[ -z "${GITHUB_ACTIONS:-}" ]] || die "no valid AWS credentials in CI (check the OIDC role)"
  command -v ada >/dev/null || die "AWS credentials are missing or expired; refresh them (e.g. ada credentials update ... --once) and rerun"

  local profile=${ADA_PROFILE:-${AWS_PROFILE:-}}
  if [[ -z "$profile" ]]; then
    local profiles
    profiles=$(ada profile list 2>/dev/null | sed -n 's/^Profile: *//p')
    [[ $(grep -c . <<<"$profiles") == 1 ]] \
      || die "AWS credentials are missing or expired; set ADA_PROFILE to one of: $(echo $profiles) (ada profile list)"
    profile=$profiles
  fi
  # The profile already gets fresh credentials from ADA on every call
  # (credential_process in ~/.aws/config): selecting it is enough.
  if [[ "$(aws configure get credential_process --profile "$profile" 2>/dev/null)" == *ada* ]]; then
    export AWS_PROFILE=$profile
    if aws sts get-caller-identity >/dev/null 2>&1; then say "Using AWS profile $profile (ADA)"; return 0; fi
    die "ADA could not get credentials for profile $profile; if Midway expired, run mwinit and rerun"
  fi

  local info account role provider
  info=$(ada profile print --profile "$profile" 2>/dev/null) \
    || die "no ADA profile '$profile'; add one: ada profile add --profile $profile --account <id> --provider isengard --role <role>"
  account=$(sed -n 's/^Account: *//p' <<<"$info")
  role=$(sed -n 's/^Role: *//p' <<<"$info")
  provider=$(sed -n 's/^Provider: *//p' <<<"$info")

  run "Refreshing AWS credentials with ADA (profile $profile, role $role)" \
    ada credentials update --profile "$profile" --account "$account" --role "$role" --provider "${provider:-isengard}" --once \
    || die "ada could not get credentials; if Midway expired, run mwinit and rerun"
  export AWS_PROFILE=$profile
  aws sts get-caller-identity >/dev/null 2>&1 || die "still no valid AWS credentials for profile $profile"
}
ensure_credentials

# --- Stack outputs and what is about to be published.

out() {
  aws cloudformation describe-stacks --stack-name "$STACK_NAME" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}
BUCKET=$(out SiteBucketName)
DISTRIBUTION=$(out DistributionId)
URL=$(out WebsiteUrl)
for v in "$BUCKET" "$DISTRIBUTION" "$URL"; do
  [[ -n "$v" && "$v" != "None" ]] || die "stack $STACK_NAME has no outputs; deploy it first (cd infrastructure && npx cdk deploy)"
done

DIST="$ROOT/dist"
MEDIA="$ROOT/public/static"
if [[ "$mode" != media ]]; then
  [[ -f "$DIST/index.html" ]] || die "no dist/index.html; run pnpm build first"
  # Canonical links, og:url and the sitemap must name this deployment's URL,
  # which only the stack knows: build with SITE_URL set to its WebsiteUrl.
  grep -q "<link rel=\"canonical\" href=\"$URL/\"" "$DIST/index.html" \
    || die "dist/ was built for another URL; rebuild with: SITE_URL=$URL pnpm build"
fi
if [[ "$mode" != site ]]; then
  [[ -d "$MEDIA/diagrams" ]] || die "no public/static/; run pnpm sync first (it needs the Workshop Studio checkout)"
fi

case "$mode" in
  site) what="the site (dist/, except static/)" ;;
  media) what="the media (public/static/ -> static/, $(du -sh "$MEDIA" | cut -f1))" ;;
  all) what="the site and the media ($(du -sh "$MEDIA" | cut -f1))" ;;
esac
summary \
  Publish "$what" \
  Account "$(aws sts get-caller-identity --query Arn --output text)" \
  Stack "$STACK_NAME (us-east-1)" \
  Bucket "s3://$BUCKET" \
  CloudFront "$DISTRIBUTION" \
  URL "$URL"
echo "Objects in the bucket that are not in the upload are deleted (static/ is only touched by media)."
confirm "Publish to $URL?"

# --- Upload.

if [[ "$mode" != media ]]; then
  # Pages and data: five minutes. Hashed files in _astro/: a year.
  run "Uploading the site pages" \
    aws s3 sync "$DIST/" "s3://$BUCKET/" --delete --only-show-errors \
    --exclude "static/*" --exclude "_astro/*" --cache-control "public, max-age=300"
  run "Uploading the site assets (_astro/)" \
    aws s3 sync "$DIST/_astro/" "s3://$BUCKET/_astro/" --delete --only-show-errors \
    --cache-control "public, max-age=31536000, immutable"
fi
if [[ "$mode" != site ]]; then
  run "Uploading the media; unchanged files are skipped" \
    aws s3 sync "$MEDIA/" "s3://$BUCKET/static/" --delete --only-show-errors \
    --cache-control "public, max-age=86400"
fi

id=$(aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION" --paths '/*' --query Invalidation.Id --output text)
run "Invalidating the CloudFront cache (a few minutes)" \
  aws cloudfront wait invalidation-completed --distribution-id "$DISTRIBUTION" --id "$id"

# --- Public content: anonymous requests must succeed.

say "Checking anonymous access"
failed=0
check() {
  local code line
  code=$(curl -sS -o /dev/null -w '%{http_code}' "$URL$1")
  line=$(printf '  %s %s' "$code" "$1")
  if [[ "$code" == "$2" ]]; then
    if $GUM; then gum style --foreground 42 "$line"; else echo "$line"; fi
  else
    failed=1
    if $GUM; then gum style --foreground 196 "$line (expected $2)"; else echo "$line (expected $2)"; fi
  fi
}
check / 200
check /00-getting-started/ 200
check /07-leaderboards/3-top-10-and-around-me/ 200
check /about/tenets/ 200
check /07-leaderboards 301
check /no-such-page/ 404
if [[ "$mode" != site ]] || aws s3api head-object --bucket "$BUCKET" --key static/diagrams/kit/index.html >/dev/null 2>&1; then
  check /static/diagrams/kit/index.html 200
  check /static/img/heroes/00-getting-started.svg 200
else
  echo "  (media not published yet: run infrastructure/scripts/publish.sh media)"
fi
[[ "$failed" == 0 ]] || die "anonymous checks failed for $URL"
say "Published $URL"
if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then echo "### Deployed $URL" >>"$GITHUB_STEP_SUMMARY"; fi
