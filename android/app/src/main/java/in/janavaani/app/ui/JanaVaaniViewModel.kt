package `in`.janavaani.app.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import `in`.janavaani.app.config.AppConfig
import `in`.janavaani.app.data.AppLanguage
import `in`.janavaani.app.data.ChatMessage
import `in`.janavaani.app.data.FixedSentences
import `in`.janavaani.app.data.HistoryItem
import `in`.janavaani.app.data.JanaVaaniApiClient
import `in`.janavaani.app.media.AudioPlayer
import `in`.janavaani.app.media.AudioRecorder
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class JanaVaaniUiState(
    val language: AppLanguage = AppLanguage.TE,
    val messages: List<ChatMessage> = listOf(
        ChatMessage(
            id = 1L,
            role = "assistant",
            text = FixedSentences.greeting(AppLanguage.TE),
            isGreeting = true
        )
    ),
    val inputText: String = "",
    val voiceReplyEnabled: Boolean = true,
    val isLoading: Boolean = false,
    val isRecording: Boolean = false,
    val recordingSeconds: Int = 0,
    val notice: String? = null,
    val lastUpdated: String? = null
)

class JanaVaaniViewModel(application: Application) : AndroidViewModel(application) {
    private val apiClient = JanaVaaniApiClient()
    private val audioRecorder = AudioRecorder(application.applicationContext)
    private val audioPlayer = AudioPlayer(application.applicationContext)

    private var nextMessageId = 2L
    private var recordingTimerJob: Job? = null
    private var speechJob: Job? = null

    // Changes when the chat is cleared, so a late reply is not added to the new chat.
    private var session = 0

    private val _uiState = MutableStateFlow(JanaVaaniUiState())
    val uiState: StateFlow<JanaVaaniUiState> = _uiState.asStateFlow()

    init {
        fetchHealth()
    }

    private fun fetchHealth() {
        viewModelScope.launch {
            runCatching { apiClient.health() }
                .onSuccess { health ->
                    _uiState.update { it.copy(lastUpdated = health.lastUpdated) }
                }
        }
    }

    fun selectLanguage(language: AppLanguage) {
        if (_uiState.value.language == language) return
        session++
        stopSpeaking()
        if (_uiState.value.isRecording) {
            recordingTimerJob?.cancel()
            audioRecorder.stopAndDiscard()
        }
        val greetingId = nextMessageId++
        _uiState.update {
            it.copy(
                language = language,
                messages = listOf(
                    ChatMessage(
                        id = greetingId,
                        role = "assistant",
                        text = FixedSentences.greeting(language),
                        isGreeting = true
                    )
                ),
                inputText = "",
                isLoading = false,
                isRecording = false,
                recordingSeconds = 0,
                notice = null
            )
        }
    }

    fun updateInputText(text: String) {
        _uiState.update { it.copy(inputText = text, notice = null) }
    }

    fun toggleVoiceReply(enabled: Boolean) {
        if (!enabled) stopSpeaking()
        _uiState.update { it.copy(voiceReplyEnabled = enabled) }
    }

    fun onMicPermissionDenied() {
        _uiState.update {
            it.copy(
                notice = "Microphone permission was refused. Please type your question below."
            )
        }
    }

    fun startRecording() {
        if (_uiState.value.isRecording || _uiState.value.isLoading) return
        stopSpeaking()

        val result = audioRecorder.start(
            onMaxDurationReached = {
                viewModelScope.launch {
                    stopRecordingAndTranscribe()
                }
            }
        )

        result.onSuccess {
            _uiState.update { it.copy(isRecording = true, recordingSeconds = 0, notice = null) }
            recordingTimerJob?.cancel()
            recordingTimerJob = viewModelScope.launch {
                for (sec in 1..AppConfig.MAX_RECORD_SECONDS) {
                    delay(1000L)
                    if (!_uiState.value.isRecording) break
                    _uiState.update { it.copy(recordingSeconds = sec) }
                }
                if (_uiState.value.isRecording) {
                    stopRecordingAndTranscribe()
                }
            }
        }.onFailure {
            _uiState.update {
                it.copy(
                    isRecording = false,
                    notice = "Could not start recording. Please type your question."
                )
            }
        }
    }

