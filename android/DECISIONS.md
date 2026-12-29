# DECISIONS.md

1. `API_BASE_URL` is configured as a single `BuildConfig.API_BASE_URL` string in `app/build.gradle.kts` (default `""` for mock mode) so switching to a live backend requires changing one line without adding extra UI controls outside section 9.
2. In mock mode (`API_BASE_URL` blank), Example C returns the fixed `out_of_scope` sentence in the currently selected language (`te`, `en`, `hi`, or `tenglish`) with `lastUpdated = "2026-12-29T12:00:00Z"`, matching Example A and B.
3. In mock mode, tapping the mic still requests `RECORD_AUDIO` and records AAC/MP4 (max 25 s) to verify Android recording, then asks the user to type or set `API_BASE_URL` because `/api/transcribe` requires the backend.
4. `AudioRecorder` uses AAC-LC at 44.1 kHz, 64 kbps mono in an `.mp4` container (~200 KB for 25 s, well below the 4 MB upload limit).
5. `Amount` values use Indian digit grouping (`₹5,00,000`) via explicit integer formatting so output is identical across device locales without performing any arithmetic.
6. HTTP 502 or network failure on `/api/speak` keeps the text reply visible and silently skips audio playback as required by section 9.
7. Non-`null` `shareText` opens `ACTION_VIEW` with `https://wa.me/?text=` plus UTF-8 URL-encoded text (`+` replaced with `%20`).
8. If `office.phone` is non-null, the Call button opens `Intent.ACTION_DIAL` (no `CALL_PHONE` permission required, keeping manifest permissions strictly `INTERNET` and `RECORD_AUDIO`).
9. Telugu, Hindi, and Tenglish labels for cards ("Planned", "Spent", "Balance", "Last checked", "Voice reply") stay in plain English/matching section 9 spec so labels remain unambiguous and match the shared screen specification.
10. When `lastUpdated` is null before the first response or `/api/health` call, the footer displays `Records last updated: —`.
