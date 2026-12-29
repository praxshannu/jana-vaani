package `in`.janavaani.app.config

import `in`.janavaani.app.BuildConfig

/**
 * Single backend URL setting required by PRD section 9.
 * Empty string starts the app in mock mode.
 */
object AppConfig {
    val API_BASE_URL: String
        get() = BuildConfig.API_BASE_URL.trim().trimEnd('/')

    val isMockMode: Boolean
        get() = API_BASE_URL.isEmpty()

    const val MAX_RECORD_SECONDS = 25
    const val MAX_AUDIO_BYTES = 4 * 1024 * 1024L
    const val MAX_HISTORY_MESSAGES = 6
}
