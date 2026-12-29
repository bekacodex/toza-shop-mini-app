# Changelog

## [0.2.0] - 2026-12-28
### Changed
- Reworked Admin Panel visuals to an Apple-inspired iOS Liquid Glass design.
- Added full-page interior background with translucent blurred glass surfaces.
- Unified glass styling across navigation, dashboard cards, tables, forms and business modules.
- Refined responsive mobile presentation and hover motion.
- Synchronized website and repository version to 0.2.0.


## [0.2.1] - 2026-12-29
### Changed
- Removed the photographic Admin Panel wallpaper and introduced an original ambient CSS background with stronger Liquid Glass layering.
- Improved light/dark text contrast and made the sidebar footer/help controls remain accessible.
- Added functional account and notification popovers.
- Split active/new orders from completed/cancelled order history.
- Removed focus-triggered data reloads and slowed the quiet background fallback while retaining realtime updates.
- Loaded product stock quantities for dashboard stock monitoring.
- Added storefront sorting and favourites-only filtering.


## [0.2.2] - 2026-12-29
### Changed
- Refined typography and glyph readability across the Admin Panel.
- Rebuilt the light theme with neutral cool-white surfaces and consistent dark text.
- Added a compact hover/focus expanding desktop icon rail and removed the intrusive scrollbar while retaining scroll.
- Added global search suggestions across orders, products, customers and categories, plus Ctrl/Cmd+K and Enter support.
- Added a seven-day revenue bar chart and an order-status donut chart to the dashboard.
- Removed the photographic wallpaper.


## [0.2.3] - 2026-12-29
### Fixed
- Normalized collapsed sidebar icon dimensions, alignment and vertical spacing.
- Prevented the expanded sidebar from overlapping the main workspace; content now shifts smoothly to the right.
- Improved native select/dropdown colors in dark and light themes, including order status controls.
### Changed
- Reduced excessive Liquid Glass blur and refined shadows/borders for sharper detail.
- Added subtle animated ambient light layers and smoother hover/active transitions.
- Respects reduced-motion accessibility preferences.


## [0.2.4] - 2026-12-29
### Fixed
- Fixed sidebar icon tiles and glyphs being squeezed/clipped in the narrow rail.
- Locked brand mark, workspace badge, nav SVGs and footer icons to stable dimensions and centered alignment.

## [0.2.5] - 2026-12-29
### Added
- Excel product template and bulk import.
- Expanded Admin orders query and resilient customer order history loading with Realtime updates.
- Authenticated Edge Function for Telegram notifications when an administrator changes an order status.
