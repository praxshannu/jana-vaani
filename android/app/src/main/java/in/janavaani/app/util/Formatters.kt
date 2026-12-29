package in.janavaani.app.util

import java.net.URLEncoder
import java.nio.charset.StandardCharsets
import kotlin.math.abs

object Formatters {
    /**
     * Formats an exact integer amount using Indian digit grouping (e.g. 500000 -> ₹5,00,000).
     * Never performs arithmetic on amounts.
     */
    fun formatInr(amount: Long): String {
        val sign = if (amount < 0) "-" else ""
        val digits = abs(amount).toString()
        if (digits.length <= 3) return "${sign}₹$digits"

        val lastThree = digits.takeLast(3)
        val remaining = digits.dropLast(3)
        val grouped = remaining
            .reversed()
            .chunked(2)
            .joinToString(",")
            .reversed()

        return "${sign}₹$grouped,$lastThree"
    }

    /**
     * Builds the WhatsApp share link required by PRD section 9.
     */
    fun buildWhatsAppUrl(shareText: String): String {
        val encoded = URLEncoder.encode(shareText, StandardCharsets.UTF_8.name())
            .replace("+", "%20")
        return "https://wa.me/?text=$encoded"
    }
}
