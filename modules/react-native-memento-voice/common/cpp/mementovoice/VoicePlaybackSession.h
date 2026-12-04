#pragma once

#include <array>
#include <atomic>
#include <condition_variable>
#include <cstddef>
#include <cstdint>
#include <deque>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

namespace mementovoice {

enum class PlaybackState : uint8_t { Idle, Priming, Playing, Recovering, Draining, Stopped };

struct PlaybackOptions {
  uint32_t sourceSampleRate = 24000;
  uint32_t targetSampleRate = 48000;
  uint32_t startupBufferMs = 180;
  uint32_t recoveryBufferMs = 240;
  uint32_t maxBufferedMs = 5000;
  // Adaptive jitter buffer: extra startup and recovery buffer added after each
  // underrun, capped, and slowly relaxed after a clean stretch of playback.
  uint32_t adaptiveStepMs = 120;
  uint32_t maxAdaptiveExtraMs = 360;
  uint32_t adaptiveRelaxAfterMs = 60000;
  uint32_t adaptiveRelaxStepMs = 60;
  // Packet loss concealment: how long to extend the last sound on an underrun.
  uint32_t concealMaxMs = 60;
  // Echo cancellation warm-up: the session's first audio rises from silence
  // to full level over this long. Apple's echo canceller needs about 200 ms
  // to converge; a loud start before then leaks into the mic. 0 is off.
  uint32_t warmupRampMs = 0;
  // Output level. iOS voice processing (the echo canceller) plays call audio
  // noticeably quieter than media, so the reply is lifted by this factor; a
  // soft limiter keeps the loud parts from clipping. 1 is unchanged.
  float outputGain = 1.0f;
};

struct PlaybackSnapshot {
  PlaybackState state;
  uint64_t generation;
  uint64_t epoch;
  double bufferedMs;
  uint64_t receivedFrames;
  uint64_t convertedFrames;
  uint64_t renderedFrames;
  uint64_t droppedFrames;
  uint64_t underrunCount;
  uint64_t overflowCount;
  uint64_t staleChunkCount;
  uint64_t sequenceGapCount;
  uint64_t malformedChunkCount;
  bool isAudible;
  uint32_t adaptiveExtraMs;
  uint64_t concealedFrames;
};

// Receives every session's final rendered output (what the user heard),
// tagged with the session's id and device rate. Called on the audio render
// thread, so implementations must be real-time safe. The call recorder
// installs it; sessions do not link against the recorder.
using RenderTap = void (*)(uint64_t sourceId, uint32_t sampleRate, const float *samples, size_t count) noexcept;
void setRenderTap(RenderTap tap) noexcept;

class VoicePlaybackSession : public std::enable_shared_from_this<VoicePlaybackSession> {
 public:
  explicit VoicePlaybackSession(PlaybackOptions options);
  ~VoicePlaybackSession();

  bool pushPCM(std::string payload, uint64_t generation, uint64_t epoch, uint64_t sequence);
  void start(uint64_t generation, uint64_t epoch);
  void flushTurn(uint64_t generation, uint64_t epoch);
  void interrupt(uint64_t generation, uint64_t nextEpoch);
  void stop(uint64_t generation);
  size_t render(float *output, size_t frameCount) noexcept;
  PlaybackSnapshot snapshot() const noexcept;

 private:
  static constexpr size_t kBlockFrames = 1024;
  static constexpr size_t kBlockCount = 256;
  static constexpr size_t kMaxIngressChunks = 128;
  // 5 ms at 48 kHz. Long enough to remove clicks, short enough to be inaudible.
  static constexpr size_t kFadeFrames = 240;
  // Enough recent output for a 10 ms window plus a 70 Hz pitch lag at 48 kHz.
  static constexpr size_t kHistoryFrames = 2048;

  struct IngressChunk {
    std::string payload;
    uint64_t generation;
    uint64_t epoch;
    uint64_t sequence;
  };

  struct AudioBlock {
    uint64_t generation = 0;
    uint64_t epoch = 0;
    uint64_t sequence = 0;
    uint32_t frameCount = 0;
    std::array<float, kBlockFrames> samples{};
  };

