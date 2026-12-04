import type * as SentryModule from '@sentry/react-native';

import type { OpenAiCallLogEvent } from './openai-voice-call';
import type { TaskReport } from './openai-task-timeline';
import { VOICE_CALL_SPAN } from './voice-telemetry';

/**
 * Sends an OpenAI GPT-Live call to Sentry: one `voice.call` transaction with
 * the call's numbers, an issue for each delegated task whose answer waited
 * (Memento said it was on it, then stayed quiet until the host spoke), and an
 * issue for each kind of error GPT-Live sent back.
 *
 * No transcript text is sent.
 */

export type OpenAiCallSummary = Extract<OpenAiCallLogEvent, { type: 'summary' }>;

export type OpenAiCallSentry = Pick<
  typeof SentryModule,
  'startInactiveSpan' | 'setMeasurement' | 'captureMessage'
>;

/** A task answer Memento took this long to speak counts as waited, host or not. */
export const OPENAI_TASK_SLOW_ANSWER_MS = 8_000;

/** Sentry's SPAN_STATUS_ERROR. */
const SPAN_STATUS_ERROR = 2;

export function taskWaited(task: TaskReport): boolean {
  return task.hostSpokeFirst || (task.spokeAfterMs ?? 0) >= OPENAI_TASK_SLOW_ANSWER_MS;
}

export function reportOpenAiCall(
  summary: OpenAiCallSummary,
  call: { endedAt: number; platform: string; voice?: string },
  sentry: OpenAiCallSentry = loadSentry(),
): void {
  try {
    send(summary, call, sentry);
  } catch {
    // Telemetry must never break hanging up.
  }
}

function send(
  summary: OpenAiCallSummary,
  call: { endedAt: number; platform: string; voice?: string },
  sentry: OpenAiCallSentry,
): void {
  const failed = !summary.connected;
  const waited = summary.tasks.filter(taskWaited);
  const root = sentry.startInactiveSpan({
    name: VOICE_CALL_SPAN,
    op: 'voice.call',
    startTime: call.endedAt - (summary.durationMs ?? 0),
    parentSpan: null,
    forceTransaction: true,
    attributes: {
      'voice.provider': 'openai',
      'voice.outcome': failed ? 'failed' : 'completed',
      'voice.ended_by': summary.endedBy,
      'voice.end_reason': summary.reason,
      'voice.platform': call.platform,
      ...(call.voice ? { 'voice.voice': call.voice } : {}),
    },
  });

  const measure = (name: string, value: number | undefined, unit: 'millisecond' | 'none') => {
    if (value !== undefined && Number.isFinite(value)) sentry.setMeasurement(name, value, unit, root);
  };
  const max = (values: number[]) => (values.length ? Math.max(...values) : undefined);
  measure('voice_duration', summary.durationMs ?? undefined, 'millisecond');
  measure('voice_replies', summary.replyAfterMs.length, 'none');
  measure('voice_reply_max', max(summary.replyAfterMs), 'millisecond');
  measure('voice_tool_calls', summary.tools.length, 'none');
  measure('voice_reconnects', summary.reconnects, 'none');
  measure('voice_tasks', summary.tasks.length, 'none');
  measure('voice_tasks_waited', waited.length, 'none');
  measure(
    'voice_task_spoke_after_max',
    max(summary.tasks.flatMap((task) => (task.spokeAfterMs === null ? [] : [task.spokeAfterMs]))),
    'millisecond',
  );
  measure('voice_provider_errors', summary.providerErrors.length, 'none');

  for (const task of waited) {
    sentry.captureMessage('Voice task answer waited for the host', {
      level: 'warning',
      tags: { voice_provider: 'openai', voice_task_tools: task.tools.join(',') },
      extra: { ...task },
    });
  }

  const errorCounts = new Map<string, number>();
  for (const code of summary.providerErrors) errorCounts.set(code, (errorCounts.get(code) ?? 0) + 1);
  for (const [code, count] of errorCounts) {
    sentry.captureMessage(`GPT-Live error: ${code}`, {
      level: 'warning',
      tags: { voice_provider: 'openai', voice_provider_error: code },
      extra: { count },
    });
  }

  if (failed) root.setStatus({ code: SPAN_STATUS_ERROR, message: 'failed' });
  root.end(call.endedAt);
}

function loadSentry(): OpenAiCallSentry {
  // Required lazily so unit tests never load the native SDK.
  return require('@sentry/react-native') as typeof SentryModule;
}
