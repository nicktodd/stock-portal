# Stock Portal

A small stock price dashboard built with Angular 22, used as a demo for agentic AI development.

**Live site:** https://d2ym5j2ng128io.cloudfront.net

> All prices and volumes are randomly generated. The tickers are real so the demo feels familiar, but nothing here is real market data.

## What it shows

- A tile per stock with its price, change over the chosen range and a trend line
- A price chart for the selected stock
- A relative performance chart comparing every stock over the range
- A volume chart (daily for short ranges, five-day totals for longer ones)
- A watchlist table with the same figures in rows

The range filter (1W to 1Y) and the selected stock drive everything on the page, and prices tick every two seconds.
The theme follows the operating system until you choose light or dark in the header; your choice is saved in the browser.

## Run it locally

```bash
npm install
npm start
```

Then open http://localhost:4200. Run the unit tests with `npm test`.

## How it is put together

| Path | What it holds |
| --- | --- |
| `src/app/market-data.ts` | The simulated data: a seeded year of history plus the live tick |
| `src/app/stock-view.ts` | Range definitions and the per-range figures the page displays |
| `src/app/app.ts`, `app.html` | The dashboard page |
| `src/app/charts/` | Line chart, bar chart and sparkline, drawn as SVG with no chart library |
| `src/app/stock-tile.ts`, `watchlist.ts`, `delta.ts` | Tiles, table and the up/down change label |
| `src/styles.css` | Colour tokens (light and dark) and shared chart styles |
| `infra/stock-portal.yaml` | CloudFormation: private S3 bucket served by CloudFront, and the deploy role |
| `scripts/deploy.sh` | Build, upload and refresh CloudFront |
| `.github/workflows/deploy.yml` | Checks pull requests; deploys on merge to `main` |
| `.github/copilot-instructions.md` | Conventions and build/test commands for GitHub Copilot |
| `.github/workflows/copilot-setup-steps.yml` | Prepares the environment the Copilot agent works in |

State is held in Angular signals and the app runs without zone.js.

## Working with GitHub Copilot

The repository is set up for the GitHub Copilot agent: assign an issue to Copilot and it opens a pull request.

- `.github/copilot-instructions.md` gives it the project's conventions and the commands to build and test.
- `.github/workflows/copilot-setup-steps.yml` gives it Node 22 with dependencies installed before it starts work.

GitHub does not run workflows on Copilot's pull requests until someone clicks **Approve and run workflows**, so the "Build and test" check waits for that. Merging the pull request deploys it like any other.

## Deploy

The site is hosted in a private S3 bucket, served over HTTPS by CloudFront. The bucket is never public; only the CloudFront distribution can read it.

### Automatic deploys

Merging a pull request into `main` publishes the site. The workflow in `.github/workflows/deploy.yml`:

1. builds and tests every pull request, so problems show up before merging
2. on a push to `main`, runs the same checks and then deploys

GitHub Actions signs in to AWS as a deploy-only role using a short-lived token, so no AWS keys are stored in GitHub. The role can only be used by runs on this repository's `main` branch, and can only upload to the site bucket and refresh the CloudFront distribution.

### One-time setup

Create the hosting and the deploy role (the AWS account needs GitHub's OIDC identity provider, `token.actions.githubusercontent.com`):

```bash
aws cloudformation deploy --stack-name stock-portal-demo --template-file infra/stock-portal.yaml --region eu-west-1 --capabilities CAPABILITY_IAM
```

Then store the stack's `DeployRoleArn` output as the `AWS_DEPLOY_ROLE_ARN` secret on the repository.

The role trusts one repository, identified by the `GitHubSubjectPrefix` parameter. To deploy from a fork or a copy, read that repository's prefix with `gh api repos/OWNER/REPO/actions/oidc/customization/sub --jq .sub_claim_prefix` and pass it with `--parameter-overrides GitHubSubjectPrefix=...`.

### Deploying by hand

```bash
npm run deploy
```

The script reads the bucket and distribution from the stack outputs, so it needs AWS credentials for the account that owns the stack (set `AWS_PROFILE` if that is not your default).
