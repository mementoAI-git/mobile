# Review notes (internal, not for publishing)

Last updated 2026-12-02. These are the questions and product issues found while writing these docs. The docs already avoid every claim listed here.

## Decided and done (2026-12-02)

- **Encryption wording:** web's Privacy page and onboarding now say "encrypted in transit and at rest", as the app and the Privacy policy do.
- **Pricing:** Pro is US$9.99 a month or US$94.99 a year in the App Store, on Polar and now on web (plan pages, upgrade prompts, savings badge rounded down to 20% like the app). Web's Pro list now matches the app's (no Supermemory line). Mobile's own fallback prices also moved from $79 to $94.99.
- **Voice:** Free gets 60 minutes a month, set in the API, web and app copy. Pro gets more time, with no monthly limit for now.
- **Deleted stories:**
  - They're kept for 14 days (API).
  - Web copy now says 14 days.
  - The app now says a story moves to Deleted, and offers Restore and Delete permanently for stories in Deleted.
- **Website:** the "Login with code" and "Already have a code? Log in" links are removed.

## Still open (needs a founder, legal or product decision)

1. **AI providers aren't disclosed.**
   - The code sends chat to Groq, DeepSeek, OpenRouter, Cerebras, SambaNova and NVIDIA.
   - The Privacy policy names only Gemini, ElevenLabs, Cloudflare and Supermemory.
   - The app's consent sheet says Gemini only.
2. **AI consent:**
   - Web never asks for it.
   - Neither app nor web lets people withdraw it; only email to support works.
   - Topics questions are written by AI before consent.
3. **Website claims:** "Your stories never leave Memento's systems" contradicts the Privacy policy. The SOC 2 Type II card appears only on the website.
4. **Website FAQ price:** it says "$95.90 a year… saves you 20%". Everywhere else is US$94.99.
5. **Website sign-up:** **Request access** (an invite-code form) still sits next to the Sign up buttons, although sign-up is open.
6. **Prompt reply counts are made up below 30:** any count of 30 or less shows as "30–39 people".
7. **Stories don't raise the Enrichment score.**
   - Only conversations add life areas.
   - A story counts only if a tag exactly matches an internal life-area key.
8. **Existing capsules** are still delivered on their date while the feature is paused. Recipient links last 7 days and work once.
9. **Store prices and listings:** the Google Play price and store listing status aren't in the code. Minimum OS versions in the docs (iOS 16.4, Android 7.0) are build defaults, so confirm them.

## Product bugs and app/web differences

- **Sharing into Memento** shows "+N more files" but attaches only the first item. iPhone can't share links in.
- **A story with a title but no text** is saved as a quick note, and the AI renames it.
- **Uploads:**
  - Camera video allows 2 minutes, but uploads are capped at 15 MB with no size check first.
  - The app shows only "Failed to upload attachment" when storage is full.
- **Recording in the editor** pauses silently when the app goes to the background.
- **Editing a story** shows its recordings as file chips instead of players.
- **Web's audience picker:**
  - Its hint says stories are visible to all connections by default (they're private).
  - It still uses the label "Beneficiaries:".
- **Web still mentions drafts:**
  - The capture card says "Moved to your story drafts".
  - On a phone, **Next** works without a title, then **Post now** fails.
- **Stories shared with someone:**
  - The person gets no notification.
  - The app has no place to read stories shared with you; web has People › person › Our Space.
- **Password rules differ.** The app needs 8+ characters, web needs 6+ with mixed character types, and the API checks only for 6+. The app's hint has a typo.
- **Reset-password code:** the app's resend button may send a registration code instead.
- **Log out of all devices:** the app keeps the current device signed in; web signs out every device.
- **About me limit:** 600 characters in the app, 500 on web.
- **Export:** works in the app, but web shows "Coming soon...".
- **Capsule wording is still live** in onboarding, Activities and Guardian Lens, although capsules are paused.
- **Unreachable code:** the onboarding beneficiary step, the web welcome modal, Deep Dive, Guardian Lens, Daily Ritual and the call summary card are built but can't be reached.
- **Milestones aren't stored,** so they can lock again. The Reflections count includes drafts and deleted items.
- **Different names on app and web:**
  - Strength words: Getting started / Medium / Strong in the app; Building / Growing / Strong and Weak / Medium / Strong on web.
  - Statistics tiles: "Stories" / "Reflections" in the app, "Memories saved" / "Reflections replied" on web.
- **"View Insight"** opens different tabs depending on where you tap it.
- **The end-call sheet** shows "Recording" even when recording is off.
- **Streaks and shuffles** reset at midnight UTC, not local midnight.
- **The Face ID / Touch ID button wording** shows on Android.
- **Server typo:** "Invite has exipred".
- **Mobile `AGENTS.md` is out of date** on two points: the Future Messenger milestone (the app hides it) and a chat header speaker button (there isn't one).
