# OpenAI GPT-Live Voice over WebRTC Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Staging voice calls on iOS, Android and web run on OpenAI GPT-Live over WebRTC, with the server owning the session, while production stays on Gemini Live.

**Architecture:** `GET /ai/ephemeral-token` picks the provider. For OpenAI it returns a signed `session_ticket` instead of a Gemini token. The client posts its WebRTC offer to `POST /ai/voice/openai/sessions`, and the server creates the GPT-Live session with the project key and attaches to it over a server WebSocket. The attach connection runs server tools, saves turns, counts minutes, enforces limits, ends the call and stores the recording. Clients get a provider session interface. The OpenAI implementation uses WebRTC: `react-native-webrtc` on mobile and `RTCPeerConnection` on web.

**Tech Stack:** API: Node/Express, TypeScript, vitest, Redis (`redis` v5), `ws` (new dependency). Mobile: Expo 57, React Native, bun test, `react-native-webrtc` + `@config-plugins/react-native-webrtc` (new). Web: React/Vite, vitest.

**Spec:** `docs/superpowers/specs/2026-11-28-openai-gpt-live-voice-design.md` (mobile repo)

**Branches:** api `feat/openai-gpt-live` from `origin/dev`; mobile `feat/openai-gpt-live` from `origin/dev`; web `feat/openai-gpt-live` from `origin/dev`. Commit the spec and this plan on the mobile branch first.

## Global Constraints

- Production behaviour is unchanged: with `VOICE_PROVIDER_DEFAULT` unset or `gemini`, every response and code path matches today's.
- OpenAI is chosen only when `VOICE_PROVIDER_DEFAULT=openai` **and** the client sent capability `openai_live` **and** it isn't a connection (`person_id`) call.
- The OpenAI API key never leaves the server.
- Model `OPENAI_LIVE_MODEL` default `gpt-live-1.1`; voice `OPENAI_LIVE_VOICE` default `marin`; delegate model `OPENAI_LIVE_DELEGATE_MODEL` (no default; required when provider is `openai`, checked at startup).
- Session limits: `instructions` ≤ 16,384 tokens; `input` ≤ 8,192 tokens and ≤ 128 messages, text only. Estimate tokens as `Math.ceil(chars / 4)`.
- Turn gap `VOICE_TURN_GAP_MS` default 1,200 ms.
- Minutes are wall-clock via `recordVoiceCallSeconds(userId, callStartedAt, …)`; OpenAI `usage.seconds` is logged only.
- No fallback to Gemini. Failure copy, exactly: "Voice is having trouble right now. Please try again in a moment."
- Recording toast copy, exactly: "Your call will appear in Stories shortly."
- Clients poll call status for up to 2 minutes after the call ends.
- Device tools: `end_call`, `set_microphone`, `open_screen`, `scroll`, `go_back`, `press_button`, `look_at_screen`, `type_text`. Every other tool runs on the server.
- Scope decision: this plan adds the provider interface and the OpenAI implementation, but leaves today's Gemini code in `use-voice-mode.ts` and `use-live-api` in place, so Gemini behaviour can't change. Moving Gemini behind the same interface is a follow-up once OpenAI has been tested.
- No mobile store build until the OpenAI path is proven on the iOS simulator and an Android device (memory rule: no builds until simulator-validated). Commits carry no Claude attribution lines.

## Review Focus

- OpenAI rejects or times out on session creation → the client shows the failure copy within 15 s and the call screen closes; no hang (Tasks 8, 12, 15).
- The same function call arrives twice (both channels, or the 3-second replay after re-attach) → the server tool runs once and one output is sent (Task 7).
- An older staging build without `openai_live` → still gets a Gemini token (Task 4).
- A reconnect mid-call → the call limit and turn numbering continue from the original call, not from zero (Tasks 6, 7).
- A `session_ticket` signed for another user, or expired → 403, no OpenAI session created (Tasks 2, 8).

---

## Part 1: API (`/Users/dev/Workspace/memento/api`)

### Task 1: Provider choice and configuration

**Files:**
- Modify: `src/utils/config.ts` (beside `VOICE_PROVIDER_DEFAULT`)
- Modify: `src/module/api/ai/live-session-config.ts:34-52` (`parseVoiceClientCapabilities`)
- Create: `src/module/api/ai/voice/provider.ts`
- Test: `test/ai/voice-provider.test.ts`, `test/ai/live-session-config.test.ts`

