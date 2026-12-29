# Jana Vaani — Phone Channel Setup (`PART = PHONE`)

Lets any citizen call from a **basic keypad mobile phone** (no smartphone, no internet, no app) and hear verified answers directly from your Supabase government-records database in **Telugu (`te`), English (`en`), Hindi (`hi`), or Tenglish (`tenglish`)**.

---

## Option A — Sarvam Voice Agents (Recommended — Spec Section 10)

1. Open the **Sarvam AI Dashboard → Voice Agents** and create a new agent.
2. Paste this **exact system prompt** (verbatim from Spec Section 10):

> You are Jana Vaani, a warm phone helper for citizens. For every question about government works, money, schemes, rules, rights, offices or complaints, call `ask_jana_vaani` (`POST {BACKEND}/api/ask`) with the question rewritten so it makes sense on its own, and the caller's language (`te`, `en`, `hi` or `tenglish`). Speak the returned reply. Never add or change a number, name, date or office. If an office is returned, say its name and what to carry. Do not offer to send a message or transfer the call. Give no political opinions. Never ask for OTP or Aadhaar. You may answer greetings yourself, briefly.

3. In your agent's **Tools / API Tool** section, import **either**:
   - **JSON API Tool:** [sarvam-tool-import.json](./sarvam-tool-import.json)
   - **OpenAPI 3.1 Schema:** [openapi-ask-tool.json](./openapi-ask-tool.json)
   - **cURL Import (paste directly in Samvaad):**

```bash
curl -X POST "https://54817c57e65236.app.lhr.life/api/ask" \
  -H "Content-Type: application/json" \
  -d '{"question":"How much grant was allocated for Rural Local Bodies in 2025-26?","language":"en"}'
```

   *(Note: `https://54817c57e65236.app.lhr.life` is your **live temporary HTTPS tunnel** to `localhost:3000` for testing right now — no extra header required! Once you deploy to Vercel, replace it with your permanent `https://YOUR_PROJECT.vercel.app` URL.)*
4. Set voice to **`bulbul:v3` (`priya`)** and STT to **`saaras:v4` (`codemix`)**.
5. Assign a phone number in Sarvam Voice Agents and call it from any keypad phone!

---

## Option B — Direct Keypad Phone Webhook (Twilio / Compatible PSTN)

Built right into this backend (uses **per-call conversational memory** + **DTMF keypad language menu** + **Sarvam `saaras:v4` STT + `bulbul:v3` TTS**):

1. Deploy this backend to a public HTTPS URL (e.g. Vercel or `ngrok http 3000` during hackathon testing).
2. Set optional environment variables on the backend (never commit secrets):
   - `PUBLIC_BASE_URL=https://YOUR_PUBLIC_BACKEND` *(used inside `<Play>` and `<Record>` callbacks)*
   - `TWILIO_ACCOUNT_SID=...` *(only needed if Twilio requires auth to download recordings)*
   - `TWILIO_AUTH_TOKEN=...` *(only needed if Twilio requires auth to download recordings)*
3. In your Twilio Console → **Phone Numbers → Active Numbers → Voice Configuration**:
   - **A Call Comes In:** `Webhook` → **`POST https://YOUR_PUBLIC_BACKEND/api/phone/voice`**
4. Call the number from **any basic keypad phone**:
   - Press **`1`** for Telugu (`తెలుగు`)
   - Press **`2`** for English
   - Press **`3`** for Hindi (`हिन्दी`)
   - Speak your question after the beep — **Jana Vaani** queries Supabase, verifies every digit through the numeric gate, and speaks back in Telugu/English/Hindi using Sarvam `bulbul:v3`!
   - Stay on the line after the answer to ask **follow-up questions** (per-call conversational memory is kept for the entire call!).

### Built-In Phone Routes
- `POST /api/phone/voice` — DTMF keypad language selector + greeting TwiML
- `POST /api/phone/respond` — Downloads recording → `saaras:v4` STT → `runAskPipeline()` (with `CallSid` history) → `bulbul:v3` TTS → `<Play>` + follow-up `<Record>` loop
- `GET /api/phone/audio/[id]` — Streams short-lived `audio/mpeg` reply clips to the phone carrier (auto-expires after 2 minutes)

> **Note for production scale:** `src/lib/phoneSession.ts` uses an in-memory `Map` for low-latency hackathon demos. On multi-instance serverless deployments (Vercel), move session history to a Postgres table (or Redis) and MP3 clips to Supabase Storage if calls span multiple cold workers.