  size_t renderOutput(float *output, size_t frameCount) noexcept;
  void workerLoop();
  void processChunk(const IngressChunk &chunk);
  void finalizeFlushedTurn() noexcept;
  bool decodeBase64Pcm16(const std::string &payload, std::vector<float> &samples);
  void resampleAndPublish(
      const std::vector<float> &input,
      uint64_t generation,
      uint64_t epoch,
      uint64_t sequence);
  bool publishBlock(
      const float *samples,
      size_t frameCount,
      uint64_t generation,
      uint64_t epoch,
      uint64_t sequence);
  void resetConverter() noexcept;
  void finishRender(float *output, size_t written, size_t frameCount, bool conceal) noexcept;
  void applyWarmupRamp(float *output, size_t written) noexcept;
  void applyOutputGain(float *output, size_t frameCount) const noexcept;
  void pushHistory(const float *samples, size_t count) noexcept;
  bool startConcealment() noexcept;
  float nextConcealSample() noexcept;
  void resetConcealment() noexcept;
  void noteUnderrun() noexcept;
  void noteRenderedFrames(size_t frames) noexcept;
  uint64_t bufferedFrames() const noexcept;
  uint64_t thresholdFrames(uint32_t milliseconds) const noexcept;

  PlaybackOptions options_;
  // Identifies this session to the render tap; only the newest session feeds it.
  uint64_t renderSourceId_ = 0;
  std::atomic<PlaybackState> state_{PlaybackState::Idle};
  std::atomic<uint64_t> generation_{1};
  std::atomic<uint64_t> epoch_{1};
  std::atomic<bool> turnOpen_{false};
  std::atomic<bool> flushRequested_{false};
  std::atomic<bool> stopped_{false};
  std::atomic<uint64_t> pendingChunks_{0};

  std::mutex ingressMutex_;
  std::condition_variable ingressCv_;
  std::deque<IngressChunk> ingress_;
  std::thread worker_;

  std::array<AudioBlock, kBlockCount> blocks_{};
  std::atomic<uint64_t> writeBlock_{0};
  std::atomic<uint64_t> readBlock_{0};
  size_t renderOffset_ = 0;
  // Render-thread-only de-click state.
  float lastOutputSample_ = 0.0f;
  bool outputWasSilent_ = true;
  // Render-thread-only concealment state.
  std::array<float, kHistoryFrames> history_{};
  size_t historyWrite_ = 0;
  size_t historyCount_ = 0;
  uint64_t historyEpoch_ = 0;
  std::array<float, kHistoryFrames> concealTemplate_{};
  size_t concealPeriod_ = 0;
  size_t concealPos_ = 0;
  size_t concealRemaining_ = 0;
  size_t concealTotal_ = 0;
  bool concealUsedForGap_ = false;
  // Render-thread-only warm-up ramp progress, in output frames.
  uint64_t warmupFramesDone_ = 0;
  // Render-thread-only adaptive buffer state.
  uint32_t adaptiveExtraMs_ = 0;
  uint64_t framesSinceUnderrun_ = 0;

  // Worker-owned continuous linear resampler state.
  double sourcePosition_ = 0.0;
  bool hasPreviousSample_ = false;
  float previousSample_ = 0.0f;
  uint64_t converterGeneration_ = 0;
  uint64_t converterEpoch_ = 0;
  bool hasLastSequence_ = false;
  uint64_t lastSequence_ = 0;

  std::atomic<uint64_t> queuedFrames_{0};
  std::atomic<uint64_t> receivedFrames_{0};
  std::atomic<uint64_t> convertedFrames_{0};
  std::atomic<uint64_t> renderedFrames_{0};
  std::atomic<uint64_t> droppedFrames_{0};
  std::atomic<uint64_t> underrunCount_{0};
  std::atomic<uint64_t> overflowCount_{0};
  std::atomic<uint64_t> staleChunkCount_{0};
  std::atomic<uint64_t> sequenceGapCount_{0};
  std::atomic<uint64_t> malformedChunkCount_{0};
  std::atomic<uint32_t> adaptiveExtraSnapshot_{0};
  std::atomic<uint64_t> concealedFrames_{0};
};

} // namespace mementovoice