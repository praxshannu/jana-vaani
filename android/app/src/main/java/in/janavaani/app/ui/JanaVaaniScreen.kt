package `in`.janavaani.app.ui

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import `in`.janavaani.app.config.AppConfig
import `in`.janavaani.app.data.Amounts
import `in`.janavaani.app.data.AppLanguage
import `in`.janavaani.app.data.ChatMessage
import `in`.janavaani.app.data.OfficeItem
import `in`.janavaani.app.data.SourceItem
import `in`.janavaani.app.ui.theme.BorderHairline
import `in`.janavaani.app.ui.theme.BrandPrimary
import `in`.janavaani.app.ui.theme.BrandSurface
import `in`.janavaani.app.ui.theme.CardBackground
import `in`.janavaani.app.ui.theme.DemoRed
import `in`.janavaani.app.ui.theme.DemoRedBackground
import `in`.janavaani.app.ui.theme.TextPrimary
import `in`.janavaani.app.ui.theme.TextSecondary
import `in`.janavaani.app.ui.theme.WhatsAppGreen
import `in`.janavaani.app.util.Formatters

@Composable
fun JanaVaaniScreen(viewModel: JanaVaaniViewModel) {
    val state by viewModel.uiState.collectAsState()
    val context = LocalContext.current
    val listState = rememberLazyListState()

    val micPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            viewModel.startRecording()
        } else {
            viewModel.onMicPermissionDenied()
        }
    }

    LaunchedEffect(state.messages.size) {
        if (state.messages.isNotEmpty()) {
            listState.animateScrollToItem(state.messages.size - 1)
        }
    }

    fun onMicClicked() {
        if (state.isRecording) {
            viewModel.stopRecordingAndTranscribe()
            return
        }
        val granted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
        if (granted) {
            viewModel.startRecording()
        } else {
            micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
        }
    }

    fun openExternalUrl(url: String) {
        runCatching {
            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        }
    }

    fun dialPhone(phone: String) {
        runCatching {
            context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$phone")))
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.White)
            .imePadding()
    ) {
        // 1. Header: జనవాణి · Jana Vaani
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(BrandPrimary)
                .padding(horizontal = 16.dp, vertical = 14.dp)
        ) {
            Text(
                text = "జనవాణి · Jana Vaani",
                color = Color.White,
                fontSize = 22.sp,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }

        // 2. Language switch: తెలుగు | English | हिन्दी | Tenglish
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(CardBackground)
                .horizontalScroll(rememberScrollState())
                .padding(horizontal = 12.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            AppLanguage.entries.forEach { language ->
                val selected = state.language == language
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = if (selected) BrandPrimary else Color.White,
                    border = BorderStroke(1.dp, if (selected) BrandPrimary else BorderHairline),
                    modifier = Modifier
                        .heightIn(min = 48.dp)
                        .clickable { viewModel.selectLanguage(language) }
                ) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
                    ) {
                        Text(
                            text = language.label,
                            color = if (selected) Color.White else TextPrimary,
                            fontSize = 18.sp,
                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                            maxLines = 1
                        )
                    }
                }
            }
        }

        HorizontalDivider(color = BorderHairline)

        // 3. Chat: greeting first; user right, reply left
        LazyColumn(
            state = listState,
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item { Spacer(modifier = Modifier.height(4.dp)) }

            items(state.messages, key = { it.id }) { message ->
                ChatMessageBlock(
                    message = message,
                    onOpenUrl = ::openExternalUrl,
                    onDialPhone = ::dialPhone
                )
            }

            if (state.isLoading) {
                item {
                    Row(
                        modifier = Modifier.padding(vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(22.dp),
                            color = BrandPrimary,
                            strokeWidth = 2.5.dp
                        )
                        Text(
                            text = "Loading...",
                            color = TextSecondary,
                            fontSize = 18.sp
                        )
                    }
                }
            }

            item { Spacer(modifier = Modifier.height(8.dp)) }
        }

        // Optional inline notice for mic refusal or recording state
        state.notice?.let { noticeText ->
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(CardBackground)
                    .padding(horizontal = 16.dp, vertical = 10.dp)
            ) {
                Text(
                    text = noticeText,
                    color = TextPrimary,
                    fontSize = 18.sp
                )
            }
        }

        HorizontalDivider(color = BorderHairline)

        // 5. Bottom controls: large mic button, text box, Send, "Voice reply" switch
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color.White)
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Button(
                onClick = ::onMicClicked,
                enabled = !state.isLoading,
                colors = ButtonDefaults.buttonColors(
                    containerColor = if (state.isRecording) DemoRed else BrandPrimary,
                    contentColor = Color.White
                ),
                shape = RoundedCornerShape(10.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 56.dp)
            ) {
                Icon(
                    imageVector = if (state.isRecording) Icons.Default.Stop else Icons.Default.Mic,
                    contentDescription = if (state.isRecording) "Stop recording" else "Start recording",
                    modifier = Modifier.size(24.dp)
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = if (state.isRecording) {
                        "Stop (${state.recordingSeconds}s / ${AppConfig.MAX_RECORD_SECONDS}s)"
                    } else {
                        "Speak"
                    },
                    fontSize = 18.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedTextField(
                    value = state.inputText,
                    onValueChange = viewModel::updateInputText,
                    placeholder = {
                        Text(
                            text = "Ask about works, funds, RTI",
                            fontSize = 18.sp,
                            color = TextSecondary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    },
                    textStyle = androidx.compose.ui.text.TextStyle(
                        fontSize = 18.sp,
                        color = TextPrimary
                    ),
                    singleLine = true,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = BrandPrimary,
                        unfocusedBorderColor = BorderHairline,
                        focusedContainerColor = Color.White,
                        unfocusedContainerColor = Color.White
                    ),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier
                        .weight(1f)
                        .heightIn(min = 52.dp)
                )

                Button(
                    onClick = viewModel::sendCurrentInput,
                    enabled = state.inputText.isNotBlank() && !state.isLoading && !state.isRecording,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = BrandPrimary,
                        contentColor = Color.White
                    ),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.heightIn(min = 52.dp)
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.Send,
                        contentDescription = "Send",
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "Send",
                        fontSize = 18.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = "Voice reply",
                    fontSize = 18.sp,
                    color = TextPrimary,
                    fontWeight = FontWeight.Medium
                )
                Switch(
                    checked = state.voiceReplyEnabled,
                    onCheckedChange = viewModel::toggleVoiceReply,
                    colors = SwitchDefaults.colors(
                        checkedThumbColor = Color.White,
                        checkedTrackColor = BrandPrimary
                    )
                )
            }
        }

        HorizontalDivider(color = BorderHairline)

        // 6. Footer (exact wording from PRD section 9)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(CardBackground)
                .padding(horizontal = 16.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Text(
                text = "Records last updated: ${state.lastUpdated?.let(Formatters::formatWhen) ?: "—"}",
                color = TextSecondary,
                fontSize = 18.sp
            )
            Text(
                text = "Independent student prototype. Not a government service and not linked to any party. Do not share OTP or Aadhaar.",
                color = TextSecondary,
                fontSize = 18.sp
            )
        }
    }
}

