package `in`.janavaani.app.data

/**
 * Mock responses from PRD sections 6 and 9.
 * Used ONLY while API_BASE_URL is empty.
 */
object MockRepository {
    private const val MOCK_LAST_UPDATED = "2026-12-29T12:00:00Z"

    fun health(): HealthResponse = HealthResponse(
        ok = true,
        lastUpdated = MOCK_LAST_UPDATED,
        records = 1
    )

    fun ask(question: String, language: AppLanguage): AskResponse {
        val lower = question.lowercase()
        return when {
            lower.contains("road") || question.contains("రోడ్") -> exampleA()
            lower.contains("bridge") || question.contains("వంతెన") -> exampleB()
            else -> exampleC(language)
        }
    }

    private fun exampleA(): AskResponse = AskResponse(
        status = "answered",
        reply = "This is sample data. 5,00,000 rupees were planned and 3,20,000 spent, so 1,80,000 remains. The work is still in progress. Do you want to know whom to contact?",
        amounts = Amounts(
            planned = 500000L,
            spent = 320000L,
            balance = 180000L
        ),
        sources = listOf(
            SourceItem(
                title = "DEMO RECORD, replace with the e-GramSwaraj report",
                issuer = "Team NDG (sample)",
                url = "https://egramswaraj.gov.in/",
                checkedOn = "2026-12-29",
                isDemo = true
            )
        ),
        office = null,
        shareText = null,
        lastUpdated = MOCK_LAST_UPDATED
    )

    private fun exampleB(): AskResponse = AskResponse(
        status = "no_evidence",
        reply = "I cannot find evidence for that in the government records I have. Please contact the Panchayat Secretary at your village secretariat.",
        amounts = null,
        sources = emptyList(),
        office = OfficeItem(
            name = "the Panchayat Secretary at your village secretariat",
            phone = null,
            carry = listOf("work name and year", "a photo of the road")
        ),
        shareText = "JANA VAANI\nQuestion: How much was spent on the bridge?\nContact: the Panchayat Secretary at your village secretariat\nCarry: work name and year, a photo of the road\nThis is not a government service.",
        lastUpdated = MOCK_LAST_UPDATED
    )

    private fun exampleC(language: AppLanguage): AskResponse = AskResponse(
        status = "out_of_scope",
        reply = FixedSentences.outOfScope(language),
        amounts = null,
        sources = emptyList(),
        office = null,
        shareText = null,
        lastUpdated = MOCK_LAST_UPDATED
    )
}
