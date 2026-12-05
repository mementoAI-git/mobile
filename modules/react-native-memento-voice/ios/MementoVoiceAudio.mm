#import "MementoVoiceAudio.h"

#import <React/RCTBridge+Private.h>

#include "VoiceSessionHostObject.h"

#import "MementoRecordingConverter.h"

#import <AVFoundation/AVFoundation.h>

#import <audioapi/ios/system/AudioEngine.h>

@interface RCTBridge (MementoVoiceJSIRuntime)
- (void *)runtime;
@end

@implementation MementoVoiceAudio {
  id _speakerRouteObserver;
}

// The earpiece is the only output a call should be moved off: headphones,
// Bluetooth and car audio are the person's choice.
static void MementoRouteCallToSpeakerIfOnEarpiece(void)
{
  AVAudioSession *session = [AVAudioSession sharedInstance];
  if (![session.category isEqualToString:AVAudioSessionCategoryPlayAndRecord]) {
    return;
  }
  NSArray<AVAudioSessionPortDescription *> *outputs = session.currentRoute.outputs;
  if (outputs.count == 0) {
    return;
  }
  for (AVAudioSessionPortDescription *output in outputs) {
    if (![output.portType isEqualToString:AVAudioSessionPortBuiltInReceiver]) {
      return;
    }
  }
  NSError *error = nil;
  [session overrideOutputAudioPort:AVAudioSessionPortOverrideSpeaker error:&error];
  if (error != nil) {
    NSLog(@"[MementoVoiceAudio] Could not move the call to the speaker: %@", error);
  }
}

RCT_EXPORT_MODULE(MementoVoiceAudio);

- (NSArray<NSString *> *)supportedEvents
{
  return @[];
}

RCT_EXPORT_BLOCKING_SYNCHRONOUS_METHOD(install)
{
  auto *runtime = reinterpret_cast<facebook::jsi::Runtime *>(self.bridge.runtime);
  if (runtime == nullptr) {
    return @NO;
  }
  mementovoice::installVoicePlaybackBindings(*runtime);
  return @YES;
}

// What iOS reports, not what the app requested: the voice-processing setter
// can fail (the audio library only logs it), and full duplex on the
// loudspeaker is only safe while echo cancellation is really on.
RCT_EXPORT_BLOCKING_SYNCHRONOUS_METHOD(isVoiceProcessingActive)
{
  AudioEngine *engine = [AudioEngine sharedInstance];
  // Only read the system input once a recorder is attached; reading
  // `inputNode` otherwise would pull the microphone into the engine.
  if (engine == nil || engine.audioEngine == nil || engine.inputNode == nil) {
    return @NO;
  }
  return engine.audioEngine.inputNode.isVoiceProcessingEnabled ? @YES : @NO;
}

// WAV call recording -> AAC M4A (mono, 16 kHz, ~32 kbps) beside it; the WAV
// is deleted on success. Encodes on a background queue.
RCT_EXPORT_METHOD(convertRecordingToM4A
                  : (NSString *)wavPath resolve
                  : (RCTPromiseResolveBlock)resolve reject
                  : (RCTPromiseRejectBlock)reject)
{
  NSString *path = [wavPath copy];
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
    NSError *error = nil;
    NSString *output = MementoConvertRecordingToM4A(path, &error);
    if (output != nil) {
      resolve(output);
    } else {
      reject(@"E_RECORDING_CONVERT",
             error.localizedDescription ?: @"Could not convert the recording.",
             error);
    }
  });
}

RCT_EXPORT_METHOD(setCallSpeakerRouting : (BOOL)enabled)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    if (self->_speakerRouteObserver != nil) {
      [[NSNotificationCenter defaultCenter] removeObserver:self->_speakerRouteObserver];
      self->_speakerRouteObserver = nil;
    }
    if (!enabled) {
      // The call is over: give routing back to the session's own options.
      AVAudioSession *session = [AVAudioSession sharedInstance];
      if ([session.category isEqualToString:AVAudioSessionCategoryPlayAndRecord]) {
        [session overrideOutputAudioPort:AVAudioSessionPortOverrideNone error:nil];
      }
      return;
    }
    // Route changes (WebRTC reconfiguring the session, headphones unplugged)
    // drop the override, so it is applied again after each one.
    self->_speakerRouteObserver = [[NSNotificationCenter defaultCenter]
        addObserverForName:AVAudioSessionRouteChangeNotification
                    object:nil
                     queue:[NSOperationQueue mainQueue]
                usingBlock:^(NSNotification *note) {
                  NSNumber *reason = note.userInfo[AVAudioSessionRouteChangeReasonKey];
                  // Our own override posts an Override change: nothing to do.
                  if (reason.unsignedIntegerValue == AVAudioSessionRouteChangeReasonOverride) {
                    return;
                  }
                  MementoRouteCallToSpeakerIfOnEarpiece();
                }];
    MementoRouteCallToSpeakerIfOnEarpiece();
  });
}

- (void)invalidate
{
  [super invalidate];
  if (_speakerRouteObserver != nil) {
    [[NSNotificationCenter defaultCenter] removeObserver:_speakerRouteObserver];
    _speakerRouteObserver = nil;
  }
}

#ifdef RCT_NEW_ARCH_ENABLED
- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeMementoVoiceAudioSpecJSI>(params);
}
#endif

@end