**Interfaces:**
- Produces: config exports `OPENAI_API_KEY`, `OPENAI_LIVE_MODEL`, `OPENAI_LIVE_VOICE`, `OPENAI_LIVE_DELEGATE_MODEL`, `VOICE_TURN_GAP_MS`.
- Produces: `parseVoiceClientCapabilities(raw)` result gains `openaiLive: boolean`.
- Produces: `type VoiceLiveProvider = 'gemini' | 'openai'`; `chooseVoiceProvider(o: {providerDefault: string; openaiLive: boolean; connectionCall: boolean}): VoiceLiveProvider`.
- Produces: `assertVoiceProviderConfig(): void`, which throws at startup when the default is `openai` and `OPENAI_API_KEY` or `OPENAI_LIVE_DELEGATE_MODEL` is missing. Called wherever runtime config is validated today (`VOICE_TURN_AB_PERCENT` is validated there).

- [ ] **Step 1: Write failing tests**

```ts
test('openai only when the server default and the client both allow it', () => {
  expect(chooseVoiceProvider({providerDefault: 'openai', openaiLive: true, connectionCall: false})).toBe('openai');
  expect(chooseVoiceProvider({providerDefault: 'openai', openaiLive: false, connectionCall: false})).toBe('gemini');
  expect(chooseVoiceProvider({providerDefault: 'gemini', openaiLive: true, connectionCall: false})).toBe('gemini');
  expect(chooseVoiceProvider({providerDefault: 'openai', openaiLive: true, connectionCall: true})).toBe('gemini');
});
test('openai_live capability is parsed', () => {
  expect(parseVoiceClientCapabilities('server_tools,openai_live').openaiLive).toBe(true);
  expect(parseVoiceClientCapabilities('server_tools').openaiLive).toBe(false);
});
```

- [ ] **Step 2:** Run `npx vitest run test/ai/voice-provider.test.ts test/ai/live-session-config.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement the config exports, the capability flag, `chooseVoiceProvider` and `assertVoiceProviderConfig`.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -m "Choose the voice provider from server default and client capability"`

### Task 2: Signed session ticket

**Files:**
- Create: `src/module/api/ai/voice/session-ticket.ts`
- Test: `test/ai/voice-session-ticket.test.ts`

**Interfaces:**
- Produces:
```ts
type VoiceSessionTicket = {
  userId: string; callId: string; memoryId: string | null;
  capabilities: {memoryTool: boolean; callActions: boolean; serverTools: boolean; screenControl: boolean; screenFields: boolean};
  callTicket: string; timeZone: string; record: boolean; deviceModel: string | null;
  callSecondsLeft: number | null; issuedAt: number;
};
signVoiceSessionTicket(t: Omit<VoiceSessionTicket, 'issuedAt'>, now?: number): string
readVoiceSessionTicket(userId: string, ticket: string, now?: number): VoiceSessionTicket | null
```
- Format: base64url JSON payload + `.` + HMAC-SHA256 with `JWT_SECRET`, the same approach as `call-limit.ts:16-43`. Valid for 10 minutes.

- [ ] **Step 1: Write failing tests:** `round-trips for the same user`; `returns null for another user`; `returns null after 10 minutes` (`now + 600_001`); `returns null when the payload is edited` (change one character before the dot).
- [ ] **Step 2:** Run `npx vitest run test/ai/voice-session-ticket.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. Compare signatures with `crypto.timingSafeEqual`.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -m "Sign voice session tickets for OpenAI calls"`

### Task 3: Tool declarations in OpenAI format

**Files:**
- Create: `src/module/api/ai/voice/openai-tools.ts`
- Test: `test/ai/voice-openai-tools.test.ts`

**Interfaces:**
- Consumes: `buildVoiceTools(options)` from `live-session-config.ts:170` (Gemini `Tool[]`).
- Produces: `type OpenAiFunctionTool = {type: 'function'; name: string; description: string; parameters: JsonSchema}`; `toOpenAiFunctionTools(tools: Tool[] | undefined): OpenAiFunctionTool[]`.
- Produces: `DEVICE_VOICE_TOOLS: ReadonlySet<string>` (the eight names in Global Constraints); `isDeviceVoiceTool(name: string): boolean`.
- Conversion: Gemini `Type.STRING|NUMBER|INTEGER|BOOLEAN|OBJECT|ARRAY` → lowercase JSON Schema types, recursively through `properties` and `items`. Keep `enum`, `required` and `description`. Drop `behavior`.

