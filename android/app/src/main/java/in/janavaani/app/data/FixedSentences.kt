package in.janavaani.app.data

/**
 * Exact fixed sentences from PRD section 5. Do not edit wording.
 */
object FixedSentences {
    fun greeting(language: AppLanguage): String = when (language) {
        AppLanguage.TE -> "నమస్తే! నేను జనవాణి. ప్రభుత్వ పనులు, నిధులు, పథకాలు లేదా సమాచార హక్కు గురించి అడగండి."
        AppLanguage.EN -> "Namaste! I am Jana Vaani. Ask me about government works, money, schemes or your right to information."
        AppLanguage.HI -> "नमस्ते! मैं जन वाणी हूँ। सरकारी काम, खर्च, योजनाओं या सूचना के अधिकार के बारे में पूछिए।"
        AppLanguage.TENGLISH -> "నమస్తే! నేను Jana Vaani. Government works, funds, schemes లేదా RTI గురించి అడగండి."
    }

    fun outOfScope(language: AppLanguage): String = when (language) {
        AppLanguage.TE -> "నేను ప్రభుత్వ రికార్డులు, పనులు, పథకాలు, సమాచార హక్కు విషయాల్లో మాత్రమే సహాయం చేస్తాను."
        AppLanguage.EN -> "I can only help with government records, works, schemes and the right to information."
        AppLanguage.HI -> "मैं केवल सरकारी रिकॉर्ड, काम, योजनाओं और सूचना के अधिकार में मदद करती हूँ।"
        AppLanguage.TENGLISH -> "నేను government records, works, schemes, RTI విషయాల్లో మాత్రమే help చేస్తాను."
    }

    fun error(language: AppLanguage): String = when (language) {
        AppLanguage.TE -> "ఏదో పొరపాటు జరిగింది. దయచేసి మళ్ళీ ప్రయత్నించండి."
        AppLanguage.EN -> "Something went wrong. Please try again."
        AppLanguage.HI -> "कुछ गड़बड़ हो गई। कृपया फिर कोशिश करें।"
        AppLanguage.TENGLISH -> "ఏదో problem వచ్చింది. Please మళ్ళీ try చేయండి."
    }
}