    fun stopRecordingAndTranscribe() {
        if (!_uiState.value.isRecording) return
        recordingTimerJob?.cancel()
        _uiState.update { it.copy(isRecording = false, recordingSeconds = 0) }

        val recordedFile = audioRecorder.stop()
        if (recordedFile == null) {
            _uiState.update {
                it.copy(notice = "No audio was captured. Please try again or type your question.")
            }
            return
        }

        if (AppConfig.isMockMode) {
            recordedFile.delete()
            _uiState.update {
                it.copy(
                    notice = "Recorded AAC/MP4 clip. Set API_BASE_URL to enable /api/transcribe, or type your question below."
                )
            }
            return
        }

        val mine = session
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, notice = null) }
            val result = apiClient.transcribe(recordedFile, _uiState.value.language)
            recordedFile.delete()
            if (mine != session) return@launch

            result.onSuccess { transcribedText ->
                val clean = transcribedText.trim()
                if (clean.isEmpty()) {
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            notice = "Could not hear speech clearly. Please try again or type."
                        )
                    }
                } else {
                    _uiState.update { it.copy(inputText = clean, isLoading = false) }
                    sendQuestion(clean)
                }
            }.onFailure {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        notice = "Voice transcription failed. Please type your question."
                    )
                }
            }
        }
    }

    fun sendCurrentInput() {
        val question = _uiState.value.inputText.trim()
        if (question.isEmpty() || _uiState.value.isLoading || _uiState.value.isRecording) return
        sendQuestion(question)
    }

    private fun sendQuestion(question: String) {
        val language = _uiState.value.language
        val mine = session
        stopSpeaking()
        // As on the website: the greeting and failed replies are not sent back.
        val historySnapshot = _uiState.value.messages
            .filter { !it.isGreeting && it.status != "error" }
            .takeLast(AppConfig.MAX_HISTORY_MESSAGES)
            .map { HistoryItem(role = it.role, text = it.text) }

        val userMessage = ChatMessage(
            id = nextMessageId++,
            role = "user",
            text = question
        )

        _uiState.update {
            it.copy(
                messages = it.messages + userMessage,
                inputText = "",
                isLoading = true,
                notice = null
            )
        }

        viewModelScope.launch {
            val response = apiClient.ask(
                question = question,
                language = language,
                history = historySnapshot
            )
            if (mine != session) return@launch

            val assistantMessage = ChatMessage(
                id = nextMessageId++,
                role = "assistant",
                text = response.reply,
                amounts = response.amounts,
                sources = response.sources,
                office = response.office,
                shareText = response.shareText,
                status = response.status
            )

            _uiState.update {
                it.copy(
                    messages = it.messages + assistantMessage,
                    isLoading = false,
                    lastUpdated = response.lastUpdated ?: it.lastUpdated
                )
            }

            if (_uiState.value.voiceReplyEnabled && response.reply.isNotBlank() && !AppConfig.isMockMode) {
                speak(response.reply, language)
            }
        }
    }

    // On failure the text reply simply stays (PRD section 9).
    private fun speak(reply: String, language: AppLanguage) {
        speechJob = viewModelScope.launch {
            apiClient.speak(reply, language)
                .onSuccess { audio -> audioPlayer.playBase64Audio(audio.audioBase64, audio.mimeType) }
        }
    }

    // Cancels a voice still on its way, so an old reply never talks over a new one.
    private fun stopSpeaking() {
        speechJob?.cancel()
        audioPlayer.stop()
    }

    override fun onCleared() {
        super.onCleared()
        recordingTimerJob?.cancel()
        audioRecorder.stopAndDiscard()
        audioPlayer.stop()
    }
}
