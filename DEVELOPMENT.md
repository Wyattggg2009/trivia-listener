# Development checkpoint — 2026-12-07

## Baseline
Main commit `49a01a4ff9f4a583651b6294de4f046ae3dd76d6` added a Python/SQLite knowledge service. Existing speech recognition, recordings, earbud audio, built-in facts and online lookup are retained.

## Current development branch
`dev/browser-compatibility` adds explicit database availability, robust optional API requests with cancellation, and optional screen wake lock during listening. README explains static HTTPS hosting. Five new mocked API tests passed in a local Node 22 check of the new client and tests. Full repository suite, SQLite snapshot integrity, browser microphone and wake lock behavior, and real-device earbud playback have not been verified in this checkpoint.

## Next work
1. Run the full Node and Python test suites with the actual repository data and voice assets.
2. Verify browser-only operation on Chromebook with a permitted microphone, a consenting test speaker and earbuds.
3. Evaluate an entirely browser-side SQLite option or a free HTTPS backend for full database access without a local server. Do not imply that GitHub Pages itself runs Python.
4. Test latency and answer relevance, and preserve clear source attribution and recording consent.
5. Review the development branch before merging or publishing. Main has not been modified by this checkpoint.
