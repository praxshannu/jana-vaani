package `in`.janavaani.app.data

import kotlinx.serialization.Serializable

enum class AppLanguage(val code: String, val label: String) {
    TE("te", "తెలుగు"),
    EN("en", "English"),
    HI("hi", "हिन्दी"),
    TENGLISH("tenglish", "Tenglish")
}

@Serializable
data class HealthResponse(
    val ok: Boolean,
    val lastUpdated: String? = null,
    val records: Int = 0
)

@Serializable
data class HistoryItem(
    val role: String,
    val text: String
)

@Serializable
data class AskRequest(
    val question: String,
    val language: String,
    val history: List<HistoryItem> = emptyList()
)

@Serializable
data class Amounts(
    val planned: Long,
    val spent: Long,
    val balance: Long
)

@Serializable
data class SourceItem(
    val title: String,
    val issuer: String,
    val url: String,
    val checkedOn: String,
    val isDemo: Boolean
)

@Serializable
data class OfficeItem(
    val name: String,
    val phone: String? = null,
    val carry: List<String> = emptyList()
)

@Serializable
data class AskResponse(
    val status: String,
    val reply: String,
    val amounts: Amounts? = null,
    val sources: List<SourceItem> = emptyList(),
    val office: OfficeItem? = null,
    val shareText: String? = null,
    val lastUpdated: String? = null
)

@Serializable
data class TranscribeResponse(
    val text: String
)

@Serializable
data class SpeakRequest(
    val text: String,
    val language: String
)

@Serializable
data class SpeakResponse(
    val audioBase64: String,
    val mimeType: String
)

data class ChatMessage(
    val id: Long,
    val role: String, // "user" or "assistant"
    val text: String,
    val amounts: Amounts? = null,
    val sources: List<SourceItem> = emptyList(),
    val office: OfficeItem? = null,
    val shareText: String? = null,
    val status: String? = null,
    val isGreeting: Boolean = false
)