@Composable
private fun ChatMessageBlock(
    message: ChatMessage,
    onOpenUrl: (String) -> Unit,
    onDialPhone: (String) -> Unit
) {
    val isUser = message.role == "user"

    Column(
        modifier = Modifier.fillMaxWidth(),
        horizontalAlignment = if (isUser) Alignment.End else Alignment.Start,
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Surface(
            color = if (isUser) BrandPrimary else BrandSurface,
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.fillMaxWidth(if (isUser) 0.85f else 0.96f)
        ) {
            Text(
                text = message.text,
                color = if (isUser) Color.White else TextPrimary,
                fontSize = 18.sp,
                lineHeight = 26.sp,
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp)
            )
        }

        // 4. Under each reply, only if present, in this exact order:
        if (!isUser) {
            // (a) Amounts card
            message.amounts?.let { AmountsCard(it) }

            // (b) Source cards
            message.sources.forEach { source ->
                SourceCard(source = source, onOpenUrl = onOpenUrl)
            }

            // (c) Office card
            message.office?.let { office ->
                OfficeCard(office = office, onDialPhone = onDialPhone)
            }

            // (d) Green WhatsApp button
            message.shareText?.let { shareText ->
                Button(
                    onClick = { onOpenUrl(Formatters.buildWhatsAppUrl(shareText)) },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = WhatsAppGreen,
                        contentColor = Color.White
                    ),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier
                        .fillMaxWidth(0.96f)
                        .heightIn(min = 48.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.Share,
                        contentDescription = null,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "WhatsApp",
                        fontSize = 18.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        }
    }
}

@Composable
private fun AmountsCard(amounts: Amounts) {
    Surface(
        color = Color.White,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, BorderHairline),
        modifier = Modifier.fillMaxWidth(0.96f)
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            AmountRow("Planned", Formatters.formatInr(amounts.planned))
            HorizontalDivider(color = BorderHairline)
            AmountRow("Spent", Formatters.formatInr(amounts.spent))
            HorizontalDivider(color = BorderHairline)
            AmountRow("Balance", Formatters.formatInr(amounts.balance), bold = true)
        }
    }
}

