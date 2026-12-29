package `in`.janavaani.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val BrandPrimary = Color(0xFF0B5D3B)
val BrandSurface = Color(0xFFE9F3EE)
val WhatsAppGreen = Color(0xFF1B873F)
val DemoRed = Color(0xFFB42318)
val DemoRedBackground = Color(0xFFFEF3F2)
val CardBackground = Color(0xFFF6F8F7)
val BorderHairline = Color(0xFFD5DDD9)
val TextPrimary = Color(0xFF111916)
val TextSecondary = Color(0xFF47544F)

private val JanaVaaniColorScheme = lightColorScheme(
    primary = BrandPrimary,
    onPrimary = Color.White,
    primaryContainer = BrandSurface,
    onPrimaryContainer = TextPrimary,
    background = Color.White,
    onBackground = TextPrimary,
    surface = Color.White,
    onSurface = TextPrimary,
    surfaceVariant = CardBackground,
    onSurfaceVariant = TextSecondary,
    outline = BorderHairline,
    error = DemoRed
)

// Minimum 18.sp text throughout per PRD section 9.
private val JanaVaaniTypography = Typography(
    titleLarge = TextStyle(
        fontSize = 22.sp,
        lineHeight = 28.sp,
        fontWeight = FontWeight.Bold,
        color = TextPrimary
    ),
    titleMedium = TextStyle(
        fontSize = 20.sp,
        lineHeight = 26.sp,
        fontWeight = FontWeight.SemiBold,
        color = TextPrimary
    ),
    bodyLarge = TextStyle(
        fontSize = 18.sp,
        lineHeight = 26.sp,
        fontWeight = FontWeight.Normal,
        color = TextPrimary
    ),
    bodyMedium = TextStyle(
        fontSize = 18.sp,
        lineHeight = 24.sp,
        fontWeight = FontWeight.Normal,
        color = TextPrimary
    ),
    labelLarge = TextStyle(
        fontSize = 18.sp,
        lineHeight = 22.sp,
        fontWeight = FontWeight.SemiBold,
        color = TextPrimary
    )
)

@Composable
fun JanaVaaniTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = JanaVaaniColorScheme,
        typography = JanaVaaniTypography,
        content = content
    )
}
