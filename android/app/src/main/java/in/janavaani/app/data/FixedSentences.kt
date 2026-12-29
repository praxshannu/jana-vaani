package `in`.janavaani.app.data

/**
 * Exact fixed sentences from PRD section 5 and lib/constants.js. Do not edit wording.
 */
object FixedSentences {
    fun greeting(language: AppLanguage): String = when (language) {
        AppLanguage.TE -> "నమస్కారం! నేను మీ జనవాణి. చెప్పండి, మీకు ఏ సహాయం కావాలి?"
        AppLanguage.EN -> "Namaste! I am your Jana Vaani. Tell me, what help do you need?"
        AppLanguage.HI -> "नमस्कार! मैं आपकी जन वाणी हूँ। बताइए, आपको क्या मदद चाहिए?"
        AppLanguage.TENGLISH -> "నమస్కారం! నేను మీ Jana Vaani. చెప్పండి, మీకు ఏ help కావాలి?"
    }

    fun outOfScope(language: AppLanguage): String = when (language) {
        AppLanguage.TE -> "క్షమించండి, దీనిలో సహాయం చేయలేను. నేను ఆంధ్రప్రదేశ్, కేంద్ర ప్రభుత్వ శాఖలు, సేవలు, రికార్డుల విషయాల్లో మాత్రమే సహాయం చేస్తాను."
        AppLanguage.EN -> "Sorry, I cannot help with that. I can only help with Andhra Pradesh government departments, and with central government services and records."
        AppLanguage.HI -> "माफ़ कीजिए, इसमें मैं मदद नहीं कर सकती। मैं केवल आंध्र प्रदेश और केंद्र सरकार के विभागों, सेवाओं और रिकॉर्ड में मदद करती हूँ।"
        AppLanguage.TENGLISH -> "Sorry, దీనిలో help చేయలేను. నేను AP, central government departments, services, records విషయాల్లో మాత్రమే help చేస్తాను."
    }

    fun error(language: AppLanguage): String = when (language) {
        AppLanguage.TE -> "ఏదో పొరపాటు జరిగింది. దయచేసి మళ్ళీ ప్రయత్నించండి."
        AppLanguage.EN -> "Something went wrong. Please try again."
        AppLanguage.HI -> "कुछ गड़बड़ हो गई। कृपया फिर कोशिश करें।"
        AppLanguage.TENGLISH -> "ఏదో problem వచ్చింది. Please మళ్ళీ try చేయండి."
    }
}
