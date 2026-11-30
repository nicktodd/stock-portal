# Stock Portal: instructions for Copilot

Stock Portal is a small stock price dashboard built with Angular 22. It is a demo: every price and volume is randomly generated in the browser and there is no backend. The site is static, hosted on S3 behind CloudFront, and merging to `main` deploys it automatically.

## Build, test and run

Use Node 22 and npm. Install dependencies with `npm ci --ignore-scripts`, the same way the workflows do.

| Task | Command |
| --- | --- |
| Run the unit tests once | `npm test -- --watch=false` |
| Production build | `npm run build` |
| Check formatting | `npx prettier --check "src/**/*.{ts,html,css}"` |
| Fix formatting | `npx prettier --write "src/**/*.{ts,html,css}"` |
| Dev server at http://localhost:4200 | `npm start` |

Before you finish a change, all three of these must pass: the tests, the production build (no errors and no budget warnings), and the formatting check. The "Build and test" check on pull requests runs the tests and the build.

Always pass `--watch=false` to the tests. Without it they wait for file changes and never exit.

Never run `npm run deploy`. Deploys happen from GitHub Actions when a pull request merges to `main`.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/app/market-data.ts` | `MarketData` service: a seeded year of generated history plus a live tick every two seconds |
| `src/app/stock-view.ts` | Range definitions and the pure functions that turn stock history into what the page shows |
| `src/app/app.ts`, `app.html`, `app.css` | The dashboard page and its layout |
| `src/app/charts/` | Line chart, bar chart and sparkline, drawn as SVG, plus shared scale helpers in `chart-utils.ts` |
| `src/app/stock-tile.ts`, `watchlist.ts`, `delta.ts` | Summary tiles, the watchlist table and the up/down change label |
| `src/app/format.ts` | Every number and date format used on the page |
| `src/styles.css` | Colour tokens for light and dark mode, and shared card and chart styles |
| `src/app/app.spec.ts` | Unit tests |

## Angular conventions

- Standalone components only. No NgModules.
- Every component sets `changeDetection: ChangeDetectionStrategy.OnPush`.
- The app runs without zone.js, so the view only updates when a signal changes. Hold all state in signals: `signal`, `computed`, `input`, `input.required`, `output`, `viewChild`. Do not use the `@Input`, `@Output` or `@ViewChild` decorators, and do not use RxJS for component state.
- Templates use built-in control flow (`@if`, `@for` with `track`), not `*ngIf` or `*ngFor`. Bind with `[class.name]` and `[style.name]`, not `ngClass` or `ngStyle`.
- Names follow the current Angular style guide: `stock-tile.ts` exports `StockTile` with the selector `app-stock-tile`. No `.component` or `.service` suffixes.
- Small components keep their template and styles inline. The page (`app.ts`) uses separate `app.html` and `app.css` files.
- Members used by a template are `protected readonly`. Inputs and outputs are `readonly`. Everything else is `private`.
- TypeScript is strict. Do not use `any`. Prefer `readonly` arrays and properties for data passed between components.
- Start each component, service and exported function with a short comment saying what it is for, in plain English.
- Do not add npm dependencies unless the issue asks for one.

## Data and formatting

- `MarketData` is the only source of stock data. History comes from a fixed seed, so it is identical on every load, and only today's price moves on each tick. Keep it deterministic: the tests rely on that.
- Work out what the page shows in `stock-view.ts` or in `computed` signals in `app.ts`, not in templates.
- The range filter and the selected stock drive the whole page. Anything new that shows figures must follow both, so the numbers on the page always agree.
- Format every number and date with the helpers in `format.ts`, and add a helper there when you need a new format. Prices are US dollars. Dates put the day first (`12 Nov 2026`).
- The data is simulated. Keep the "Simulated data" label and the footer note, and do not call real market data services unless the issue asks.

## Charts and colour

- Charts are hand-drawn SVG components in `src/app/charts/`. Extend them rather than adding a chart library.
- Use the colour tokens in `src/styles.css` (`--ink`, `--surface`, `--grid`, `--series-1` to `--series-6`, `--up`, `--down` and so on). Never hard-code a colour in a component. A new token needs a light value and a dark value, and the dark value is declared in two places in `styles.css`: the `prefers-color-scheme` block and the `[data-theme='dark']` block.
- Each stock keeps one colour everywhere (`stock.color`). Do not assign colours by position or rank. There are six series colours; do not invent more.
- Text uses the ink tokens, never a series colour. Show the direction of a change with the `app-delta` component, which pairs an arrow and a sign with the colour.
- One y axis per chart. To compare measures on different scales, use two charts or index them to a common base, as the relative performance chart does.
- Lines are 2px. Bars are at most 24px wide with a 2px gap. Gridlines are solid and 1px. A chart with two or more series shows a legend.
- Every chart has a hover tooltip, and the same readout from the keyboard (arrow keys while focused). Keep both working when you change a chart, and make sure any figure a chart shows can also be read in the watchlist table.

## Accessibility and layout

- Anything clickable is a `<button>`. Toggles set `aria-pressed`. Charts set an `aria-label` that says what they show. Keep the visible `:focus-visible` outlines.
- The page must work from 375px wide up to desktop, in light and dark mode. Breakpoints are in `app.css`.

## Tests

- Tests are Vitest specs (`*.spec.ts`) next to the code they cover, run through `ng test`. `describe`, `it` and `expect` are globals.
- Add or update tests with every change in behaviour. Test pure logic directly, as the `market data` and `niceTicks` tests do. Test components through `TestBed`, and `await fixture.whenStable()` before reading the DOM.
- Charts measure their own width, which is 0 in the test environment, so they render no SVG there. Test chart maths through the pure functions instead.

## Pull requests

- Keep the change focused on the issue. Do not reformat or refactor unrelated code.
- Do not change `infra/`, `scripts/deploy.sh` or `.github/workflows/` unless the issue is about them.
- Update `README.md` when you add something its "What it shows" list or its file table should mention.
- In the pull request description, say what changed and how you tested it, and include a screenshot of any visible change.
