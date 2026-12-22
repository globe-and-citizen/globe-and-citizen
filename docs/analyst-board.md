# Analyst Board

## Summary

The authenticated `/profile/analyst-board` tool compares a subjective Beta distribution with an order-book-implied estimate for one Polymarket outcome. Tools and Services navigation expose the board.

## Changes

- Single-outcome selection by event/market URL or the shared Price Correlation search dialog. The dialog retains its event list and market cards, with a single "Use market" action for this board; correlation keeps its Market A/B controls. The URL, market and outcome fields follow the existing correlation form layout and shared input/button components. Market and outcome selectors share a compact row capped at 42rem, with more room for the market name; they stack on narrow screens.
- Three responsive panels: inputs, analyst distribution and Monte Carlo results, market distribution and live depth.
- Typed Beta math, immutable depth reducer, isolated feed lifecycle, and cancellable simulation worker.
- New backend contract: `GET /v1/polymarket/order-book?token_id=…`; the shared HTTP client unwraps its data envelope.
- Additive WebSocket transport connection callbacks and lifecycle-event subscription support.

## Design Decisions

Analyst concentration is `2 * 5000^s`, with certainty `s` in `[0,1]`; alpha is `mean * concentration`, beta is `(1-mean) * concentration`. Defaults: mean 50%, certainty 50%, K=3. Mean input supports 0–100%, with slider extremes also labeled as probabilities 0 and 1. Exact endpoints map to `1e-8` and `1 - 1e-8` for calculation so alpha and beta remain strictly positive. Interior values are preserved, including probabilities below 1% and above 99%; the number field accepts arbitrary decimal steps. Empty or out-of-range inputs are rejected. Tiny alpha/beta values use scientific notation instead of displaying a misleading zero.

Top K selects aggregated price levels per side, best-first. Zero selects no levels; Max includes every available level; finite K uses each side's available depth independently. Bid and ask prices are volume-weighted, then cross-weighted by opposite-side quantities to obtain the microprice. Effective spread subtracts the actual tick size with a `0.0001` floor. With `n_info=1`, concentration is `max(2*sqrt(mean*(1-mean))/effective_spread - 1, 0.001)`.

Max Bet is selected ask capital, Max Exit is selected bid capital, and Total Depth is their sum. They describe displayed liquidity rather than guaranteed execution. The market distribution is explicitly model-implied.

Exact statistics use regularized incomplete Beta calculations and inversion in log-odds space. Reference quantiles/CDFs in `beta.fixtures.json` were generated independently with SciPy; the tests cover uniform, boundary-singular and concentrated distributions. Boundary-singular chart endpoints are excluded from the finite interior density plot and identified in visible text. Intervals retain their probability mass.

The analyst simulation uses 10,000 seeded draws (42026) with a 200ms debounce. Each new input cancels the old worker and discards superseded responses. Exact chart statistics and sample estimates are labeled separately.

## Usage

1. Load an event or market URL, or use Open Search. Select its market and outcome.
2. Adjust point estimate and certainty. The analyst panel works even without a market feed.
3. Select K or Max. Included price levels are highlighted; the table initially shows the best 20 per side in a compact scroll area. Show all expands the table to its full height, with a visible row count and the collapse control above it.
4. Capture Snapshot freezes a full copy of the book, tick and timestamp. K continues to apply to that frozen book. Refresh Snapshot captures current synchronized data; Resume Live returns to the latest book.

Full WebSocket snapshots replace depth. Price changes update/remove levels, trades affect only trade metadata, and tick changes update tick metadata. Connection loss (including unanswered transport heartbeats), malformed updates and detected sequence gaps invalidate live results and trigger a fresh REST bootstrap and WebSocket subscription. Initial REST data is provisional until a full WebSocket book arrives. Rendering is throttled to four times per second. Selecting another outcome cancels old work and clears the snapshot; leaving the page closes the socket and worker.

## Limitations

Inputs and snapshots last only for the mounted page session. No account persistence, historical reconstruction, trading or joint-probability features are included. Empty, one-sided, crossed/locked or unsynchronized books cannot produce a market distribution. REST failures are retryable from the UI. The backend endpoint must be deployed before this frontend release.

## Verification

Run `npm test`, `npm run build`, and ESLint on the feature. Automated tests cover independent mathematical fixtures, weighted depth, feed recovery, outcome isolation, and frozen/live controls. Browser fixture checks cover actual ECharts rendering, the simulation worker, freeze/resume, Top K zero/Max, and mobile sizing. A subsequent read-only check through the local backend successfully loaded the Trump-before-2027 market and its real order book, including tick metadata. Automated recovery and snapshot checks use fixtures; they do not establish uninterrupted live-feed reliability.
