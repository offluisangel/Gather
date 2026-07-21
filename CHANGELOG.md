# Changelog

## [1.0.0] — 2026-07-20

### Added
- Download photos and videos from Instagram posts, reels, and carousels
- Download media from stories and highlights
- Visual media picker for carousels with select-all support
- Toast notification system (loading, success, error)
- Service worker for extension icon click handling
- Support for Instagram's private API via cookie-based authentication

### Technical
- Chrome Extension Manifest V3
- No bundler, no dependencies — vanilla JS content scripts
- Injected UI overlays (no popup)
- Retry logic with timeout for API requests
