package `in`.janavaani.app.media

import android.content.Context
import android.media.MediaRecorder
import android.os.Build
import `in`.janavaani.app.config.AppConfig
import java.io.File

/**
 * Records AAC audio inside an .mp4 container with a hard 25-second limit
 * as required by the Jana Vaani Android brief and PRD section 6.
 */
class AudioRecorder(private val context: Context) {
    private var recorder: MediaRecorder? = null
    private var outputFile: File? = null
    private var isRecording: Boolean = false

    fun start(onMaxDurationReached: () -> Unit): Result<File> {
        stopAndDiscard()

        return try {
            val file = File(context.cacheDir, "jana_vaani_${System.currentTimeMillis()}.mp4")
            val mediaRecorder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                MediaRecorder(context)
            } else {
                @Suppress("DEPRECATION")
                MediaRecorder()
            }

            mediaRecorder.apply {
                setAudioSource(MediaRecorder.AudioSource.MIC)
                setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
                setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
                setAudioSamplingRate(44_100)
                setAudioEncodingBitRate(64_000)
                setAudioChannels(1)
                setMaxDuration(AppConfig.MAX_RECORD_SECONDS * 1000)
                setOutputFile(file.absolutePath)
                setOnInfoListener { _, what, _ ->
                    if (what == MediaRecorder.MEDIA_RECORDER_INFO_MAX_DURATION_REACHED) {
                        onMaxDurationReached()
                    }
                }
                prepare()
                start()
            }

            recorder = mediaRecorder
            outputFile = file
            isRecording = true
            Result.success(file)
        } catch (e: Exception) {
            stopAndDiscard()
            Result.failure(e)
        }
    }

    fun stop(): File? {
        val file = outputFile
        if (!isRecording) {
            recorder = null
            outputFile = null
            return null
        }

        try {
            recorder?.stop()
        } catch (_: RuntimeException) {
            // Very short recording may throw on stop; discard cleanly.
            file?.delete()
            return null
        } finally {
            releaseRecorder()
        }

        return file?.takeIf { it.exists() && it.length() > 0L }
    }

    fun stopAndDiscard() {
        if (isRecording) {
            try {
                recorder?.stop()
            } catch (_: RuntimeException) {
                // Ignore stop failure when discarding.
            }
        }
        releaseRecorder()
        outputFile?.delete()
        outputFile = null
    }

    private fun releaseRecorder() {
        try {
            recorder?.reset()
            recorder?.release()
        } catch (_: Exception) {
            // Safe cleanup.
        }
        recorder = null
        isRecording = false
    }
}
