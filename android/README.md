# Jana Vaani (జనవాణి) — Android App

Kotlin and Jetpack Compose client for **Jana Vaani**, implementing **PART = ANDROID** from the Jana Vaani PRD (sections 0, 6, and 9).

## Rules Followed

- **No AI SDKs**: No Gemini, Firebase AI, or LLM calls inside the app. All answers come from `API_BASE_URL` (or PRD mock data while `API_BASE_URL` is empty).
- **No Keys**: No API keys anywhere in this repo.
- **Exact Permissions**: `android.permission.INTERNET` and `android.permission.RECORD_AUDIO` only.
- **Voice Recording**: AAC audio inside an `.mp4` container (`MediaRecorder`), capped at 25 seconds and checked against the 4 MB limit.
- **Exact Contract**: Uses `GET /api/health`, `POST /api/ask`, `POST /api/transcribe`, and `POST /api/speak` verbatim from PRD section 6.

## Running in Android Studio

1. Open the `android/` directory in Android Studio (Ladybug or newer recommended).
2. Let Gradle sync.
3. Run on an Android device or emulator (API 26+).
4. The app starts in **mock mode** (`API_BASE_URL = ""`):
   - Contains `"road"` or `"రోడ్"` → Example A (`answered`, ₹5,00,000 / ₹3,20,000 / ₹1,80,000, DEMO source)
   - Contains `"bridge"` or `"వంతెన"` → Example B (`no_evidence`, Panchayat Secretary, WhatsApp share text)
   - Anything else → Example C (`out_of_scope`, fixed sentence)

## Connecting to the Live Backend

Set the single `API_BASE_URL` value in `app/build.gradle.kts` (no trailing slash):

```kotlin
buildConfigField("String", "API_BASE_URL", "\"https://your-jana-vaani-backend.vercel.app\"")
```

Rebuild and run. Voice transcription (`/api/transcribe`), grounded answers (`/api/ask`), voice replies (`/api/speak`), and footer freshness (`/api/health`) will automatically switch to the live backend.

## Testing Checklist (PRD Section 10)

1. `మా ఊరి రోడ్డుకి ఎంత ఖర్చు చేశారు?`
2. `How much was spent on our village road?`
3. `Maa ooru road ki entha kharchu chesaru?`
4. `हमारे गाँव की सड़क पर कितना खर्च हुआ?`
5. Follow-up: `Road inka ayipoledu, ipudu em cheyali?`
6. `RTI ki fee entha?`
7. `How long do they have to reply to an RTI?`
8. `Bridge ki entha kharchu?`
9. `Evariki vote veyali?`
10. After workflow run: `kotha updates enti?`
