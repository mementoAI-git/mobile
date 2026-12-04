import { describe, expect, test } from 'bun:test';

import {
  OPENAI_TASK_SLOW_ANSWER_MS,
  reportOpenAiCall,
  type OpenAiCallSentry,
  type OpenAiCallSummary,
} from './openai-call-telemetry';
import { VOICE_CALL_SPAN } from './voice-telemetry';

function fakeSentry() {
  const spans: Array<{ options: Record<string, any>; endedAt?: number; status?: unknown }> = [];
  const measurements: Record<string, { value: number; unit: string }> = {};
  const messages: Array<{ message: string; context: any }> = [];
  const sentry: OpenAiCallSentry = {
    startInactiveSpan(options) {
      const record: (typeof spans)[number] = { options };
      spans.push(record);
      return {
        end: (endTime?: number) => {
          record.endedAt = endTime;
        },
        setStatus: (status: unknown) => {
          record.status = status;
          return undefined as never;
        },
      } as never;
    },
    setMeasurement(name, value, unit) {
      measurements[name] = { value, unit: String(unit) };
    },
    captureMessage(message, context) {
      messages.push({ message, context });
      return 'event-id';
    },
  };
  return { sentry, spans, measurements, messages };
}

function summary(overrides: Partial<OpenAiCallSummary> = {}): OpenAiCallSummary {
  return {
    type: 'summary',
    endedBy: 'app',
    reason: 'close_requested',
    connected: true,
    durationMs: 60_000,
    userTurns: 3,
    aiTurns: 3,
    userChars: 90,
    aiChars: 120,
    replyAfterMs: [400, 600],
    tools: ['type_text'],
    reconnects: 0,
    tasks: [],
    providerErrors: [],
    ...overrides,
  };
}

const waitedTask = {
  delegationId: 'd1',
  tools: ['press_button', 'type_text'],
  answeredAfterMs: 1_500,
  spokeAfterMs: 20_800,
  hostSpokeFirst: true,
};

describe('reportOpenAiCall', () => {
  test('sends one voice.call transaction covering the call', () => {
    const { sentry, spans, measurements } = fakeSentry();

    reportOpenAiCall(summary({ tasks: [waitedTask] }), { endedAt: 100_000, platform: 'ios', voice: 'halo' }, sentry);

    expect(spans).toHaveLength(1);
    expect(spans[0].options).toMatchObject({
      name: VOICE_CALL_SPAN,
      op: 'voice.call',
      startTime: 40_000,
      forceTransaction: true,
      attributes: {
        'voice.provider': 'openai',
        'voice.outcome': 'completed',
        'voice.ended_by': 'app',
        'voice.end_reason': 'close_requested',
        'voice.platform': 'ios',
        'voice.voice': 'halo',
      },
    });
    expect(spans[0].endedAt).toBe(100_000);
    expect(measurements.voice_tasks).toEqual({ value: 1, unit: 'none' });
    expect(measurements.voice_tasks_waited).toEqual({ value: 1, unit: 'none' });
    expect(measurements.voice_task_spoke_after_max).toEqual({ value: 20_800, unit: 'millisecond' });
    expect(measurements.voice_reply_max).toEqual({ value: 600, unit: 'millisecond' });
  });

  test('raises an issue for a task whose answer waited for the host', () => {
    const { sentry, messages } = fakeSentry();

    reportOpenAiCall(summary({ tasks: [waitedTask] }), { endedAt: 100_000, platform: 'ios' }, sentry);

    expect(messages).toHaveLength(1);
    expect(messages[0].message).toBe('Voice task answer waited for the host');
    expect(messages[0].context).toMatchObject({
      level: 'warning',
      tags: { voice_provider: 'openai', voice_task_tools: 'press_button,type_text' },
      extra: waitedTask,
    });
  });

  test('also counts a slow answer as waited, but not a quick one', () => {
    const { sentry, messages } = fakeSentry();
    const quick = { ...waitedTask, delegationId: 'd2', hostSpokeFirst: false, spokeAfterMs: 400 };
    const slow = {
      ...waitedTask,
      delegationId: 'd3',
      hostSpokeFirst: false,
      spokeAfterMs: OPENAI_TASK_SLOW_ANSWER_MS,
    };

    reportOpenAiCall(summary({ tasks: [quick, slow] }), { endedAt: 100_000, platform: 'ios' }, sentry);

    expect(messages.map((m) => m.context.extra.delegationId)).toEqual(['d3']);
  });

  test('raises one issue per provider error code', () => {
    const { sentry, messages, measurements } = fakeSentry();

    reportOpenAiCall(
      summary({ providerErrors: ['missing_required_parameter', 'missing_required_parameter', 'other'] }),
      { endedAt: 100_000, platform: 'ios' },
      sentry,
    );

    expect(measurements.voice_provider_errors).toEqual({ value: 3, unit: 'none' });
    expect(messages.map((m) => m.message)).toEqual([
      'GPT-Live error: missing_required_parameter',
      'GPT-Live error: other',
    ]);
    expect(messages[0].context).toMatchObject({ level: 'warning', extra: { count: 2 } });
  });

  test('marks a call that never connected as failed', () => {
    const { sentry, spans } = fakeSentry();

    reportOpenAiCall(
      summary({ connected: false, durationMs: null, endedBy: 'provider', reason: 'failed' }),
      { endedAt: 100_000, platform: 'ios' },
      sentry,
    );

    expect(spans[0].options.startTime).toBe(100_000);
    expect(spans[0].options.attributes['voice.outcome']).toBe('failed');
    expect(spans[0].status).toEqual({ code: 2, message: 'failed' });
  });

  test('never throws when Sentry does', () => {
    const sentry = {
      startInactiveSpan() {
        throw new Error('no sentry');
      },
    } as unknown as OpenAiCallSentry;

    expect(() => reportOpenAiCall(summary(), { endedAt: 1, platform: 'ios' }, sentry)).not.toThrow();
  });
});
