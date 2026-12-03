# OpenAI GPT-Live voice over WebRTC: design

**Date:** 2026-11-28
**Status:** Draft for approval
**Repos:** api, mobile, web

## Why

Memento wants OpenAI's voice model available alongside Gemini Live, mostly for paid users later. The first step is to hear how it performs with Memento's prompt, memory and tools, on the app and web, using the best transport each platform offers. Every staging user gets it. Production stays on Gemini Live until a blind test and the privacy update say otherwise.

Voice priorities stay as agreed: most natural first, never slower than today's Live calls, then cost (p50 under 1 s and p95 under 2 s to first word; interruption p95 under 300 ms).

## Goals

- Staging voice calls on the app (iOS and Android) and web run on OpenAI GPT-Live (`gpt-live-1.1`) over WebRTC.
- The server owns the session: it builds the prompt, context and tools, creates the session with the real key, attaches to the call, runs server tools, saves turns, records voice minutes and enforces call limits.
- Production keeps Gemini Live with no behaviour change. Switching staging back to Gemini is one environment variable.
- Builds that don't know OpenAI keep working on staging, using Gemini.

## Non-goals

- Choosing OpenAI or Gemini per plan (paid vs free). That comes after the blind test.
- Voice picker parity. Staging uses one OpenAI voice from configuration.
- Moving Gemini to WebRTC or LiveKit.
- Warm start (pre-opened calls) for OpenAI. GPT-Live bills from session creation, so it waits for evidence it's needed.

## Anti-goals

- Slower first word or worse interruptions than Gemini Live on the same device. That means the test failed, not that it shipped.
- Any production user reaching OpenAI before the privacy policy, Play Data safety and Apple privacy labels name OpenAI.
- The OpenAI API key reaching a device or browser.
- Voice turns lost because only the client saved them.

## Approaches considered

1. **WebRTC direct to OpenAI, server attached to the call (chosen).** The app and web connect to OpenAI over WebRTC. Our server creates the session and joins it on OpenAI's server-side connection. This is OpenAI's recommended setup, gives WebRTC echo cancellation and loss handling, and keeps the key and tools on the server. Costs: new native dependency on mobile (store builds), and call recording moves to OpenAI's stored recording.
2. **WebSocket direct to OpenAI.** Smallest change and over-the-air, but keeps today's echo and network problems, so it doesn't test the best setup.
3. **LiveKit for both providers.** One transport for Gemini and OpenAI, but a new paid or self-hosted server and an extra hop. Deferred until OpenAI over WebRTC has been measured.

GPT-Live was chosen over classic Realtime (`gpt-realtime-2.1`): flat $0.05 per active minute against per-token billing that grows with call length, server-created sessions, a server attach connection, and a downloadable stereo recording. Realtime stays the fallback if GPT-Live is weaker on interruptions or naturalness. The server work is close enough that switching is cheap.

## Decisions

### Choosing the provider (API)

- `VOICE_PROVIDER_DEFAULT` already exists in config and is unused. It becomes the switch: `gemini` (default, production) or `openai` (staging).
- New builds send the capability `openai_live` on `GET /ai/ephemeral-token`. The server picks OpenAI only when the switch says `openai` **and** the client sent `openai_live`. Connection (person) calls stay on Gemini.
- When OpenAI is picked, `GET /ai/ephemeral-token` still runs everything it does today (allowance, call ticket, call limit, context build and Redis cache) but returns no Gemini token. It returns `provider: 'openai'`, the tool lists, call-time fields, `greetingInstruction`, and a short-lived signed `session_ticket` naming the user, memory, capabilities and call ticket. Clients keep prefetching it as today.

### Starting the call (API)

New endpoint `POST /ai/voice/openai/sessions` with `{sdp, session_ticket}`, behind the same `requireFeature('ai.live_ephemeral_token')` and voice allowance checks.

The server:
1. Verifies the ticket and reloads the cached voice context.
2. Posts to `https://api.openai.com/v1/live/sessions` with the project key: `session` (`model`, `instructions`, `input` with the greeting as a developer message, `audio.output.voice`, `delegation`, `store`) and `transport: {type: 'webrtc', sdp}`.
3. Returns `{sdp: transport.sdp, session_id}` to the client (HTTP 201 from OpenAI carries both).
4. Attaches to `wss://api.openai.com/v1/live/sessions/{session_id}/attach` and keeps that connection for the call (see Server attach).