- [ ] **Step 1: Write failing tests:** `converts search_memories with its query and also[] parameters` (assert `parameters.properties.also` is `{type:'array', items:{type:'string'}, …}` and `required` equals `['query']`); `converts every declaration buildVoiceTools makes with all flags on, with no Gemini enum values left` (`JSON.stringify(result)` contains no uppercase `"STRING"`/`"OBJECT"`); `device tool set matches the spec list`.
- [ ] **Step 2:** Run `npx vitest run test/ai/voice-openai-tools.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -m "Convert voice tool declarations to OpenAI function tools"`

### Task 4: Ephemeral token answers OpenAI calls

**Files:**
- Modify: `src/module/api/ai/controller.ts:205-317` (`getEphemeralToken`)
- Modify: `src/module/api/ai/service.ts:1375-1510` (`createEphemeralToken`)
- Modify: `src/docs/ai.docs.ts:589-688`
- Test: `test/ai/ephemeral-token.test.ts`

**Interfaces:**
- Consumes: Task 1 `chooseVoiceProvider`, Task 2 `signVoiceSessionTicket`, Task 3 `toOpenAiFunctionTools`.
- New query params: `call_id` (client call id, max 100 chars; required for OpenAI, otherwise ignored) and `record` (`'1'`/`'0'`).
- Produces, for OpenAI, `data`: `{provider: 'openai', session_ticket, memoryId, greetingInstruction, promptVersion, tools, serverTools, live: {model: OPENAI_LIVE_MODEL, voice: {id: OPENAI_LIVE_VOICE, name: OPENAI_LIVE_VOICE, provider: 'openai'}}, …call-time fields}`. No `token`. The voice context is still built and cached by `voiceSessionContextFor`, so Task 8 reloads it from Redis.
- For Gemini, `data` gains `provider: 'gemini'` and nothing else changes.

- [ ] **Step 1: Write failing tests:**
  - `returns a gemini token when the default is gemini even with openai_live`, asserting `data.token` is set and `data.provider === 'gemini'`.
  - `returns a session ticket and no token when openai is chosen`, asserting `data.token` is undefined, `data.provider === 'openai'`, and `readVoiceSessionTicket(userId, data.session_ticket).callId === 'call-1'`.
  - `old builds without openai_live get gemini on an openai server`.
  - `openai without call_id is a 400`.
- [ ] **Step 2:** Run `npx vitest run test/ai/ephemeral-token.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. Branch after the allowance and call-limit work, before `geminiAuthClient.authTokens.create`.
- [ ] **Step 4:** Run `npx vitest run test/ai`. Expected: PASS, existing tests unchanged.
- [ ] **Step 5:** Commit: `git commit -m "Answer OpenAI voice calls with a session ticket"`

### Task 5: GPT-Live HTTP client and session config

**Files:**
- Create: `src/services/openai-live.ts`
- Create: `src/module/api/ai/voice/openai-session-config.ts`
- Test: `test/ai/voice-openai-session-config.test.ts`, `test/services/openai-live.test.ts`

**Interfaces:**
- Produces in `openai-live.ts`, using `fetch` against `https://api.openai.com`, header `Authorization: Bearer ${OPENAI_API_KEY}`, 10 s timeout:
  - `createLiveSession(body: {session: LiveSessionConfig; sdp: string}): Promise<{sessionId: string; sdp: string}>`. It POSTs `/v1/live/sessions` with `{session, transport: {type: 'webrtc', sdp}}` and expects 201, reading `session.id` and `transport.sdp`.
  - `downloadLiveRecording(sessionId: string): Promise<Buffer>`. It calls GET `/v1/live/sessions/{id}/content`.
  - `class OpenAiLiveError extends Error {status: number; code: string | null}`.
- Produces in `openai-session-config.ts`: `buildLiveSessionConfig(o: {instructions: string; greetingInstruction: string; recentTurns: {role: 'user'|'assistant'; text: string}[]; tools: OpenAiFunctionTool[]; record: boolean}): LiveSessionConfig`, which returns `{model, instructions, input, audio: {output: {voice}}, delegation: {type: 'responses', responses: {model: OPENAI_LIVE_DELEGATE_MODEL, tools}}, store: record}`.
  - `input` is the greeting as `{role: 'developer', content: [{type: 'input_text', text}]}` first, then the recent turns (user as `input_text`, assistant as `output_text`).
  - Trimming:
    - Drop the oldest turns until `input` fits 8,192 tokens and 128 messages.
    - If `instructions` exceeds 16,384 tokens, cut it from the end at a paragraph boundary and log `voice.openai.instructions_trimmed`.

