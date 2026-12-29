package `in`.janavaani.app.media

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.util.Base64
import java.io.File

/**
 * Plays base64-encoded MP3 audio returned by POST /api/speak.
 * Failures are swallowed gracefully so text replies always remain visible.
 */
class AudioPlayer(private val context: Context) {
    private var mediaPlayer: MediaPlayer? = null
    private var currentFile: File? = null

    fun playBase64Audio(
        audioBase64: String,
        mimeType: String,
        onError: () -> Unit = {}
    ) {
        stop()

        try {
            val bytes = Base64.decode(audioBase64, Base64.DEFAULT)
            val ext = if (mimeType.contains("mpeg") || mimeType.contains("mp3")) "mp3" else "mp4"
            val file = File(context.cacheDir, "jana_vaani_reply_${System.currentTimeMillis()}.$ext")
            file.writeBytes(bytes)
            currentFile = file

            mediaPlayer = MediaPlayer().apply {
                setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build()
                )
                setDataSource(file.absolutePath)
                setOnCompletionListener { stop() }
                setOnErrorListener { _, _, _ ->
                    stop()
                    onError()
                    true
                }
                setOnPreparedListener { it.start() }
                prepareAsync()
            }
        } catch (_: Exception) {
            stop()
            onError()
        }
    }

    fun stop() {
        try {
            mediaPlayer?.stop()
        } catch (_: Exception) {
            // Safe stop.
        }
        try {
            mediaPlayer?.release()
        } catch (_: Exception) {
            // Safe release.
        }
        mediaPlayer = null
        currentFile?.delete()
        currentFile = null
    }
}
