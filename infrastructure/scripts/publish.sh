#!/usr/bin/env bash
# Publish the built site to the stack's bucket, invalidate CloudFront, and check
# that anonymous requests succeed (the guide is public).
#
#   infrastructure/scripts/publish.sh site    dist/ except static/  (GitHub Actions runs this)
#   infrastructure/scripts/publish.sh media   public/static/ -> static/  (needs `pnpm sync` first)
#   infrastructure/scripts/publish.sh all     both
#
# Credentials come from the environment (AWS_PROFILE, or the OIDC role in CI).
# Region us-east-1; stack ValkeyWorkshopsSite (override with STACK_NAME).
set -euo pipefail

mode=${1:-}
case "$mode" in site | media | all) ;; *) echo "usage: $0 site|media|all" >&2; exit 2 ;; esac

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
STACK_NAME=${STACK_NAME:-ValkeyWorkshopsSite}
export AWS_REGION=us-east-1 AWS_DEFAULT_REGION=us-east-1

say() { printf '\033[1m==>\033[0m %s\n' "$*"; }
die() { printf 'publish: %s\n' "$*" >&2; exit 1; }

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
say "Stack $STACK_NAME: s3://$BUCKET, distribution $DISTRIBUTION"

publish_site() {
  local dist="$ROOT/dist"
  [[ -f "$dist/index.html" ]] || die "no dist/index.html; run pnpm build first"
  # Canonical links, og:url and the sitemap must name this deployment's URL,
  # which only the stack knows: build with SITE_URL set to its WebsiteUrl.
  grep -q "<link rel=\"canonical\" href=\"$URL/\"" "$dist/index.html" \
    || die "dist/ was built for another URL; rebuild with: SITE_URL=$URL pnpm build"
  say "Uploading the site (static/ is left as it is)"
  # Pages and data: five minutes. Hashed files in _astro/: a year.
  aws s3 sync "$dist/" "s3://$BUCKET/" --delete --only-show-errors \
    --exclude "static/*" --exclude "_astro/*" --cache-control "public, max-age=300"
  aws s3 sync "$dist/_astro/" "s3://$BUCKET/_astro/" --delete --only-show-errors \
    --cache-control "public, max-age=31536000, immutable"
}

publish_media() {
  local media="$ROOT/public/static"
  [[ -d "$media/diagrams" ]] || die "no public/static/; run pnpm sync first (it needs the Workshop Studio checkout)"
  say "Uploading the media ($(du -sh "$media" | cut -f1)); unchanged files are skipped"
  aws s3 sync "$media/" "s3://$BUCKET/static/" --delete --only-show-errors \
    --cache-control "public, max-age=86400"
}

[[ "$mode" == media ]] || publish_site
[[ "$mode" == site ]] || publish_media

say "Invalidating the CloudFront cache"
id=$(aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION" --paths '/*' --query Invalidation.Id --output text)
aws cloudfront wait invalidation-completed --distribution-id "$DISTRIBUTION" --id "$id"

# Public content: anonymous requests must succeed.
say "Checking anonymous access"
failed=0
check() {
  local code
  code=$(curl -sS -o /dev/null -w '%{http_code}' "$URL$1")
  printf '  %s %s\n' "$code" "$1"
  [[ "$code" == "$2" ]] || failed=1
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
