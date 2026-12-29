package `in`.janavaani.app.data

import `in`.janavaani.app.config.AppConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.File
import java.util.concurrent.TimeUnit

/**
 * HTTP client for the Jana Vaani backend API (PRD section 6).
 * Contains no AI SDKs and no API keys.
 */
class JanaVaaniApiClient {
    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    private val client = OkHttpClient.Builder()
        .connectTimeout(30, TimeUnit.SECONDS)
        // A document answer can take several AI calls.
        .readTimeout(60, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .build()

    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()
    private val mp4MediaType = "audio/mp4".toMediaType()

    suspend fun health(): HealthResponse = withContext(Dispatchers.IO) {
        if (AppConfig.isMockMode) return@withContext MockRepository.health()

        val request = Request.Builder()
            .url("${AppConfig.API_BASE_URL}/api/health")
            .get()
            .build()

        client.newCall(request).execute().use { response ->
            val body = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                error("Health check failed (${response.code})")
            }
            json.decodeFromString<HealthResponse>(body)
        }
    }

    suspend fun ask(
        question: String,
        language: AppLanguage,
        history: List<HistoryItem>
    ): AskResponse = withContext(Dispatchers.IO) {
        if (AppConfig.isMockMode) return@withContext MockRepository.ask(question, language)

        try {
            val payload = json.encodeToString(
                AskRequest(
                    question = question,
                    language = language.code,
                    history = history.takeLast(AppConfig.MAX_HISTORY_MESSAGES)
                )
            )
            val request = Request.Builder()
                .url("${AppConfig.API_BASE_URL}/api/ask")
                .post(payload.toRequestBody(jsonMediaType))
                .build()

            client.newCall(request).execute().use { response ->
                val body = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    return@withContext AskResponse(
                        status = "error",
                        reply = FixedSentences.error(language)
                    )
                }
                json.decodeFromString<AskResponse>(body)
            }
        } catch (_: Exception) {
            AskResponse(
                status = "error",
                reply = FixedSentences.error(language)
            )
        }
    }

    suspend fun transcribe(audioFile: File, language: AppLanguage): Result<String> =
        withContext(Dispatchers.IO) {
            if (AppConfig.isMockMode) {
                return@withContext Result.failure(IllegalStateException("Mock mode"))
            }
            if (!audioFile.exists() || audioFile.length() == 0L) {
                return@withContext Result.failure(IllegalArgumentException("Empty audio"))
            }
            if (audioFile.length() > AppConfig.MAX_AUDIO_BYTES) {
                return@withContext Result.failure(IllegalArgumentException("Audio exceeds 4 MB"))
            }

            try {
                val formBody = MultipartBody.Builder()
                    .setType(MultipartBody.FORM)
                    .addFormDataPart(
                        "audio",
                        audioFile.name.ifBlank { "recording.mp4" },
                        audioFile.asRequestBody(mp4MediaType)
                    )
                    .addFormDataPart("language", language.code)
                    .build()

                val request = Request.Builder()
                    .url("${AppConfig.API_BASE_URL}/api/transcribe")
                    .post(formBody)
                    .build()

                client.newCall(request).execute().use { response ->
                    val body = response.body?.string().orEmpty()
                    if (!response.isSuccessful) {
                        return@withContext Result.failure(RuntimeException("HTTP ${response.code}"))
                    }
                    val parsed = json.decodeFromString<TranscribeResponse>(body)
                    Result.success(parsed.text)
                }
            } catch (e: Exception) {
                Result.failure(e)
            }
        }

    suspend fun speak(text: String, language: AppLanguage): Result<SpeakResponse> =
        withContext(Dispatchers.IO) {
            if (AppConfig.isMockMode) {
                return@withContext Result.failure(IllegalStateException("Mock mode"))
            }

            try {
                val payload = json.encodeToString(
                    SpeakRequest(text = text, language = language.code)
                )
                val request = Request.Builder()
                    .url("${AppConfig.API_BASE_URL}/api/speak")
                    .post(payload.toRequestBody(jsonMediaType))
                    .build()

                client.newCall(request).execute().use { response ->
                    val body = response.body?.string().orEmpty()
                    if (!response.isSuccessful) {
                        return@withContext Result.failure(RuntimeException("HTTP ${response.code}"))
                    }
                    Result.success(json.decodeFromString<SpeakResponse>(body))
                }
            } catch (e: Exception) {
                Result.failure(e)
            }
        }
}
