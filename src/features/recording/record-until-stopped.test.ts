import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

// People start a recording, then lock the phone or put it in a pocket. A take must
// carry on until it is stopped; before, the story editor and onboarding recorders
// paused when the app left the screen, with nothing on screen to say so.
test('no recorder pauses a take when the app leaves the screen', () => {
  const hook = readFileSync('src/hooks/use-story-recording.ts', 'utf8');
  expect(hook).not.toContain('background?: boolean');
  // AppState is only used to get a stalled microphone back on returning to the app.
  const appState = hook.split('AppState.addEventListener').slice(1);
  expect(appState.length).toBe(1);
  expect(appState[0].slice(0, 400)).not.toContain('.pause()');
});

// Android silences an app's microphone a few seconds after the screen goes off
// unless a microphone foreground service is running (seen on the emulator: silenced
// 6 s after screen off without it, never silenced over 2 minutes with it).
test('on Android a take runs a microphone foreground service through its notification', async () => {
  const { recordingNotificationInfo } = await import('./segment-recorder');
  expect(recordingNotificationInfo(false)).toMatchObject({ title: 'Recording', paused: false, usesChronometer: true, dismissible: false });
  expect(recordingNotificationInfo(true)).toMatchObject({ title: 'Recording paused', paused: true });
  // Stop stays in the app, where the take is joined and saved.
  expect(recordingNotificationInfo(false).showStopAction).toBe(false);

  const source = readFileSync('src/features/recording/segment-recorder.ts', 'utf8');
  const start = source.slice(source.indexOf('async start()'), source.indexOf('async stop()'));
  // Shown once recording, while the app is still on screen.
  expect(start.indexOf('recorder.start()')).toBeLessThan(start.indexOf('showNotification(false)'));
  expect(source).toContain('RecordingNotificationManager.hide()');
  expect(source).toContain("addEventListener('recordingNotificationPause'");
  expect(readFileSync('src/hooks/use-story-recording.ts', 'utf8')).toContain('onNotificationPause:');

  const app = JSON.parse(readFileSync('app.json', 'utf8'));
  const audio = app.expo.plugins.find((entry: unknown) => Array.isArray(entry) && entry[0] === 'react-native-audio-api');
  expect(audio[1].androidForegroundService).toBe(true);
  expect(audio[1].androidFSTypes).toContain('microphone');
  expect(audio[1].androidPermissions).toContain('android.permission.FOREGROUND_SERVICE_MICROPHONE');
});