Session settings:
- `model`: `OPENAI_LIVE_MODEL`, default `gpt-live-1.1`.
- `instructions`: today's `buildVoiceSystemInstruction` output. Must fit 16,384 tokens; trim memory notes and recent transcript first if not.
- `input`: the greeting instruction as a developer message, plus recent conversation lines (text only, up to 8,192 tokens and 128 messages).
- `audio.output.voice`: `OPENAI_LIVE_VOICE`, default `marin`.
- `store`: true when the host has call recording on (the app's `recordConversations`, sent in the ticket), otherwise false.
- `delegation`: Responses delegation with our function tools, using `OPENAI_LIVE_DELEGATE_MODEL`. Tool declarations are converted from today's Gemini `functionDeclarations` into JSON Schema `{type: 'function', name, description, parameters}`, one converter shared by every tool family.

### Server attach (API)

- One attach connection per live call, held by the API process that created the session. The session ID and owner are recorded in Redis with the call's expiry. If the API restarts, a startup task re-attaches to sessions still open. Re-attach replays the last 3 seconds; dedupe by `event_id`.
- **Tool calls:** function calls (`response.output_item.done` items of type `function_call`, inside `response.event`) reach both the device and the server. Each side runs only its own tools and ignores the rest:
  - Server: `search_memories` and every server tool, through the existing `searchMemoriesForVoice` and `runVoiceServerTool` (which already dedupes by `call_id`). The result goes back as `response.item.create` (`function_call_output`) then `response.create`. Some server tools return effects the app must apply (refresh lists, open a story). The server cannot write to the device's data channel, so the device needs another way to get them. My proposal: the device, seeing a server-tool call on its data channel, fetches the stored result by `call_id` from `POST /ai/voice/tools/:name` (which already returns the first result for a repeated `call_id`) and applies its effects without sending an output. **Builder to confirm** (see Open items).
  - Device: `end_call`, `set_microphone`, `open_screen`, `scroll`, `go_back`, `press_button`, `look_at_screen`, `type_text`. The device sends their outputs on its data channel.
- **Turns:** the server builds turns from `session.input_transcript.delta` and `session.output_transcript.delta`. There is no turn-complete event, so a turn closes when the speaker changes or after a pause of `VOICE_TURN_GAP_MS` (default 1,200 ms) by `end_ms`. Turns are saved with the existing `voice/turns.ts` logic, so the client no longer posts `/ai/voice/turns` for OpenAI calls.
- **Minutes:** `session.usage.updated` and `session.closed` carry `usage.seconds`. The server records them with `recordVoiceCallSeconds`, which makes minutes authoritative for OpenAI calls.
- **Call limit:** when `call_seconds_left` applies, the server sends the ending-soon and time-up prompts with `session.instructions.append`, then `session.close` after the goodbye. The client still shows the timer.
- **Call end:** on `session.closed`, the server runs today's call-end work (`VoiceCall` record, duration, transcript cleanup). The client's `POST /ai/voice/calls/:id/end` stays as an idempotent backup.
- **Recording:** when `store` was true, after `session.closed` the server downloads `GET /v1/live/sessions/{id}/content` (stereo WAV, host left, Memento right), stores it as the call recording through the same path as `POST /ai/voice/calls/:id/recording`, and drops it if the host turned recording off.

### Calls, minutes, failures and the end of a call (my calls, for the owner to check)

- **One call, one id.** The client's own call id (`sessionIdRef` today) stays the call's identity: `session_id` on `Memory` and `VoiceCall`, `voice_session_id` on `Message`, and `:id` in `/ai/voice/calls/:id/*`. The client puts it in the `GET /ai/ephemeral-token` request, and the server signs it into the `session_ticket`. Redis maps each OpenAI `session_id` to that call id. After a lost connection, the new OpenAI session continues the same call: turn numbering carries on, and the call stays one `VoiceCall`, one transcript and one Story.
- **Recording across reconnects.** Each OpenAI session's WAV is downloaded and they are joined in order into one recording for the call before it is stored.
- **Minutes stay wall-clock**, as for Gemini, so the free allowance, call limit and client timer agree. The server calls `recordVoiceCallSeconds` with the call's start time on attach, about once a minute while attached, and on `session.closed`. OpenAI's `usage.seconds` is logged per call for cost tracking only. Clients send no usage check-ins (they don't today either).
- **Ending-soon and time-up prompts fire from the server clock** (`call_seconds_left` from the ticket), not from OpenAI's usage events.
- **No fallback to Gemini.** If an OpenAI session can't be created (outage, quota, bad offer) or a reconnect fails, the call ends with a friendly message ("Voice is having trouble right now. Please try again in a moment.") and the failure is logged with its cause. Fallback would blur the comparison this test exists for. Revisit before any production use.
- **End of call.** The client shows its end-of-call screen immediately from the captions it already has. The recording toast reads "Your call will appear in Stories shortly." The Stories and conversation lists refetch when the server finishes, with the client polling `GET` on the call for up to 2 minutes. No new push path.

### Mobile

- Add `react-native-webrtc` and its Expo config plugin. This needs new store builds, proven on the simulator and devices first.
- Split today's Gemini code in `use-voice-mode.ts` behind a provider session interface: connect, send mute, send tool output, close, and a stream of neutral effects (audio state, user and assistant transcript deltas, tool calls, closed with reason). The existing Gemini code becomes the first implementation with no behaviour change; the contract test moves to that implementation's file.
- The OpenAI implementation: `RTCPeerConnection` with the mic track, a data channel `oai-events`, offer to `POST /ai/voice/openai/sessions`, apply the answer. Remote audio plays through WebRTC.
- For OpenAI calls the app does not start `VoiceAudioEngine`, the echo gate, the native call recorder, hybrid end or the self-interrupt guard. WebRTC's own audio processing replaces them. Mute uses `session.input_audio.mute` / `unmute`.
- Captions come from the transcript deltas on the data channel. Device tools run through the existing handlers.
- **Lost connection:** a GPT-Live session cannot resume. On `connection_lost`, the app starts a new session through the same two calls with the same call ticket; the server puts the call's recent turns in `input`.
- Background audio and the call notification behave as today; check iOS audio session and Android foreground service with WebRTC on devices.

### Web

- Same interface in `use-live-api`: Gemini stays as is; the OpenAI implementation uses the browser's `RTCPeerConnection` and data channel with the same server calls.
- For OpenAI calls, web stops posting transcripts to `/memories/add-message` (the server saves turns) and skips `BrowserCallRecorder` (the server stores OpenAI's recording).

### Configuration (staging only to start)

| Variable | Value on staging |
|---|---|
| `VOICE_PROVIDER_DEFAULT` | `openai` |
| `OPENAI_API_KEY` | set by the owner in the staging `.env` |
| `OPENAI_LIVE_MODEL` | `gpt-live-1.1` |
| `OPENAI_LIVE_VOICE` | `marin` |
| `OPENAI_LIVE_DELEGATE_MODEL` | chosen in the plan from OpenAI's current list |

Production gets none of these until the blind test and privacy update.

## Testing and gates

- API: unit tests for provider choice, ticket signing, tool declaration conversion, turn building from deltas, minutes and call-limit handling, and recording storage. OpenAI calls mocked.
- Clients: the provider interface keeps today's Gemini tests passing unchanged; new tests for the OpenAI effects mapping.
- Devices: iPhone, an Android phone and the iPad on staging. Measure first-word latency, interruption time, false interruptions per 10 minutes on speaker, tool calls, saved turns, minutes and recording.
- Gate for any production use: the blind test against Gemini Live on the same scripts, the latency targets above, and the privacy update.

## Privacy

OpenAI becomes a processor of voice audio, transcripts and tool context. With `store: true`, OpenAI keeps the call recording for 30 days. Zero Data Retention would disable that recording. The privacy policy, Play Data safety and Apple labels must name OpenAI before production.

## Open items for the builder

- Whether function calls reach the device, the server or both on WebRTC; the dedupe rule above assumes both.
- How server-tool effects reach the device (tool output text, a client-side read of the result, or a client relay).
- How GPT-Live handles barge-in: whether it trims its reply itself as Realtime does, and whether any event signals it.
- GA or preview status, session duration limit, concurrency limits, and training-data terms.
- Exact delegate model name and its cost.
- Whether `instructions` plus `input` fit the current voice prompt without trimming.