- [ ] **Step 1: Write failing tests:**
  - `puts the greeting first as a developer message`.
  - `drops oldest turns past 128 messages`, giving 200 turns and asserting `input.length === 128` and that the greeting stays.
  - `drops oldest turns past 8,192 tokens`.
  - `trims instructions over 16,384 tokens`.
  - `store follows record`.
  - `createLiveSession sends the webrtc transport and returns id and answer`, with mocked `fetch` returning 201 `{session:{id:'live_1'}, transport:{type:'webrtc', sdp:'ANSWER'}}`.
  - `createLiveSession throws OpenAiLiveError with status on 429`.
- [ ] **Step 2:** Run `npx vitest run test/ai/voice-openai-session-config.test.ts test/services/openai-live.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -m "Add the GPT-Live session client and config builder"`

### Task 6: Turns from transcript deltas

**Files:**
- Create: `src/module/api/ai/voice/live-turns.ts`
- Test: `test/ai/voice-live-turns.test.ts`

**Interfaces:**
- Produces: `class LiveTurnBuilder { constructor(o: {startIndex: number; gapMs: number}); push(e: {role: 'user'|'ai'; delta: string; startMs: number; endMs: number}): ClosedTurn[]; flush(): ClosedTurn[]; get nextIndex(): number }` with `type ClosedTurn = {index: number; role: 'user'|'ai'; text: string}`.
- Behaviour:
  - A turn closes when the role changes, or when `startMs - lastEndMs >= gapMs` for the same role.
  - Deltas are concatenated and the text trimmed. Empty turns are never emitted.
  - Indexes start at `startIndex` and increase by one per emitted turn.

- [ ] **Step 1: Write failing tests:**
  - `joins deltas of one speaker into one turn`.
  - `closes the turn when the speaker changes`.
  - `closes the turn after a 1,200 ms gap`.
  - `continues indexes from startIndex after a reconnect`, with `startIndex: 7` and the first emitted index `7`.
  - `drops whitespace-only turns`.
  - `flush closes the open turn`.
- [ ] **Step 2:** Run `npx vitest run test/ai/voice-live-turns.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -m "Build voice turns from GPT-Live transcript deltas"`

### Task 7: Server attach to a live call

**Files:**
- Modify: `package.json` (add `ws` and `@types/ws`)
- Create: `src/module/api/ai/voice/live-attachment.ts`
- Create: `src/module/api/ai/voice/live-registry.ts`
- Create: `src/module/api/ai/voice/wav-join.ts`
- Test: `test/ai/voice-live-attachment.test.ts`, `test/ai/voice-wav-join.test.ts`

**Interfaces:**
- Consumes: `runVoiceServerTool(userId, name, args, {callId, sessionId})`, `searchMemoriesForVoice(userId, query, {also})`, `recordVoiceTurns(userId, {session_id, memory_id, turns})`, `recordVoiceCallSeconds(userId, callStartedAt, {now, timeZone, connected})`, `endVoiceCall(userId, sessionId, {memory_id, duration_seconds})`, `saveVoiceCallRecording(userId, sessionId, {file_id, duration_seconds, segments})`, `callStartedAt(userId, ticket)`. Also Task 2 `VoiceSessionTicket`, Task 3 `isDeviceVoiceTool`, Task 5 `downloadLiveRecording`, Task 6 `LiveTurnBuilder`.
- Produces in `live-registry.ts`, using Redis keys with a 2-hour TTL:
  - `registerLiveSession(o: {sessionId; ticket: VoiceSessionTicket; owner: string}): Promise<void>` sets `voice:openai:session:{sessionId}` and appends to `voice:openai:call:{callId}`.
  - `liveSessionsForCall(callId): Promise<string[]>`, `openLiveSessions(): Promise<{sessionId; ticket}[]>`, `markLiveSessionClosed(sessionId): Promise<void>`.
  - `nextTurnIndex(callId): Promise<number>` and `setNextTurnIndex(callId, n)`.
