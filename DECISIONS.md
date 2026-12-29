# Decisions

- `API_BASE_URL` reads `import.meta.env.VITE_API_BASE_URL` and defaults to `""` so the app starts in mock mode with no API key in the client.
- The local greeting message is omitted from the `history` array (last 6 messages) sent to `POST /api/ask`.
- In mock mode (`API_BASE_URL` empty), tapping the mic shows an inline notice asking the user to type instead of returning fake transcription text.
- `lastUpdated` is shown verbatim from the API (`2026-12-29T12:00:00Z` in mock mode) in the footer to avoid timezone mismatch.
- `metadata.json` adds `"microphone"` to `requestFramePermissions` to allow voice recording inside the preview frame.
- On narrow mobile viewports, the 4 language buttons use a 2x2 grid (`sm:grid-cols-4` on wider screens) so every label stays single-line at `18px` with `>= 48px` height.
- Screen element labels (`Planned`, `Spent`, `Balance`, `Last checked`, `DEMO DATA`, `Send`, `Voice reply`, footer text) use the exact wording from PRD Section 9.
- Notice: `/src/janaVaani.ts` stays a helper module imported by the single React page in `/src/App.tsx`.