@Composable
private fun AmountRow(label: String, value: String, bold: Boolean = false) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            fontSize = 18.sp,
            color = TextSecondary,
            fontWeight = if (bold) FontWeight.Bold else FontWeight.Normal
        )
        Text(
            text = value,
            fontSize = 18.sp,
            color = TextPrimary,
            fontWeight = FontWeight.Bold
        )
    }
}

@Composable
private fun SourceCard(source: SourceItem, onOpenUrl: (String) -> Unit) {
    Surface(
        color = if (source.isDemo) DemoRedBackground else CardBackground,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, if (source.isDemo) DemoRed else BorderHairline),
        modifier = Modifier.fillMaxWidth(0.96f)
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            if (source.isDemo) {
                Text(
                    text = "DEMO DATA",
                    color = DemoRed,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold
                )
            }
            Text(
                text = source.title,
                color = TextPrimary,
                fontSize = 18.sp,
                fontWeight = FontWeight.SemiBold
            )
            Text(
                text = source.issuer,
                color = TextSecondary,
                fontSize = 18.sp
            )
            Text(
                text = "Last checked: ${source.checkedOn}",
                color = TextSecondary,
                fontSize = 18.sp
            )
            Row(
                modifier = Modifier
                    .heightIn(min = 48.dp)
                    .clickable { onOpenUrl(source.url) },
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text(
                    text = "Open source",
                    color = BrandPrimary,
                    fontSize = 18.sp,
                    textDecoration = TextDecoration.Underline,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f, fill = false)
                )
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.OpenInNew,
                    contentDescription = "Open source link",
                    tint = BrandPrimary,
                    modifier = Modifier.size(18.dp)
                )
            }
        }
    }
}

@Composable
private fun OfficeCard(office: OfficeItem, onDialPhone: (String) -> Unit) {
    Surface(
        color = CardBackground,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, BorderHairline),
        modifier = Modifier.fillMaxWidth(0.96f)
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Text(
                text = office.name,
                color = TextPrimary,
                fontSize = 18.sp,
                fontWeight = FontWeight.Bold
            )
            if (office.carry.isNotEmpty()) {
                Text(
                    text = "Carry: ${office.carry.joinToString(", ")}",
                    color = TextSecondary,
                    fontSize = 18.sp
                )
            }
            office.phone?.let { phone ->
                Spacer(modifier = Modifier.height(4.dp))
                Button(
                    onClick = { onDialPhone(phone) },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = BrandPrimary,
                        contentColor = Color.White
                    ),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 48.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.Call,
                        contentDescription = null,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = phone,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        }
    }
}