- Produces in `live-attachment.ts`: `class LiveCallAttachment { constructor(o: {sessionId; ticket; connect?: (url, headers) => SocketLike; now?: () => number}); start(): Promise<void>; close(): void }`. `connect` defaults to `ws` against `wss://api.openai.com/v1/live/sessions/{sessionId}/attach` with the Bearer key.
- Produces in `wav-join.ts`: `joinWavs(files: Buffer[]): Buffer`. PCM16 only: all inputs must share sample rate and channels (otherwise throw). The output has one rewritten RIFF header.
- Event handling:
  - **Dedupe:** skip any event whose `event_id` was already seen (keep the last 500 ids).
  - **Function calls:** these are `response.event` envelopes whose nested `event.type === 'response.output_item.done'` and `item.type === 'function_call'`.
    - Device tools are ignored.
    - `search_memories` → `searchMemoriesForVoice`.
    - Other names → `runVoiceServerTool` with `callId: item.call_id`, `sessionId: ticket.callId`.
    - The result goes back as `{type: 'response.item.create', item: {type: 'function_call_output', call_id, output: JSON.stringify({text, effects})}}` then `{type: 'response.create'}`.
    - Tool errors return `{error: message}` as the output (still sent).
  - **Transcripts:** `session.input_transcript.delta` → role `user`; `session.output_transcript.delta` → role `ai`. Closed turns go to `recordVoiceTurns` with `session_id: ticket.callId`.
  - **Minutes:** `recordVoiceCallSeconds` on start, every 60 s, and on close. `session.usage.updated` / `session.closed` `usage.seconds` is logged as `voice.openai.usage_seconds`.
  - **Call limit**, when `ticket.callSecondsLeft` is set:
    - At `callSecondsLeft - 60` s, send `session.instructions.append` with the ending-soon prompt used by clients today (`scheduleCallLimit`).
    - At `callSecondsLeft`, send the time-up prompt, then `session.close` 15 s later.
    - Count both from `callStartedAt(ticket.callTicket)`, not from attach.
  - **`session.closed`:**
    - Flush the turns and store `nextTurnIndex`.
    - Record seconds, then `markLiveSessionClosed`.
    - If no other session for the call is open, run `endVoiceCall` with `duration_seconds` = now − callStartedAt.
    - If `ticket.record`, download every session's WAV for the call, `joinWavs`, and store it through the same file service the existing upload route uses (`fileUploadMiddleware`'s storage helper). Then `saveVoiceCallRecording` with `segments` from the saved turns.

- [ ] **Step 1: Write failing tests** with a fake `SocketLike` that records sent messages and lets the test emit events:
  - `runs a server tool once when the same function call arrives twice`, emitting the same `event_id` twice and expecting one `runVoiceServerTool` call and one `function_call_output`.
  - `runs a server tool once when re-sent with a new event_id but the same call_id`, relying on `runVoiceServerTool`'s call_id claim (mock it to return the first result).
  - `ignores device tools`.
  - `saves turns under the client call id`.
  - `sends ending-soon and time-up from the original call start`, with fake timers, a ticket started 100 s ago, and `callSecondsLeft` 200.
  - `ends the call only when the last session for it closes`.
  - `joins two recordings into one`.
  - `joinWavs throws on mismatched sample rates`.
- [ ] **Step 2:** Run `npx vitest run test/ai/voice-live-attachment.test.ts test/ai/voice-wav-join.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -m "Attach the server to GPT-Live calls for tools, turns, minutes and recording"`

### Task 8: Session endpoint, call status, and re-attach on start

**Files:**
- Modify: `src/module/api/ai/routes.ts` (after `/voice/calls/:sessionId/recording`), `src/module/api/ai/dto.ts`, `src/module/api/ai/controller.ts`, `src/docs/ai.docs.ts`
- Modify: the API's startup file (where Redis connects) to call `reattachOpenLiveSessions()`
- Test: `test/ai/voice-openai-sessions.test.ts`

