# Anthogram Map

## Summary

Anthogram maps use OpenStreetMap's standard raster tiles through the existing Leaflet component. No map API key is required.

## Changes

- Replaced CARTO Voyager tiles with `https://tile.openstreetmap.org/{z}/{x}/{y}.png`.
- Enabled visible OpenStreetMap attribution in the bottom-left, away from the fullscreen control.
- Set tile requests to send the page origin as their cross-origin referrer.
- Kept the existing country overlays, interaction filters, statistics, popups and zoom limits.

## Design Decisions

Tiles load directly in the browser using normal HTTP caching. There is no backend proxy, offline download or tile-prefetch feature. The basemap includes standard OpenStreetMap roads and place labels instead of CARTO's unlabelled background.

## Usage

Open an article or opinion's anthograms and show its map. OpenStreetMap attribution must remain visible, including fullscreen. In browser Network tools, confirm tile requests use `tile.openstreetmap.org`, include the site's origin in `Referer`, and honour server cache headers.

## Limitations

The public tile service is best-effort and has no availability guarantee. Follow the [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/); heavy traffic may require a dedicated provider or self-hosted tiles. No production deployment is included in this change.
