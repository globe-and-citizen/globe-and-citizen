# News Processing Workflow

## Summary

The article workflow persists a Polymarket Prediction and an optional Hedge selection alongside the written analysis. Creation, editing, preview, and published-article views share the same structured market data and responsive presentation.

## Changes

- Requires a Prediction market selection and allows the Hedge to be omitted for solo-bet articles.
- Uses the shared market picker for event search, URL loading, market selection, and Yes/No outcomes.
- Persists market URLs, identifiers, questions, outcomes, token IDs, images, and normalized tag labels.
- Asks, once a Prediction market is picked, for the author's probability of the chosen outcome as an optional percentage (0 to 100, decimals allowed), stored as `prediction.probability` from 0 to 1. GC Trader reads it as p_pub to score the prediction. The published article shows it next to the position ("Yes · 65% likely"), and Edit Post keeps it while the Prediction market and outcome stay the same.
- Allows either Prediction or Hedge to be replaced from Edit Post.
- Shows responsive light-theme price-history charts automatically during creation and beside published Prediction and Hedge details.
- Routes chart data through the G&C backend and Layer8-aware fetch path; the SPA never calls Polymarket directly.
- Keeps title, slug, TLGP, Rules Analysis, Full Analysis, and cover-image behavior aligned between creation and editing.
- Enforces Rules Analysis limits of 650 words and 3000 characters.
- Keeps uploaded and Polymarket image choices available when selections change.
- Parses persisted workflow HTML into editable sections and recomposes the canonical structure on save.
- No database or schema changes were required for price charts.

## Design Decisions

Prediction and Hedge use the same structured market shape but remain separate domain fields. Stored CLOB token IDs are sufficient to generate charts automatically, so iframe markup and embed configuration are not persisted. The shared backend price-history proxy remains the only Polymarket data boundary for the SPA.

Charts use a white background, visible border, percentage y-axis, date x-axis, horizontal grid rows, and tooltips. Trading controls, live activity, and dark mode are intentionally excluded. Market details and charts sit side by side on tablet and desktop widths and stack on mobile.

## Usage

Create or edit an article and select a Prediction market. Add a Hedge market when the analysis needs one, or leave it empty for a solo bet. Price-history charts load automatically for the selected markets and appear with the published article. Choose the Prediction thumbnail or an uploaded image, complete the analysis sections, and save or publish normally.

## Limitations

- Legacy articles without structured market token IDs cannot show automatic charts.
- Price-history availability depends on the backend proxy and upstream Polymarket service.
- The workflow supports one required Prediction market and up to one optional Hedge market per article.
- Cover image uploads are limited to 2 MB.
- Articles published before the probability field have none; Edit Post does not ask for one.
- Legacy articles without workflow headings may require missing analysis sections before saving.

## Future Improvements

- Add authenticated browser coverage for market replacement and responsive chart layouts.
- Add configurable chart ranges if article readers need shorter time windows.