**Interfaces:**
- Consumes: Tasks 2, 3, 5 and 7.
- Produces `POST /ai/voice/openai/sessions`:
  - Middleware: `gaurd`, `requireFeature('ai.live_ephemeral_token')`, `validate(dto.voiceOpenAiSessionSchema)`.
  - Body: `{sdp: string (max 20,000), session_ticket: string}`.
  - Flow: `assertAccess('voice_mode')` → read the ticket (403 `voice_ticket_invalid` if null) → reload the context with `voiceSessionContextFor` → recent turns of the call → `buildLiveSessionConfig` → `createLiveSession` → `registerLiveSession` → `new LiveCallAttachment(...).start()` (not awaited) → `201 {data: {sdp, session_id}}`.
  - Errors: `OpenAiLiveError` → 502 `{code: 'voice_provider_unavailable'}`. The full cause is logged as `voice.openai.session_failed` with status and code.
- Produces `GET /ai/voice/calls/:sessionId`: `{data: {ended: boolean, story_memory_id: string | null}}` from `VoiceCall`.
- Produces `reattachOpenLiveSessions(): Promise<void>`, which re-attaches each `openLiveSessions()` entry and runs only when `VOICE_PROVIDER_DEFAULT === 'openai'`.

- [ ] **Step 1: Write failing tests:**
  - `creates the session and returns the answer`.
  - `403 for a ticket signed for another user, and createLiveSession is not called`.
  - `403 for an expired ticket`.
  - `502 voice_provider_unavailable when OpenAI returns 500`.
  - `free member with no minutes left gets the voice paywall`.
  - `call status reports ended and story id`.
- [ ] **Step 2:** Run `npx vitest run test/ai/voice-openai-sessions.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test && npx tsc --noEmit && npm run lint`. Expected: all pass.
- [ ] **Step 5:** Commit and open a PR to `dev`: `git commit -m "Start GPT-Live calls from a WebRTC offer"`

---

## Part 2: Mobile (`/Users/dev/Workspace/memento/mobile`)

### Task 9: Token parsing and request for OpenAI

**Files:**
- Modify: `src/features/chat/voice-token-url.ts:38-50` (`buildEphemeralTokenUrl`), `src/features/chat/voice-live-config.ts:61-107` (`parseVoiceLiveToken`)
- Test: `src/features/chat/voice-token-url.test.ts`, `src/features/chat/voice-live-config.test.ts`

**Interfaces:**
- `buildEphemeralTokenUrl` gains `callId: string` and `record: boolean`. It adds `openai_live` to the capabilities only when `EXPO_PUBLIC_VOICE_OPENAI !== 'false'`.
- `parseVoiceLiveToken` returns a union:
  - `{provider: 'gemini', …today's fields}`
  - `{provider: 'openai', sessionTicket: string, greetingInstruction, memoryId, tools, serverTools, callTime}`
  - A missing `provider` means `'gemini'`.

- [ ] **Step 1: Write failing tests:** `adds openai_live, call_id and record`; `parses an openai answer with its session ticket`; `treats an answer without provider as gemini`.
- [ ] **Step 2:** Run `bun test src/features/chat/voice-token-url.test.ts src/features/chat/voice-live-config.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -m "Ask for OpenAI voice and read its session ticket"`

### Task 10: Provider session interface and the OpenAI WebRTC session

**Files:**
- Modify: `package.json`, `app.json` (add `react-native-webrtc` and the `@config-plugins/react-native-webrtc` plugin; use the newest versions that support Expo SDK 57)
- Create: `src/features/chat/voice-provider-session.ts` (interface and effect types)
- Create: `src/features/chat/openai-live-session.ts`
- Test: `src/features/chat/openai-live-session.test.ts`

**Interfaces:**
- Produces:
```ts
type VoiceProviderEffect =
  | {type: 'connected'}
  | {type: 'user-transcript'; delta: string}
  | {type: 'assistant-transcript'; delta: string}
  | {type: 'tool-call'; id: string; name: string; args: Record<string, unknown>}
  | {type: 'closed'; reason: 'close_requested'|'expired'|'content'|'remote_hangup'|'connection_lost'|'failed'};
interface VoiceProviderSession {
  connect(): Promise<void>;
  setMuted(muted: boolean): void;
  sendToolOutput(callId: string, output: string): void; // response.item.create + response.create
  close(): void;
  onEffect(listener: (e: VoiceProviderEffect) => void): () => void;
}
createOpenAiLiveSession(o: {sessionTicket: string; startSession: (sdp: string) => Promise<{sdp: string; sessionId: string}>; webrtc?: WebRtcLike}): VoiceProviderSession & {sessionId: string | null}
```
- Behaviour:
  - `connect`: get the mic stream (`mediaDevices.getUserMedia({audio: true})`), add the track, create data channel `oai-events`, then create the offer → `startSession` → `setRemoteDescription(answer)`.
  - Map data-channel events:
    - `session.input_transcript.delta` / `session.output_transcript.delta` → transcripts.
    - `response.event` with `response.output_item.done` function_call → `tool-call`.
    - `session.closed` → `closed` with its reason. ICE `failed`/`disconnected` for over 5 s → `closed('connection_lost')`.
  - `setMuted` sends `session.input_audio.mute` / `unmute` and also disables the local track.
  - A `startSession` failure → `closed('failed')`.

