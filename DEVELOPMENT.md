# Development checkpoint — 2026-12-07

## Branch and baseline
Continue on `dev/browser-compatibility`, draft PR #1. Main baseline `49a01a4ff9f4a583651b6294de4f046ae3dd76d6` is unchanged.

## Implemented
- Browser fallback, optional screen wake lock and API cancellation.
- Conversational/reversed question variants, selected clue/yes-no recognition, alternate Wikipedia query, short-lived direct-answer cache, labelled source context and optional on-device AI.
- Original optional dry fourth-wall narrator mode.
- Browser SQLite engine: read-only compressed snapshot in a module worker, bounded requests, load/unload controls, FTS5, aliases, structured fact lookup, source attribution.
- Static build script packages pinned SQLite WASM locally; no runtime third-party AI or SQLite dependency. The CI workflow creates a downloadable artifact without deploying.
- JavaScript/Python regression tests and Chromium smoke script.

## Verified
GitHub Actions run 47855774939: Node 14/14, Python 4/4, snapshot integrity and static build passed. Snapshot has 100,000 topics and 5,623 facts, uncompressed 57,712,640 bytes. Chromium installation failed because ubuntu-latest resolved to Ubuntu 26.04, unsupported by the pinned Playwright. The runner is now pinned to Ubuntu 24.04. Check subsequent run for actual browser smoke status. An independent in-session JavaScript check passed 38/38 assertions, including mocked browser worker lifecycle and query cases.

## Remaining
- Confirm Chromium smoke test and artifact upload after runner fix.
- Measure browser database initialization, search latency and peak memory on a real Chromebook.
- Test physical microphone, earbud output, wake lock and permissions with consenting test participants.
- Improve difficult question coverage and relevance; never represent AI guesses or article excerpts as confirmed facts.
- Review PR before merging or deploying. Raw source is not the prepared static build; use the artifact with generated vendor runtime.
