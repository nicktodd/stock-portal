#!/usr/bin/env bash
# Builds the site and publishes it to the S3 bucket behind CloudFront.
#
# The bucket and distribution are looked up from the CloudFormation stack
# (infra/stock-portal.yaml), so no account details live in this repository.
# Uses your current AWS credentials; set AWS_PROFILE to pick a profile.
set -euo pipefail

STACK_NAME="${STACK_NAME:-stock-portal-demo}"
STACK_REGION="${STACK_REGION:-eu-west-1}"
DIST_DIR="dist/stock-portal/browser"

cd "$(dirname "$0")/.."

stack_output() {
  aws cloudformation describe-stacks \
    --stack-name "$STACK_NAME" \
    --region "$STACK_REGION" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" \
    --output text
}

BUCKET="$(stack_output BucketName)"
DISTRIBUTION_ID="$(stack_output DistributionId)"
SITE_URL="$(stack_output SiteUrl)"

echo "Building..."
npm run build

echo "Uploading to s3://$BUCKET ..."
# Script and style bundles have a content hash in their name, so they never
# change once published and browsers may keep them for a year.
aws s3 sync "$DIST_DIR" "s3://$BUCKET" --delete \
  --exclude "*" --include "*.js" --include "*.css" \
  --cache-control "public,max-age=31536000,immutable"
# Everything else (index.html, icons) is re-checked on each visit, so a new
# release shows up on the next page load.
aws s3 sync "$DIST_DIR" "s3://$BUCKET" --delete \
  --exclude "*.js" --exclude "*.css" \
  --cache-control "no-cache"

echo "Refreshing CloudFront..."
INVALIDATION_ID="$(aws cloudfront create-invalidation \
  --distribution-id "$DISTRIBUTION_ID" \
  --paths '/*' \
  --query 'Invalidation.Id' \
  --output text)"
aws cloudfront wait invalidation-completed \
  --distribution-id "$DISTRIBUTION_ID" \
  --id "$INVALIDATION_ID"

echo "Live at $SITE_URL"
# On GitHub Actions, show the address on the run's summary page too.
if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
  echo "Deployed to $SITE_URL" >> "$GITHUB_STEP_SUMMARY"
fi
