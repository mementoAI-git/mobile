package io.mymemento.voice

import android.content.Context
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.annotations.ReactModule

@ReactModule(name = MementoVoiceAudioModule.NAME)
class MementoVoiceAudioModule(
  reactContext: ReactApplicationContext,
) : NativeMementoVoiceAudioSpec(reactContext) {
  override fun getName(): String = NAME

  // Runs synchronously on the JS thread, so touching the runtime here is safe.
  override fun install(): Boolean {
    val runtimePointer = reactApplicationContext.javaScriptContextHolder?.get() ?: return false
    if (runtimePointer == 0L) return false
    nativeInstall(runtimePointer)
    return true
  }

  // Android has no voice-processing switch to read back; echo cancellation
  // comes from the voiceCommunication input preset.
  override fun isVoiceProcessingActive(): Boolean = false

  // Compresses off the JS thread. On failure the WAV is left untouched, so
  // callers keep (and can upload) it.
  override fun convertRecordingToM4A(wavPath: String, promise: Promise) {
    converter.execute {
      try {
        promise.resolve(MementoRecordingConverter.convertToM4A(wavPath))
      } catch (error: Throwable) {
        promise.reject("E_CONVERT", error.message ?: "Could not compress the recording.", error)
      }
    }
  }

  // WebRTC puts the call in communication mode, which plays through the
  // earpiece. Move it to the loudspeaker unless headphones or Bluetooth are on.
  override fun setCallSpeakerRouting(enabled: Boolean) {
    val audio = reactApplicationContext.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        if (!enabled) {
          if (routedToSpeaker) audio.clearCommunicationDevice()
          routedToSpeaker = false
          return
        }
        if (hasPersonalOutput(audio)) return
        val speaker = audio.availableCommunicationDevices.firstOrNull {
          it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER
        } ?: return
        routedToSpeaker = audio.setCommunicationDevice(speaker)
      } else {
        @Suppress("DEPRECATION")
        if (!enabled) {
          if (routedToSpeaker) audio.isSpeakerphoneOn = false
          routedToSpeaker = false
          return
        }
        if (hasPersonalOutput(audio)) return
        @Suppress("DEPRECATION")
        audio.isSpeakerphoneOn = true
        routedToSpeaker = true
      }
    } catch (_: Throwable) {
      // Routing is best effort; the call carries on on the default output.
    }
  }

  private var routedToSpeaker = false

  private fun hasPersonalOutput(audio: AudioManager): Boolean =
    audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS).any {
      it.type == AudioDeviceInfo.TYPE_WIRED_HEADPHONES ||
        it.type == AudioDeviceInfo.TYPE_WIRED_HEADSET ||
        it.type == AudioDeviceInfo.TYPE_USB_HEADSET ||
        it.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO ||
        it.type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP ||
        (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && it.type == AudioDeviceInfo.TYPE_BLE_HEADSET)
    }

  private external fun nativeInstall(runtimePointer: Long)

  companion object {
    /** One conversion at a time; recordings are converted once, after a call. */
    private val converter = java.util.concurrent.Executors.newSingleThreadExecutor()

    const val NAME = "MementoVoiceAudio"

    init {
      // Our library links against react-native-audio-api's shared library.
      System.loadLibrary("react-native-audio-api")
      System.loadLibrary("mementovoice")
    }
  }
}