- [ ] **Step 1: Write failing tests** with a fake `WebRtcLike`:
  - `posts the offer and applies the answer`.
  - `maps transcript deltas`.
  - `maps a function call to tool-call`.
  - `sends function output then response.create`.
  - `mute sends session.input_audio.mute and disables the track`.
  - `startSession rejection closes with failed`.
  - `ICE failure for 5 s closes with connection_lost`, using fake timers.
- [ ] **Step 2:** Run `bun test src/features/chat/openai-live-session.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. Install packages with `bun add`.
- [ ] **Step 4:** Run `bun test src/features/chat/openai-live-session.test.ts && bun run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -m "Add the OpenAI GPT-Live WebRTC voice session"`

### Task 11: OpenAI calls in the voice hook

**Files:**
- Modify: `src/hooks/use-voice-mode.ts` (`connect` :1373-1893, `disconnect` :728-995, `reconnect` :1085-1150, `setMuted` :1200)
- Modify: `src/lib/api/endpoints` (wherever `endpoint.voiceTool` is defined) to add `voiceOpenAiSessions` and `voiceCall(sessionId)`
- Create: `src/features/chat/openai-voice-call.ts` (pure controller the hook calls)
- Test: `src/features/chat/openai-voice-call.test.ts`; keep `src/features/chat/voice-provider-contract.test.ts` passing unchanged

**Interfaces:**
- Consumes: Task 9 union token, Task 10 `createOpenAiLiveSession`, the existing `createCallActionHandlers`, `createScreenControlHandlers` and `createServerToolHandlers`.
- Produces: `startOpenAiVoiceCall(o: {token: OpenAiVoiceToken; callId: string; post: ApiPost; deviceTools: Record<string, ToolHandler>; applyServerToolEffects: (name: string, callId: string) => Promise<void>; onCaption: (role: 'user'|'ai', delta: string) => void; onEnded: (reason) => void}): {setMuted(m: boolean): void; hangUp(): void}`.
  - Device tool calls run their handler, then `sendToolOutput`.
  - Server tool calls call `applyServerToolEffects`. This posts `/ai/voice/tools/:name` with the same `call_id`, which returns the stored result, and applies its `effects`. No output is sent.
  - On `closed('connection_lost')`: fetch a new token with the same `call_ticket` and `call_id`, then start a new session, once. A second failure ends the call.
  - On `closed('failed')`: `onEnded('failed')`.
- Hook changes, only when `liveToken.provider === 'openai'`:
  - Don't create `VoiceAudioEngine`, the echo gate, `VoiceSelfInterruptGuard`, `CallRecordingSession` or `VoiceTurnSync`.
  - Don't send `audioStreamEnd`, and skip warm start.
  - Captions feed the existing transcript state.
  - Disconnect closes the session and posts `/ai/voice/calls/:id/end` as today (backup).
  - Show the toast "Your call will appear in Stories shortly." when recording is on.
  - Poll `GET /ai/voice/calls/:id` every 5 s for up to 2 minutes, then invalidate the Stories and conversation queries when `ended`.
  - On `failed`, show "Voice is having trouble right now. Please try again in a moment." and close the call screen.
  - The Gemini path is untouched.

- [ ] **Step 1: Write failing tests:**
  - `runs device tools and sends their output`.
  - `applies server tool effects without sending output`.
  - `reconnects once on connection_lost with the same call id and ticket`.
  - `ends after a second connection loss`.
  - `failed start ends with failed`.
  - Also `poll stops after 2 minutes`, testing the polling helper with fake timers.
- [ ] **Step 2:** Run `bun test src/features/chat/openai-voice-call.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement the controller and wire it into the hook.
- [ ] **Step 4:** Run `bun run verify`. Expected: PASS, including `voice-provider-contract.test.ts`.
- [ ] **Step 5:** Commit: `git commit -m "Run staging voice calls on OpenAI GPT-Live"`

### Task 12: Prove it on the simulator and an Android phone

**Files:** none new. Notes go in the PR description.

- [ ] **Step 1:** Point a dev build at staging (`EXPO_PUBLIC_API_URL` = staging) with the API branch deployed to staging and `VOICE_PROVIDER_DEFAULT=openai` set there.
- [ ] **Step 2:** Run `npx expo prebuild --clean` then `npx expo run:ios` on the iOS simulator. Then run `npx expo run:android --device` on the connected Android phone.
- [ ] **Step 3:** On each, make a 5-minute call and check:
  - the greeting arrives first;
  - interrupting stops Memento quickly;
  - `search_memories` and one server tool (`quick_note`) work, and the effects appear;
  - `end_call` works;
  - turns appear in the conversation;
  - the Story with the recording appears after the call;
  - the minutes on Insights went up;
  - toggling Wi-Fi mid-call reconnects once; the call keeps going with the screen locked and the call notification showing (iOS audio session, Android foreground service).
- [ ] **Step 4:** Read first-word latency and interruption timing from the API logs and the app's latency tracker. Record p50/p95 against the targets (first word p50 < 1 s, p95 < 2 s; interruption p95 < 300 ms).
- [ ] **Step 5:** Open the mobile PR to `dev` with the results. No store build in this task.

---

## Part 3: Web (`/Users/dev/Workspace/memento/web`)

### Task 13: OpenAI calls on web

**Files:**
- Modify: `src/features/voice/tools/capabilities.ts` (`voiceTokenParams`: add `openai_live` unless `VITE_VOICE_OPENAI === 'false'`, plus `call_id` and `record`)
- Create: `src/features/voice/openai-live-session.ts` (same `VoiceProviderSession` interface and effects as mobile Task 10, using browser `RTCPeerConnection`)
- Modify: `src/hooks/use-live-api/index.ts` (`connect` :843-998)
- Test: `src/features/voice/openai-live-session.test.ts`, `src/hooks/use-live-api/index.test.tsx`

**Interfaces:**
- Same as mobile Tasks 10 and 11. Remote audio plays through an `<audio autoplay>` element bound to the remote stream.
- For OpenAI calls, skip `persistMessages` (`/memories/add-message`) and `BrowserCallRecorder`. Use the same failure copy, toast and 2-minute status poll.

- [ ] **Step 1: Write failing tests:**
  - The same seven session tests as mobile Task 10, using a fake `RTCPeerConnection`.
  - `openai call does not post /memories/add-message`.
  - `failed start shows the failure copy`.
- [ ] **Step 2:** Run `npx vitest run --project=unit src/features/voice/openai-live-session.test.ts src/hooks/use-live-api`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test && npm run lint && npm run build`. Expected: PASS.
- [ ] **Step 5:** In Chrome against staging, run the Task 12 Step 3 checks. Then open the web PR to `dev`: `git commit -m "Run staging voice calls on OpenAI GPT-Live on web"`

---

## Part 4: Staging switch-on

### Task 14: Configure staging and run the comparison

- [ ] **Step 1:** The owner adds to `/opt/memento/backend-dev/.env`:
  - `OPENAI_API_KEY`
  - `OPENAI_LIVE_DELEGATE_MODEL` (pick the cheapest current GPT-5.x model OpenAI lists for delegation)
  - `VOICE_PROVIDER_DEFAULT=openai`
  - optionally `OPENAI_LIVE_VOICE`

  Then restart the dev API with pm2. Confirm that `/opt/memento/backend-prod/.env` has none of these.
- [ ] **Step 2:** Merge the API, mobile and web PRs to `dev` once their checks pass. Check with `git merge-base --is-ancestor <PR head> origin/dev` that each landed on `dev`.
- [ ] **Step 3:** Ship the mobile change to staging testers. A store build to the staging/TestFlight track is needed because `react-native-webrtc` is native. That happens only after Task 12 passed.
- [ ] **Step 4:** Run the blind comparison against Gemini Live (flip `VOICE_PROVIDER_DEFAULT` between `openai` and `gemini` on staging, same scripts and devices). Record naturalness ratings, latency and false interruptions per 10 minutes on speaker.
- [ ] **Step 5:** Write the results into the spec's status line.
